const crypto = require("crypto");
const KycVerification = require("../models/KycVerification");
const Customer = require("../models/Customer");
const Booking = require("../models/Booking");
const signcareService = require("../services/signcare.service");
const { logAudit, getClientIp } = require("../utils/auditLogger");
const {
  uploadBase64ImageToCloudinary,
  uploadAadhaarPdfToCloudinary,
  uploadDlPdfToCloudinary,
  fetchAssetBufferFromCloudinaryUrl,
  fetchPdfBufferFromCloudinaryUrl,
} = require("../utils/cloudinaryPdf");

function sanitizeVerificationResponse(doc) {
  if (!doc) return null;
  return {
    verificationId: doc._id,
    requestId: doc.request_id,
    transactionId: doc.transaction_id,
    flowType: doc.flow_type,
    requestedDocs: doc.requested_docs || ["ADHAR"],
    status: doc.status,
    requestUrl: doc.request_url,
    verifiedDetails: doc.verified_details || null,
    panDetails: doc.pan_details || null,
    dlDetails: doc.dl_details || null,
    failureReason: doc.failure_reason || null,
    verifiedAt: doc.verified_at || null,
    lastCheckedAt: doc.last_checked_at || null,
    customerId: doc.customer_id || null,
  };
}

async function syncKycRecordFromSignCare(kycDoc, parsedResult, req = null) {
  if (!kycDoc || !parsedResult) return kycDoc;

  const previousStatus = kycDoc.status;
  kycDoc.status = parsedResult.status || kycDoc.status;
  kycDoc.is_billable = Boolean(parsedResult.isBillable ?? kycDoc.is_billable);
  kycDoc.last_checked_at = new Date();
  kycDoc.provider_metadata = {
    ...(kycDoc.provider_metadata || {}),
    ...(parsedResult.providerMetadata || {}),
  };

  const reqDocs = Array.isArray(kycDoc.requested_docs) ? kycDoc.requested_docs : ["ADHAR"];

  if (parsedResult.status === "verified" && parsedResult.verifiedDetails) {
    const existingPhotoUrl = kycDoc.verified_details?.photo_url || null;
    const existingPdfUrl = kycDoc.verified_details?.aadhaar_pdf_url || null;
    const existingDlPhotoUrl = kycDoc.dl_details?.photo_url || null;
    const existingDlPdfUrl = kycDoc.dl_details?.dl_pdf_url || null;
    const photoBase64 = parsedResult.aadhaarAssets?.photoBase64 || null;
    const pdfBase64 = parsedResult.aadhaarAssets?.pdfBase64 || null;
    const dlPhotoBase64 = parsedResult.dlAssets?.photoBase64 || null;
    const dlPdfBase64 = parsedResult.dlAssets?.pdfBase64 || null;

    let photoUrl = existingPhotoUrl;
    let aadhaarPdfUrl = existingPdfUrl;
    let dlPhotoUrl = existingDlPhotoUrl;
    let dlPdfUrl = existingDlPdfUrl;
    const uploadTasks = [];

    if (!photoUrl && photoBase64) {
      uploadTasks.push(
        uploadBase64ImageToCloudinary(photoBase64, {
          folder: "pipip/aadhaar-kyc",
          publicId: `aadhaar_photo_${kycDoc.transaction_id || kycDoc.request_id}`,
        })
          .then((url) => {
            if (url) photoUrl = url;
          })
          .catch((err) => {
            console.warn("[SignCare Aadhaar Photo Upload Warning]:", err.message);
          })
      );
    }

    if (!aadhaarPdfUrl && pdfBase64) {
      uploadTasks.push(
        uploadAadhaarPdfToCloudinary(pdfBase64, {
          transactionId: kycDoc.transaction_id || kycDoc.request_id,
        })
          .then((url) => {
            if (url) aadhaarPdfUrl = url;
          })
          .catch((err) => {
            console.warn("[SignCare Aadhaar PDF Upload Warning]:", err.message);
          })
      );
    }

    if (!dlPdfUrl && dlPdfBase64 && reqDocs.includes("DRVLC")) {
      uploadTasks.push(
        uploadDlPdfToCloudinary(dlPdfBase64, {
          transactionId: kycDoc.transaction_id || kycDoc.request_id,
        })
          .then((url) => {
            if (url) dlPdfUrl = url;
          })
          .catch((err) => {
            console.warn("[SignCare DL PDF Upload Warning]:", err.message);
          })
      );
    }

    if (!dlPhotoUrl && dlPhotoBase64 && reqDocs.includes("DRVLC")) {
      uploadTasks.push(
        uploadBase64ImageToCloudinary(dlPhotoBase64, {
          folder: "pipip/aadhaar-kyc",
          publicId: `dl_photo_${kycDoc.transaction_id || kycDoc.request_id}`,
        })
          .then((url) => {
            if (url) dlPhotoUrl = url;
          })
          .catch((err) => {
            console.warn("[SignCare DL Photo Upload Warning]:", err.message);
          })
      );
    }

    if (uploadTasks.length > 0) {
      await Promise.all(uploadTasks);
    }

    kycDoc.verified_details = {
      ...parsedResult.verifiedDetails,
      photo_url: photoUrl,
      aadhaar_pdf_url: aadhaarPdfUrl,
    };
    kycDoc.failure_reason = null;
    if (!kycDoc.verified_at) {
      kycDoc.verified_at = new Date();
    }

    if (reqDocs.includes("PANCR") && parsedResult.panDetails?.status === "verified") {
      kycDoc.pan_details = parsedResult.panDetails;
    } else if (reqDocs.includes("PANCR")) {
      kycDoc.pan_details = { status: "not_fetched" };
    } else {
      kycDoc.pan_details = { status: "not_requested" };
    }

    if (reqDocs.includes("DRVLC") && parsedResult.dlDetails?.status === "verified") {
      kycDoc.dl_details = {
        ...parsedResult.dlDetails,
        photo_url: dlPhotoUrl || existingDlPhotoUrl || photoUrl || null,
        dl_pdf_url: dlPdfUrl || existingDlPdfUrl || null,
      };
    } else if (reqDocs.includes("DRVLC")) {
      kycDoc.dl_details = { status: "not_fetched" };
    } else {
      kycDoc.dl_details = { status: "not_requested" };
    }
  } else if (parsedResult.status === "failed" || parsedResult.status === "expired") {
    kycDoc.failure_reason = parsedResult.failureReason || "Verification did not complete.";
  }

  await kycDoc.save();

  if (kycDoc.customer_id) {
    const kycUpdate = {
      "aadhaar_kyc.status": kycDoc.status,
      "aadhaar_kyc.verification_ref_id": kycDoc.request_id,
      "aadhaar_kyc.transaction_id": kycDoc.transaction_id,
      "aadhaar_kyc.provider": "signcare_digilocker",
    };

    if (kycDoc.status === "verified" && kycDoc.verified_details) {
      kycUpdate["aadhaar_kyc.masked_aadhaar"] = kycDoc.verified_details.masked_aadhaar;
      kycUpdate["aadhaar_kyc.verified_name"] = kycDoc.verified_details.name;
      kycUpdate["aadhaar_kyc.verified_dob"] = kycDoc.verified_details.dob;
      kycUpdate["aadhaar_kyc.verified_gender"] = kycDoc.verified_details.gender;
      kycUpdate["aadhaar_kyc.verified_care_of"] = kycDoc.verified_details.care_of;
      kycUpdate["aadhaar_kyc.verified_address"] = kycDoc.verified_details.address;
      if (kycDoc.verified_details.address_parts) {
        kycUpdate["aadhaar_kyc.address_parts"] = kycDoc.verified_details.address_parts;
      }
      kycUpdate["aadhaar_kyc.verified_at"] = kycDoc.verified_at;
      kycUpdate["aadhaar_kyc.failure_reason"] = null;
      if (kycDoc.verified_details.photo_url) {
        kycUpdate["aadhaar_kyc.photo_url"] = kycDoc.verified_details.photo_url;
      }
      if (kycDoc.verified_details.aadhaar_pdf_url) {
        kycUpdate["aadhaar_kyc.aadhaar_pdf_url"] = kycDoc.verified_details.aadhaar_pdf_url;
      }
      kycUpdate.id_proof_type = "Aadhaar (DigiLocker)";
      if (kycDoc.verified_details.masked_aadhaar) {
        kycUpdate.id_proof_number = kycDoc.verified_details.masked_aadhaar;
      }

      if (reqDocs.includes("PANCR") && kycDoc.pan_details?.status === "verified") {
        kycUpdate["pan_kyc.status"] = "verified";
        kycUpdate["pan_kyc.pan_number"] = kycDoc.pan_details.pan_number;
        kycUpdate["pan_kyc.verified_name"] = kycDoc.pan_details.name;
        kycUpdate["pan_kyc.verified_dob"] = kycDoc.pan_details.dob;
        kycUpdate["pan_kyc.transaction_id"] = kycDoc.transaction_id;
        kycUpdate["pan_kyc.verified_at"] = kycDoc.pan_details.verified_at || kycDoc.verified_at;
      }

      if (reqDocs.includes("DRVLC") && kycDoc.dl_details?.status === "verified") {
        kycUpdate["dl_kyc.status"] = "verified";
        kycUpdate["dl_kyc.dl_number"] = kycDoc.dl_details.dl_number;
        kycUpdate["dl_kyc.verified_name"] = kycDoc.dl_details.name;
        kycUpdate["dl_kyc.verified_dob"] = kycDoc.dl_details.dob;
        kycUpdate["dl_kyc.father_or_husband_name"] = kycDoc.dl_details.father_or_husband_name;
        kycUpdate["dl_kyc.verified_address"] = kycDoc.dl_details.address;
        kycUpdate["dl_kyc.issue_date"] = kycDoc.dl_details.issue_date;
        kycUpdate["dl_kyc.valid_till"] = kycDoc.dl_details.valid_till;
        kycUpdate["dl_kyc.vehicle_classes"] = kycDoc.dl_details.vehicle_classes || [];
        kycUpdate["dl_kyc.rto_name"] = kycDoc.dl_details.rto_name;
        if (kycDoc.dl_details.photo_url) {
          kycUpdate["dl_kyc.photo_url"] = kycDoc.dl_details.photo_url;
        }
        if (kycDoc.dl_details.dl_pdf_url) {
          kycUpdate["dl_kyc.dl_pdf_url"] = kycDoc.dl_details.dl_pdf_url;
        }
        kycUpdate["dl_kyc.transaction_id"] = kycDoc.transaction_id;
        kycUpdate["dl_kyc.verified_at"] = kycDoc.dl_details.verified_at || kycDoc.verified_at;
      }

      const existingCustomer = await Customer.findById(kycDoc.customer_id)
        .select("address aadhaar_image_url license_image_url")
        .lean();
      if (existingCustomer && !existingCustomer.address && kycDoc.verified_details.address) {
        kycUpdate.address = kycDoc.verified_details.address;
      }
      if (existingCustomer && !existingCustomer.aadhaar_image_url && kycDoc.verified_details.photo_url) {
        kycUpdate.aadhaar_image_url = kycDoc.verified_details.photo_url;
      }
      if (existingCustomer && !existingCustomer.license_image_url && kycDoc.dl_details?.photo_url) {
        kycUpdate.license_image_url = kycDoc.dl_details.photo_url;
      }
    } else if (kycDoc.status === "failed" || kycDoc.status === "expired") {
      kycUpdate["aadhaar_kyc.failure_reason"] = kycDoc.failure_reason;
    }

    await Customer.findByIdAndUpdate(kycDoc.customer_id, { $set: kycUpdate });
  }

  if (previousStatus !== kycDoc.status && (kycDoc.status === "verified" || kycDoc.status === "failed" || kycDoc.status === "expired")) {
    await logAudit({
      action: kycDoc.status === "verified" ? "AADHAAR_KYC_VERIFIED" : "AADHAAR_KYC_FAILED",
      severity: kycDoc.status === "verified" ? "info" : "warning",
      performed_by: req?.user?._id || req?.user?.id || kycDoc.initiated_by || null,
      user_email: req?.user?.email || null,
      ip_address: req ? getClientIp(req) : "webhook",
      target_id: kycDoc.customer_id ? String(kycDoc.customer_id) : String(kycDoc._id),
      target_name: kycDoc.verified_details?.name || null,
      details: {
        request_id: kycDoc.request_id,
        transaction_id: kycDoc.transaction_id,
        status: kycDoc.status,
        masked_aadhaar: kycDoc.verified_details?.masked_aadhaar || null,
      },
    });
  }

  const io = req?.app?.get?.("io");
  if (io) {
    io.emit("aadhaarKycUpdated", {
      requestId: kycDoc.request_id,
      transactionId: kycDoc.transaction_id,
      customerId: kycDoc.customer_id || null,
      status: kycDoc.status,
      verifiedDetails: kycDoc.verified_details || null,
    });
  }

  return kycDoc;
}

function buildDynamicReturnUrl(baseReturnUrl, params = {}) {
  const raw = String(baseReturnUrl || "").trim();
  if (!raw) return null;
  try {
    const u = new URL(raw);
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== "") {
        u.searchParams.set(k, String(v));
      }
    });
    return u.toString();
  } catch {
    return raw;
  }
}

function resolveHttpsWebhookUrl(req, configuredUrl, pathSuffix, webhookSecret = "") {
  let finalUrl = null;
  if (configuredUrl && configuredUrl.startsWith("https://")) {
    finalUrl = configuredUrl;
  } else {
    const proto = String(req?.headers?.["x-forwarded-proto"] || req?.protocol || "").split(",")[0].trim();
    const host = req?.get?.("host");
    if (proto === "https" && host) {
      finalUrl = `https://${host}${pathSuffix}`;
    }
  }
  if (finalUrl && webhookSecret) {
    finalUrl = buildDynamicReturnUrl(finalUrl, { token: webhookSecret });
  }
  return finalUrl;
}

/**
 * POST /api/kyc/aadhaar/initiate
 * Initiates a SignCare DigiLocker Aadhaar verification session (defaults to using_aadhaar: true).
 */
exports.initiateAadhaarKyc = async (req, res) => {
  try {
    const {
      customerId = null,
      bookingId = null,
      usingAadhaar = true,
      mobileNumber = null,
      redirectUrl = null,
      returnUrl = null,
      docs = ["ADHAR"],
      forceReinitiate = false,
    } = req.body || {};

    const allowedDocCodes = new Set(["ADHAR", "PANCR", "DRVLC", "RVCER"]);
    const requestedDocs = Array.isArray(docs)
      ? [...new Set(docs.map((d) => String(d || "").trim().toUpperCase()).filter((d) => allowedDocCodes.has(d)))]
      : ["ADHAR"];
    if (requestedDocs.length === 0) requestedDocs.push("ADHAR");
    if (!requestedDocs.includes("ADHAR")) requestedDocs.unshift("ADHAR");

    if (customerId) {
      const customer = await Customer.findById(customerId);
      if (!customer) {
        return res.status(404).json({ message: "Customer not found" });
      }
      if (customer.aadhaar_kyc?.status === "verified" && !forceReinitiate) {
        return res.status(200).json({
          success: true,
          alreadyVerified: true,
          status: "verified",
          aadhaarKyc: customer.aadhaar_kyc,
          panKyc: customer.pan_kyc || null,
          dlKyc: customer.dl_kyc || null,
        });
      }

      if (!forceReinitiate) {
        const recentPending = await KycVerification.findOne({
          customer_id: customerId,
          status: { $in: ["initiated", "pending"] },
          createdAt: { $gte: new Date(Date.now() - 10 * 60 * 1000) },
        }).sort({ createdAt: -1 });

        if (recentPending?.request_url && recentPending?.transaction_id) {
          return res.status(200).json({
            success: true,
            reusedSession: true,
            ...sanitizeVerificationResponse(recentPending),
          });
        }
      }
    }

    const requestId = `PIPIP_KYC_${crypto.randomUUID().replace(/-/g, "").slice(0, 20)}`;
    const cfg = signcareService.getSignCareConfig();
    const baseReturn =
      returnUrl ||
      redirectUrl ||
      (process.env.BASE_URL
        ? `${process.env.BASE_URL.replace(/\/+$/, "")}/admin/panel/bookings`
        : null);

    const dynamicRedirectUrl = buildDynamicReturnUrl(baseReturn, {
      kyc_return: "1",
      request_id: requestId,
      ...(customerId ? { customer_id: customerId } : {}),
    });
    const resolvedWebhookUrl = resolveHttpsWebhookUrl(
      req,
      cfg.aadhaarWebhookUrl,
      "/api/kyc/aadhaar/webhook",
      cfg.webhookSecret
    );

    const initResult = await signcareService.initDigilocker({
      requestId,
      usingAadhaar: Boolean(usingAadhaar),
      mobileNumber: usingAadhaar ? null : mobileNumber,
      redirectUrl: dynamicRedirectUrl,
      webhookUrl: resolvedWebhookUrl,
      docs: requestedDocs,
    });

    const kycDoc = await KycVerification.create({
      customer_id: customerId || null,
      booking_id: bookingId || null,
      request_id: initResult.requestId,
      transaction_id: initResult.transactionId,
      flow_type: usingAadhaar ? "aadhaar" : "mobile",
      requested_docs: requestedDocs,
      status: "pending",
      request_url: initResult.requestUrl,
      is_billable: initResult.isBillable,
      pan_details: { status: requestedDocs.includes("PANCR") ? "pending" : "not_requested" },
      dl_details: { status: requestedDocs.includes("DRVLC") ? "pending" : "not_requested" },
      initiated_by: req.user?._id || req.user?.id || null,
      provider_metadata: {
        raw_status: initResult.rawStatus,
      },
    });

    if (customerId) {
      await Customer.findByIdAndUpdate(customerId, {
        $set: {
          "aadhaar_kyc.status": "pending",
          "aadhaar_kyc.verification_ref_id": initResult.requestId,
          "aadhaar_kyc.transaction_id": initResult.transactionId,
          "aadhaar_kyc.failure_reason": null,
        },
      });
    }

    await logAudit({
      action: "AADHAAR_KYC_INITIATED",
      severity: "info",
      performed_by: req.user?._id || req.user?.id || null,
      user_email: req.user?.email || null,
      ip_address: getClientIp(req),
      target_id: customerId ? String(customerId) : String(kycDoc._id),
      details: {
        request_id: initResult.requestId,
        transaction_id: initResult.transactionId,
        flow_type: kycDoc.flow_type,
      },
    });

    res.status(200).json({
      success: true,
      ...sanitizeVerificationResponse(kycDoc),
    });
  } catch (error) {
    console.error("[SignCare Aadhaar Initiate Error]:", error.message);
    res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Failed to initiate DigiLocker Aadhaar verification",
      code: error.code || "AADHAAR_INIT_FAILED",
    });
  }
};

/**
 * GET /api/kyc/aadhaar/session/:transactionId
 * Polls SignCare GET /api/v1/digilocker/details/{transactionId} and updates local record.
 */
exports.checkAadhaarSessionStatus = async (req, res) => {
  try {
    const { transactionId } = req.params;
    if (!transactionId) {
      return res.status(400).json({ message: "transactionId is required" });
    }

    const kycDoc = await KycVerification.findOne({ transaction_id: transactionId });
    if (!kycDoc) {
      return res.status(404).json({ message: "KYC verification session not found" });
    }

    if (kycDoc.status === "verified" && req.query.refresh !== "true") {
      return res.status(200).json({
        success: true,
        ...sanitizeVerificationResponse(kycDoc),
      });
    }

    const parsed = await signcareService.getDigilockerDetails(transactionId);
    const updated = await syncKycRecordFromSignCare(kycDoc, parsed, req);

    res.status(200).json({
      success: true,
      ...sanitizeVerificationResponse(updated),
    });
  } catch (error) {
    console.error("[SignCare Aadhaar Session Status Error]:", error.message);
    res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Failed to check DigiLocker verification status",
    });
  }
};

/**
 * GET /api/kyc/aadhaar/request/:requestId
 * Resolves a DigiLocker session by our internal request_id (used when SignCare redirects back to returnUrl).
 */
exports.checkAadhaarByRequestId = async (req, res) => {
  try {
    const { requestId } = req.params;
    if (!requestId) {
      return res.status(400).json({ message: "requestId is required" });
    }

    const kycDoc = await KycVerification.findOne({ request_id: requestId });
    if (!kycDoc) {
      return res.status(404).json({ message: "KYC verification session not found" });
    }

    if (kycDoc.status === "verified" && req.query.refresh !== "true") {
      return res.status(200).json({
        success: true,
        ...sanitizeVerificationResponse(kycDoc),
      });
    }

    if (!kycDoc.transaction_id) {
      return res.status(200).json({
        success: true,
        ...sanitizeVerificationResponse(kycDoc),
      });
    }

    const parsed = await signcareService.getDigilockerDetails(kycDoc.transaction_id);
    const updated = await syncKycRecordFromSignCare(kycDoc, parsed, req);

    res.status(200).json({
      success: true,
      ...sanitizeVerificationResponse(updated),
    });
  } catch (error) {
    console.error("[SignCare Aadhaar Request Status Error]:", error.message);
    res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Failed to check DigiLocker verification status",
    });
  }
};

/**
 * GET /api/kyc/aadhaar/status/:bookingId
 */
exports.getAadhaarStatusByBooking = async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.bookingId).populate("customer_id");
    if (!booking) {
      return res.status(404).json({ message: "Booking not found" });
    }

    const customer = booking.customer_id;
    if (!customer) {
      return res.status(404).json({ message: "Customer not linked to this booking" });
    }

    let latestVerification = await KycVerification.findOne({
      $or: [
        { customer_id: customer._id },
        ...(customer.aadhaar_kyc?.transaction_id
          ? [{ transaction_id: customer.aadhaar_kyc.transaction_id }]
          : []),
      ],
    }).sort({ createdAt: -1 });

    if (
      latestVerification &&
      (latestVerification.status === "pending" || latestVerification.status === "initiated") &&
      latestVerification.transaction_id &&
      req.query.refresh === "true"
    ) {
      const parsed = await signcareService.getDigilockerDetails(latestVerification.transaction_id);
      latestVerification = await syncKycRecordFromSignCare(latestVerification, parsed, req);
    }

    const refreshedCustomer = await Customer.findById(customer._id)
      .select("aadhaar_kyc pan_kyc dl_kyc")
      .lean();

    res.status(200).json({
      success: true,
      bookingId: booking._id,
      customerId: customer._id,
      aadhaarKyc: refreshedCustomer?.aadhaar_kyc || { status: "unverified" },
      panKyc: refreshedCustomer?.pan_kyc || { status: "unverified" },
      dlKyc: refreshedCustomer?.dl_kyc || { status: "unverified" },
      latestVerification: sanitizeVerificationResponse(latestVerification),
    });
  } catch (error) {
    console.error("[SignCare Aadhaar Booking Status Error]:", error.message);
    res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Failed to fetch booking Aadhaar KYC status",
    });
  }
};

/**
 * GET /api/kyc/aadhaar/customer/:customerId
 */
exports.getAadhaarStatusByCustomer = async (req, res) => {
  try {
    const customer = await Customer.findById(req.params.customerId).select("name phone aadhaar_kyc");
    if (!customer) {
      return res.status(404).json({ message: "Customer not found" });
    }

    let latestVerification = await KycVerification.findOne({
      customer_id: customer._id,
    }).sort({ createdAt: -1 });

    if (
      latestVerification &&
      (latestVerification.status === "pending" || latestVerification.status === "initiated") &&
      latestVerification.transaction_id &&
      req.query.refresh === "true"
    ) {
      const parsed = await signcareService.getDigilockerDetails(latestVerification.transaction_id);
      latestVerification = await syncKycRecordFromSignCare(latestVerification, parsed, req);
    }

    const refreshedCustomer = await Customer.findById(customer._id)
      .select("aadhaar_kyc pan_kyc dl_kyc")
      .lean();

    res.status(200).json({
      success: true,
      customerId: customer._id,
      aadhaarKyc: refreshedCustomer?.aadhaar_kyc || { status: "unverified" },
      panKyc: refreshedCustomer?.pan_kyc || { status: "unverified" },
      dlKyc: refreshedCustomer?.dl_kyc || { status: "unverified" },
      latestVerification: sanitizeVerificationResponse(latestVerification),
    });
  } catch (error) {
    console.error("[SignCare Aadhaar Customer Status Error]:", error.message);
    res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Failed to fetch customer Aadhaar KYC status",
    });
  }
};

/**
 * POST /api/kyc/aadhaar/webhook
 * SignCare DigiLocker Webhook Receiver.
 * Re-verifies transaction state directly with SignCare GET /api/v1/digilocker/details/{transactionId}
 * so unauthenticated/forged webhook requests cannot spoof KYC verification.
 */
exports.handleAadhaarWebhook = async (req, res) => {
  try {
    const { webhookSecret } = signcareService.getSignCareConfig();
    if (webhookSecret) {
      const incomingToken = req.headers["x-webhook-secret"] || req.query?.token;
      if (incomingToken !== webhookSecret) {
        return res.status(401).json({ message: "Unauthorized webhook request" });
      }
    }

    const body = req.body || {};
    const data = body.data && typeof body.data === "object" ? body.data : body;
    const transactionId =
      data.transection_Id ||
      data.transactionId ||
      data.transaction_id ||
      body.transection_Id ||
      body.transactionId ||
      null;

    if (!transactionId) {
      return res.status(200).json({ status: 200, message: "Webhook received" });
    }

    const kycDoc = await KycVerification.findOne({ transaction_id: transactionId });
    if (!kycDoc) {
      return res.status(200).json({ status: 200, message: "Webhook received" });
    }

    if (kycDoc.status === "verified") {
      return res.status(200).json({ status: 200, message: "Webhook received" });
    }

    // Authoritative server-to-server verification with SignCare
    const verifiedResult = await signcareService.getDigilockerDetails(transactionId);
    const updatedKyc = await syncKycRecordFromSignCare(kycDoc, verifiedResult, null);

    const io = req.app?.get?.("io");
    if (io && updatedKyc) {
      io.emit("aadhaarKycUpdated", {
        requestId: updatedKyc.request_id,
        transactionId: updatedKyc.transaction_id,
        customerId: updatedKyc.customer_id || null,
        status: updatedKyc.status,
        verifiedDetails: updatedKyc.verified_details || null,
      });
    }

    res.status(200).json({ status: 200, message: "Webhook received" });
  } catch (error) {
    console.error("[SignCare Aadhaar Webhook Error]:", error.message);
    res.status(200).json({ status: 200, message: "Webhook received" });
  }
};

async function recordKycAccessAudit(req, { targetId, targetName = null, details = {} }) {
  await logAudit({
    action: "KYC_DOCUMENT_VIEWED",
    severity: "info",
    performed_by: req?.user?._id || req?.user?.id || null,
    user_email: req?.user?.email || null,
    ip_address: getClientIp(req),
    user_agent: req?.headers?.["user-agent"] || "",
    target_id: targetId ? String(targetId) : null,
    target_name: targetName || null,
    details,
  });
}

function detectAssetContentType(assetUrl, buffer) {
  if (buffer && buffer.length >= 4) {
    if (buffer[0] === 0x25 && buffer[1] === 0x50 && buffer[2] === 0x44 && buffer[3] === 0x46) {
      return "application/pdf";
    }
    if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) {
      return "image/png";
    }
    if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
      return "image/jpeg";
    }
    if (
      buffer.length >= 12 &&
      buffer.toString("ascii", 0, 4) === "RIFF" &&
      buffer.toString("ascii", 8, 12) === "WEBP"
    ) {
      return "image/webp";
    }
  }
  const cleanUrl = String(assetUrl || "").split("?")[0].toLowerCase();
  if (cleanUrl.endsWith(".pdf")) return "application/pdf";
  if (cleanUrl.endsWith(".png")) return "image/png";
  if (cleanUrl.endsWith(".webp")) return "image/webp";
  return "image/jpeg";
}

async function resolveAndSendKycPdf({
  pdfUrl,
  transactionId,
  docPrefix = "aadhaar",
  assetKey = "aadhaarAssets",
  label = "Aadhaar PDF",
  docType = "kyc_pdf",
  targetId = null,
  targetName = null,
  req,
  res,
}) {
  const safeId = String(transactionId || targetId || "kyc").replace(/[^a-zA-Z0-9_-]/g, "");
  if (pdfUrl) {
    try {
      const buf = await fetchPdfBufferFromCloudinaryUrl(pdfUrl);
      await recordKycAccessAudit(req, {
        targetId: targetId || transactionId,
        targetName,
        details: { doc_type: docType, transaction_id: transactionId || null, source: "cloudinary" },
      });
      res.setHeader("Content-Type", "application/pdf");
      res.setHeader("Cache-Control", "private, no-store");
      res.setHeader(
        "Content-Disposition",
        `inline; filename="${docPrefix}_${safeId}.pdf"`
      );
      return res.send(buf);
    } catch (cldErr) {
      console.warn(`[${label} Cloudinary Fetch Fallback]:`, cldErr.message);
    }
  }

  if (transactionId) {
    const parsed = await signcareService.getDigilockerDetails(transactionId);
    const pdfBase64 = parsed?.[assetKey]?.pdfBase64;
    if (pdfBase64) {
      const buf = Buffer.from(pdfBase64, "base64");
      await recordKycAccessAudit(req, {
        targetId: targetId || transactionId,
        targetName,
        details: { doc_type: docType, transaction_id: transactionId, source: "signcare" },
      });
      res.setHeader("Content-Type", "application/pdf");
      res.setHeader("Cache-Control", "private, no-store");
      res.setHeader(
        "Content-Disposition",
        `inline; filename="${docPrefix}_${safeId}.pdf"`
      );
      return res.send(buf);
    }
  }

  return res.status(404).json({ message: `${label} is not available for this record` });
}

async function resolveAndSendKycPhoto({
  assetUrl,
  transactionId = null,
  docPrefix = "kyc_photo",
  assetKey = null,
  label = "KYC Photo",
  docType = "kyc_photo",
  targetId = null,
  targetName = null,
  req,
  res,
}) {
  const safeId = String(transactionId || targetId || "kyc").replace(/[^a-zA-Z0-9_-]/g, "");
  let buf = null;
  let source = null;

  if (assetUrl) {
    try {
      if (String(assetUrl).startsWith("data:")) {
        const commaIdx = assetUrl.indexOf(",");
        if (commaIdx !== -1) {
          buf = Buffer.from(assetUrl.slice(commaIdx + 1), "base64");
          source = "data_uri";
        }
      } else {
        const fetched = await fetchAssetBufferFromCloudinaryUrl(assetUrl);
        buf = fetched?.buffer || null;
        source = "cloudinary";
      }
    } catch (cldErr) {
      console.warn(`[${label} Cloudinary Fetch Fallback]:`, cldErr.message);
    }
  }

  if (!buf && transactionId && assetKey) {
    const parsed = await signcareService.getDigilockerDetails(transactionId);
    const photoBase64 = parsed?.[assetKey]?.photoBase64;
    if (photoBase64) {
      buf = Buffer.from(photoBase64, "base64");
      source = "signcare";
    }
  }

  if (!buf) {
    return res.status(404).json({ message: `${label} is not available for this record` });
  }

  const contentType = detectAssetContentType(assetUrl, buf);
  const ext =
    contentType === "application/pdf"
      ? "pdf"
      : contentType === "image/png"
      ? "png"
      : contentType === "image/webp"
      ? "webp"
      : "jpg";

  await recordKycAccessAudit(req, {
    targetId: targetId || transactionId,
    targetName,
    details: { doc_type: docType, transaction_id: transactionId || null, source },
  });

  res.setHeader("Content-Type", contentType);
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("Content-Disposition", `inline; filename="${docPrefix}_${safeId}.${ext}"`);
  return res.send(buf);
}

/**
 * GET /api/kyc/aadhaar/pdf/transaction/:transactionId
 */
exports.streamAadhaarPdfByTransaction = async (req, res) => {
  try {
    const { transactionId } = req.params;
    if (!transactionId) {
      return res.status(400).json({ message: "transactionId is required" });
    }
    const kycDoc = await KycVerification.findOne({ transaction_id: transactionId }).lean();
    if (!kycDoc) {
      return res.status(404).json({ message: "KYC verification session not found" });
    }
    return await resolveAndSendKycPdf({
      pdfUrl: kycDoc.verified_details?.aadhaar_pdf_url,
      transactionId,
      docPrefix: "aadhaar",
      assetKey: "aadhaarAssets",
      label: "Aadhaar PDF",
      docType: "aadhaar_pdf",
      targetId: kycDoc.customer_id || kycDoc._id,
      targetName: kycDoc.verified_details?.name || null,
      req,
      res,
    });
  } catch (error) {
    console.error("[Stream Aadhaar PDF Error]:", error.message);
    return res.status(error.statusCode || 500).json({
      message: error.message || "Failed to load Aadhaar PDF",
    });
  }
};

/**
 * GET /api/kyc/aadhaar/pdf/customer/:customerId
 */
exports.streamAadhaarPdfByCustomer = async (req, res) => {
  try {
    const customer = await Customer.findById(req.params.customerId)
      .select("name aadhaar_kyc")
      .lean();
    if (!customer) {
      return res.status(404).json({ message: "Customer not found" });
    }
    const txnId = customer.aadhaar_kyc?.transaction_id || null;
    let pdfUrl = customer.aadhaar_kyc?.aadhaar_pdf_url || null;
    if (!pdfUrl && txnId) {
      const kycDoc = await KycVerification.findOne({ transaction_id: txnId }).lean();
      pdfUrl = kycDoc?.verified_details?.aadhaar_pdf_url || null;
    }
    return await resolveAndSendKycPdf({
      pdfUrl,
      transactionId: txnId,
      docPrefix: "aadhaar",
      assetKey: "aadhaarAssets",
      label: "Aadhaar PDF",
      docType: "aadhaar_pdf",
      targetId: customer._id,
      targetName: customer.name || null,
      req,
      res,
    });
  } catch (error) {
    console.error("[Stream Customer Aadhaar PDF Error]:", error.message);
    return res.status(error.statusCode || 500).json({
      message: error.message || "Failed to load Aadhaar PDF",
    });
  }
};

/**
 * GET /api/kyc/aadhaar/dl-pdf/transaction/:transactionId
 */
exports.streamDlPdfByTransaction = async (req, res) => {
  try {
    const { transactionId } = req.params;
    if (!transactionId) {
      return res.status(400).json({ message: "transactionId is required" });
    }
    const kycDoc = await KycVerification.findOne({ transaction_id: transactionId }).lean();
    if (!kycDoc) {
      return res.status(404).json({ message: "KYC verification session not found" });
    }
    return await resolveAndSendKycPdf({
      pdfUrl: kycDoc.dl_details?.dl_pdf_url,
      transactionId,
      docPrefix: "driving_licence",
      assetKey: "dlAssets",
      label: "Driving Licence PDF",
      docType: "dl_pdf",
      targetId: kycDoc.customer_id || kycDoc._id,
      targetName: kycDoc.dl_details?.name || kycDoc.verified_details?.name || null,
      req,
      res,
    });
  } catch (error) {
    console.error("[Stream DL PDF Error]:", error.message);
    return res.status(error.statusCode || 500).json({
      message: error.message || "Failed to load Driving Licence PDF",
    });
  }
};

/**
 * GET /api/kyc/aadhaar/dl-pdf/customer/:customerId
 */
exports.streamDlPdfByCustomer = async (req, res) => {
  try {
    const customer = await Customer.findById(req.params.customerId)
      .select("name aadhaar_kyc dl_kyc")
      .lean();
    if (!customer) {
      return res.status(404).json({ message: "Customer not found" });
    }
    const txnId = customer.dl_kyc?.transaction_id || customer.aadhaar_kyc?.transaction_id || null;
    let pdfUrl = customer.dl_kyc?.dl_pdf_url || null;
    if (!pdfUrl && txnId) {
      const kycDoc = await KycVerification.findOne({ transaction_id: txnId }).lean();
      pdfUrl = kycDoc?.dl_details?.dl_pdf_url || null;
    }
    return await resolveAndSendKycPdf({
      pdfUrl,
      transactionId: txnId,
      docPrefix: "driving_licence",
      assetKey: "dlAssets",
      label: "Driving Licence PDF",
      docType: "dl_pdf",
      targetId: customer._id,
      targetName: customer.name || null,
      req,
      res,
    });
  } catch (error) {
    console.error("[Stream Customer DL PDF Error]:", error.message);
    return res.status(error.statusCode || 500).json({
      message: error.message || "Failed to load Driving Licence PDF",
    });
  }
};

/**
 * GET /api/kyc/aadhaar/photo/transaction/:transactionId?doc=aadhaar|dl
 */
exports.streamAadhaarPhotoByTransaction = async (req, res) => {
  try {
    const { transactionId } = req.params;
    if (!transactionId) {
      return res.status(400).json({ message: "transactionId is required" });
    }
    const kycDoc = await KycVerification.findOne({ transaction_id: transactionId }).lean();
    if (!kycDoc) {
      return res.status(404).json({ message: "KYC verification session not found" });
    }
    const doc = String(req.query.doc || "aadhaar").toLowerCase();
    const isDl = doc === "dl";
    return await resolveAndSendKycPhoto({
      assetUrl: isDl
        ? kycDoc.dl_details?.photo_url || kycDoc.verified_details?.photo_url
        : kycDoc.verified_details?.photo_url,
      transactionId,
      docPrefix: isDl ? "dl_photo" : "aadhaar_photo",
      assetKey: isDl ? "dlAssets" : "aadhaarAssets",
      label: isDl ? "Driving Licence Photo" : "Aadhaar Photo",
      docType: isDl ? "dl_photo" : "aadhaar_photo",
      targetId: kycDoc.customer_id || kycDoc._id,
      targetName: kycDoc.verified_details?.name || kycDoc.dl_details?.name || null,
      req,
      res,
    });
  } catch (error) {
    console.error("[Stream KYC Photo By Transaction Error]:", error.message);
    return res.status(error.statusCode || 500).json({
      message: error.message || "Failed to load KYC photo",
    });
  }
};

/**
 * GET /api/kyc/aadhaar/photo/customer/:customerId?doc=aadhaar|dl|aadhaar_upload|license_upload|extra&index=0
 */
exports.streamAadhaarPhotoByCustomer = async (req, res) => {
  try {
    const customer = await Customer.findById(req.params.customerId)
      .select("name aadhaar_kyc dl_kyc aadhaar_image_url license_image_url extra_documents")
      .lean();
    if (!customer) {
      return res.status(404).json({ message: "Customer not found" });
    }

    const doc = String(req.query.doc || "aadhaar").toLowerCase();
    let assetUrl = null;
    let txnId = null;
    let assetKey = null;
    let docPrefix = "kyc_document";
    let label = "KYC Document";
    let docType = doc;

    if (doc === "dl") {
      txnId = customer.dl_kyc?.transaction_id || customer.aadhaar_kyc?.transaction_id || null;
      assetUrl = customer.dl_kyc?.photo_url || customer.license_image_url || null;
      if (!assetUrl && txnId) {
        const kycDoc = await KycVerification.findOne({ transaction_id: txnId }).lean();
        assetUrl = kycDoc?.dl_details?.photo_url || kycDoc?.verified_details?.photo_url || null;
      }
      assetKey = "dlAssets";
      docPrefix = "dl_photo";
      label = "Driving Licence Photo";
      docType = "dl_photo";
    } else if (doc === "aadhaar_upload") {
      assetUrl = customer.aadhaar_image_url || customer.aadhaar_kyc?.photo_url || null;
      docPrefix = "aadhaar_upload";
      label = "Aadhaar Document";
    } else if (doc === "license_upload") {
      assetUrl = customer.license_image_url || customer.dl_kyc?.photo_url || null;
      docPrefix = "license_upload";
      label = "Driving Licence Document";
    } else if (doc === "extra") {
      const idx = parseInt(req.query.index, 10);
      if (Number.isNaN(idx) || idx < 0) {
        return res.status(400).json({ message: "Valid extra document index is required" });
      }
      assetUrl = customer.extra_documents?.[idx] || null;
      docPrefix = `extra_doc_${idx + 1}`;
      label = `Additional Document ${idx + 1}`;
      docType = `extra_document_${idx}`;
    } else {
      txnId = customer.aadhaar_kyc?.transaction_id || null;
      assetUrl = customer.aadhaar_kyc?.photo_url || customer.aadhaar_image_url || null;
      if (!assetUrl && txnId) {
        const kycDoc = await KycVerification.findOne({ transaction_id: txnId }).lean();
        assetUrl = kycDoc?.verified_details?.photo_url || null;
      }
      assetKey = "aadhaarAssets";
      docPrefix = "aadhaar_photo";
      label = "Aadhaar Photo";
      docType = "aadhaar_photo";
    }

    return await resolveAndSendKycPhoto({
      assetUrl,
      transactionId: txnId,
      docPrefix,
      assetKey,
      label,
      docType,
      targetId: customer._id,
      targetName: customer.name || null,
      req,
      res,
    });
  } catch (error) {
    console.error("[Stream Customer KYC Photo Error]:", error.message);
    return res.status(error.statusCode || 500).json({
      message: error.message || "Failed to load KYC document",
    });
  }
};

function isAllowedPublicReturnUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== "string") return false;
  try {
    const u = new URL(rawUrl);
    if (u.protocol === "https:") {
      const configuredBase = process.env.BASE_URL ? new URL(process.env.BASE_URL).hostname : null;
      const allowedHosts = new Set([
        "pipip.in",
        "www.pipip.in",
        "pipip-frontend.onrender.com",
        ...(configuredBase ? [configuredBase] : []),
      ]);
      return allowedHosts.has(u.hostname);
    }
    if (
      u.protocol === "http:" &&
      (u.hostname === "localhost" || u.hostname === "127.0.0.1")
    ) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

/**
 * POST /api/kyc/aadhaar/public/initiate
 * Public DigiLocker Aadhaar KYC initiation for online checkout (rate-limited).
 */
exports.initiatePublicAadhaarKyc = async (req, res) => {
  try {
    const {
      usingAadhaar = true,
      mobileNumber = null,
      returnUrl = null,
      docs = ["ADHAR"],
    } = req.body || {};

    const allowedDocCodes = new Set(["ADHAR", "PANCR", "DRVLC"]);
    const requestedDocs = Array.isArray(docs)
      ? [...new Set(docs.map((d) => String(d || "").trim().toUpperCase()).filter((d) => allowedDocCodes.has(d)))]
      : ["ADHAR"];
    if (requestedDocs.length === 0) requestedDocs.push("ADHAR");
    if (!requestedDocs.includes("ADHAR")) requestedDocs.unshift("ADHAR");

    const requestId = `PIPIP_OKYC_${crypto.randomUUID().replace(/-/g, "").slice(0, 19)}`;
    const cfg = signcareService.getSignCareConfig();

    const safeReturnBase = isAllowedPublicReturnUrl(returnUrl)
      ? returnUrl
      : process.env.BASE_URL
        ? `${process.env.BASE_URL.replace(/\/+$/, "")}/catalog`
        : null;

    const dynamicRedirectUrl = buildDynamicReturnUrl(safeReturnBase, {
      kyc_return: "1",
      request_id: requestId,
    });

    const resolvedWebhookUrl = resolveHttpsWebhookUrl(
      req,
      cfg.aadhaarWebhookUrl,
      "/api/kyc/aadhaar/webhook",
      cfg.webhookSecret
    );

    const initResult = await signcareService.initDigilocker({
      requestId,
      usingAadhaar: Boolean(usingAadhaar),
      mobileNumber: usingAadhaar ? null : mobileNumber,
      redirectUrl: dynamicRedirectUrl,
      webhookUrl: resolvedWebhookUrl,
      docs: requestedDocs,
    });

    const kycDoc = await KycVerification.create({
      customer_id: null,
      booking_id: null,
      request_id: initResult.requestId,
      transaction_id: initResult.transactionId,
      flow_type: usingAadhaar ? "aadhaar" : "mobile",
      requested_docs: requestedDocs,
      status: "pending",
      request_url: initResult.requestUrl,
      is_billable: initResult.isBillable,
      pan_details: { status: requestedDocs.includes("PANCR") ? "pending" : "not_requested" },
      dl_details: { status: requestedDocs.includes("DRVLC") ? "pending" : "not_requested" },
      provider_metadata: {
        channel: "online_checkout",
        raw_status: initResult.rawStatus,
      },
    });

    await logAudit({
      action: "AADHAAR_KYC_INITIATED",
      severity: "info",
      performed_by: null,
      ip_address: getClientIp(req),
      target_id: String(kycDoc._id),
      details: {
        channel: "online_checkout",
        request_id: initResult.requestId,
        transaction_id: initResult.transactionId,
        flow_type: kycDoc.flow_type,
      },
    });

    res.status(200).json({
      success: true,
      ...sanitizeVerificationResponse(kycDoc),
    });
  } catch (error) {
    console.error("[SignCare Public Aadhaar Initiate Error]:", error.message);
    res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Failed to initiate DigiLocker Aadhaar verification",
      code: error.code || "AADHAAR_INIT_FAILED",
    });
  }
};

/**
 * GET /api/kyc/aadhaar/public/session/:transactionId?request_id=...
 * Requires matching request_id proof token to check/sync online checkout KYC status.
 */
exports.checkPublicAadhaarSession = async (req, res) => {
  try {
    const { transactionId } = req.params;
    const requestId = req.query.request_id || req.query.requestId || "";
    if (!transactionId || !requestId) {
      return res.status(400).json({ message: "transactionId and request_id are required" });
    }

    const kycDoc = await KycVerification.findOne({
      transaction_id: transactionId,
      request_id: requestId,
    });
    if (!kycDoc) {
      return res.status(404).json({ message: "KYC verification session not found" });
    }

    if (kycDoc.status === "verified" && req.query.refresh !== "true") {
      return res.status(200).json({
        success: true,
        ...sanitizeVerificationResponse(kycDoc),
      });
    }

    const parsed = await signcareService.getDigilockerDetails(transactionId);
    const updated = await syncKycRecordFromSignCare(kycDoc, parsed, req);

    res.status(200).json({
      success: true,
      ...sanitizeVerificationResponse(updated),
    });
  } catch (error) {
    console.error("[SignCare Public Aadhaar Session Error]:", error.message);
    res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Failed to check DigiLocker verification status",
    });
  }
};

/**
 * GET /api/kyc/aadhaar/public/request/:requestId
 * Resolves an online checkout DigiLocker session after redirect returnUrl.
 */
exports.checkPublicAadhaarByRequestId = async (req, res) => {
  try {
    const { requestId } = req.params;
    if (!requestId) {
      return res.status(400).json({ message: "requestId is required" });
    }

    const kycDoc = await KycVerification.findOne({ request_id: requestId });
    if (!kycDoc) {
      return res.status(404).json({ message: "KYC verification session not found" });
    }

    if (kycDoc.status === "verified" && req.query.refresh !== "true") {
      return res.status(200).json({
        success: true,
        ...sanitizeVerificationResponse(kycDoc),
      });
    }

    if (!kycDoc.transaction_id) {
      return res.status(200).json({
        success: true,
        ...sanitizeVerificationResponse(kycDoc),
      });
    }

    const parsed = await signcareService.getDigilockerDetails(kycDoc.transaction_id);
    const updated = await syncKycRecordFromSignCare(kycDoc, parsed, req);

    res.status(200).json({
      success: true,
      ...sanitizeVerificationResponse(updated),
    });
  } catch (error) {
    console.error("[SignCare Public Aadhaar Request Error]:", error.message);
    res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Failed to check DigiLocker verification status",
    });
  }
};

/**
 * GET /api/kyc/aadhaar/public/photo/:transactionId?request_id=...&doc=aadhaar|dl
 * Streams KYC photo for an unconsumed public online booking checkout session.
 */
exports.streamPublicAadhaarPhoto = async (req, res) => {
  try {
    const { transactionId } = req.params;
    const requestId = req.query.request_id || req.query.requestId || "";
    if (!transactionId || !requestId) {
      return res.status(400).json({ message: "transactionId and request_id are required" });
    }

    const kycDoc = await KycVerification.findOne({
      transaction_id: transactionId,
      request_id: requestId,
    }).lean();
    if (!kycDoc) {
      return res.status(404).json({ message: "KYC verification session not found" });
    }
    if (kycDoc.consumed_by_customer) {
      return res.status(403).json({ message: "KYC session photo access expired" });
    }

    const doc = String(req.query.doc || "aadhaar").toLowerCase();
    const isDl = doc === "dl";
    return await resolveAndSendKycPhoto({
      assetUrl: isDl
        ? kycDoc.dl_details?.photo_url || kycDoc.verified_details?.photo_url
        : kycDoc.verified_details?.photo_url,
      transactionId,
      docPrefix: isDl ? "dl_photo" : "aadhaar_photo",
      assetKey: isDl ? "dlAssets" : "aadhaarAssets",
      label: isDl ? "Driving Licence Photo" : "Aadhaar Photo",
      docType: isDl ? "public_dl_photo" : "public_aadhaar_photo",
      targetId: kycDoc._id,
      targetName: kycDoc.verified_details?.name || kycDoc.dl_details?.name || null,
      req,
      res,
    });
  } catch (error) {
    console.error("[Stream Public KYC Photo Error]:", error.message);
    return res.status(error.statusCode || 500).json({
      message: error.message || "Failed to load KYC photo",
    });
  }
};

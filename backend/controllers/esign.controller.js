const crypto = require("crypto");
const Booking = require("../models/Booking");
const Customer = require("../models/Customer");
const Bike = require("../models/Bike");
const Area = require("../models/Area");
const Cluster = require("../models/Cluster");
const EsignRecord = require("../models/EsignRecord");
const { getUserAreaIds } = require("../middleware/auth");
const { resolveBookingAreaId } = require("../utils/bookingAreaHelper");
const signcareService = require("../services/signcare.service");
const {
  generateRentalAgreementPdf,
  AGREEMENT_SIGNATURE_PLACEMENT,
} = require("../utils/agreementPdf");
const {
  uploadSignedPdfToCloudinary,
  fetchPdfBufferFromCloudinaryUrl,
} = require("../utils/cloudinaryPdf");
const { logAudit, getClientIp } = require("../utils/auditLogger");

async function userCanAccessBooking(booking, user) {
  if (!user || user.role === "super_admin" || user.role === "admin") return true;
  if (user.role !== "staff" && user.role !== "manager") return true;

  const userAreaIds = getUserAreaIds(user);
  if (!userAreaIds || userAreaIds.length === 0) return false;

  const areaId = await resolveBookingAreaId(booking);

  if (!areaId) return false;
  return userAreaIds.some((id) => id.toString() === areaId.toString());
}

function sanitizeEsignResponse(booking, esignRecord) {
  const e = booking?.esign || {};
  return {
    bookingId: booking?._id || esignRecord?.booking_id || null,
    status: e.status || esignRecord?.status || "not_initiated",
    documentId: e.document_id || esignRecord?.document_id || null,
    referenceId: e.reference_id || esignRecord?.reference_id || null,
    esignLink: e.esign_link || esignRecord?.esign_link || null,
    signerStatus: e.signer_status || esignRecord?.signer_status || null,
    signedDocumentUrl: e.signed_document_url || esignRecord?.signed_document_url || null,
    signedAt: e.signed_at || esignRecord?.signed_at || null,
    failureReason: e.failure_reason || esignRecord?.reject_reason || null,
    lastCheckedAt: e.last_checked_at || esignRecord?.last_checked_at || null,
    lastResentAt: esignRecord?.last_resent_at || null,
  };
}

async function syncEsignFromSignCare({ esignDoc, booking, statusResult, req = null }) {
  if (!esignDoc || !booking || !statusResult) return { booking, esignDoc };

  const previousStatus = esignDoc.status;
  const normalized = statusResult.normalizedStatus;
  const now = new Date();

  esignDoc.status = normalized;
  esignDoc.signer_status = statusResult.signerStatus || esignDoc.signer_status;
  esignDoc.signer_id = statusResult.signerId || esignDoc.signer_id;
  esignDoc.last_checked_at = now;
  if (statusResult.invitationExpireTimeStamp) {
    const exp = new Date(statusResult.invitationExpireTimeStamp);
    if (!isNaN(exp.getTime())) esignDoc.invitation_expires_at = exp;
  }

  let signedUrl = esignDoc.signed_document_url || booking.esign?.signed_document_url || null;
  let failureReason = esignDoc.reject_reason || null;

  if (normalized === "completed") {
    if (!signedUrl && statusResult.signedPdfBase64) {
      signedUrl = await uploadSignedPdfToCloudinary(statusResult.signedPdfBase64, {
        bookingId: booking._id,
        documentId: esignDoc.document_id,
      });
    }
    esignDoc.signed_document_url = signedUrl;
    if (!esignDoc.signed_at) {
      esignDoc.signed_at = now;
    }
    esignDoc.reject_reason = null;
    failureReason = null;
  } else if (normalized === "rejected" || normalized === "expired" || normalized === "failed") {
    failureReason =
      statusResult.rejectReason ||
      (normalized === "expired"
        ? "eSign link expired. Please re-initiate or resend."
        : `Agreement ${normalized} by signer.`);
    esignDoc.reject_reason = failureReason;
  }

  await esignDoc.save();

  booking.esign = {
    ...(booking.esign || {}),
    status: normalized,
    document_id: esignDoc.document_id,
    reference_id: esignDoc.reference_id,
    esign_link: esignDoc.esign_link,
    signer_status: esignDoc.signer_status,
    signed_document_url: signedUrl,
    signed_at: esignDoc.signed_at,
    last_checked_at: now,
    failure_reason: failureReason,
  };
  await booking.save();

  // Save signed agreement link + metadata properly inside Customer record as well
  if (normalized === "completed" && signedUrl && booking.customer_id) {
    const customer = await Customer.findById(booking.customer_id);
    if (customer) {
      if (!Array.isArray(customer.signed_agreements)) {
        customer.signed_agreements = [];
      }
      const existingIdx = customer.signed_agreements.findIndex(
        (item) =>
          item.document_id === esignDoc.document_id ||
          String(item.booking_id) === String(booking._id)
      );

      const agreementEntry = {
        booking_id: booking._id,
        document_id: esignDoc.document_id,
        reference_id: esignDoc.reference_id,
        document_name: esignDoc.document_name || "Pipip Rental Agreement",
        status: "completed",
        signed_document_url: signedUrl,
        signed_at: esignDoc.signed_at || now,
      };

      if (existingIdx >= 0) {
        customer.signed_agreements[existingIdx] = {
          ...customer.signed_agreements[existingIdx].toObject?.(),
          ...agreementEntry,
        };
      } else {
        customer.signed_agreements.unshift(agreementEntry);
      }
      await customer.save();
    }
  }

  if (
    previousStatus !== normalized &&
    (normalized === "completed" || normalized === "rejected" || normalized === "expired" || normalized === "failed")
  ) {
    await logAudit({
      action: normalized === "completed" ? "ESIGN_COMPLETED" : "ESIGN_FAILED",
      severity: normalized === "completed" ? "info" : "warning",
      performed_by: req?.user?._id || req?.user?.id || esignDoc.initiated_by || null,
      user_email: req?.user?.email || null,
      ip_address: req ? getClientIp(req) : "webhook",
      target_id: String(booking._id),
      target_name: booking.customer_name || null,
      details: {
        document_id: esignDoc.document_id,
        reference_id: esignDoc.reference_id,
        status: normalized,
        signed_document_url: signedUrl,
      },
    });
  }

  const io = req?.app?.get?.("io");
  if (io) {
    io.emit("esignStatusUpdated", {
      bookingId: String(booking._id),
      customerId: String(booking.customer_id || ""),
      status: booking.esign?.status,
      signedDocumentUrl: booking.esign?.signed_document_url || null,
    });
  }

  return { booking, esignDoc };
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
 * POST /api/esign/initiate
 * Generates Rental Agreement PDF, converts to Base64, initiates SignCare Electronic eSign.
 */
exports.initiateEsign = async (req, res) => {
  try {
    const {
      bookingId,
      fuel_out_liters,
      km_in,
      returnUrl = null,
      forceReinitiate = false,
    } = req.body || {};

    if (!bookingId) {
      return res.status(400).json({ message: "bookingId is required" });
    }

    const booking = await Booking.findById(bookingId);
    if (!booking) {
      return res.status(404).json({ message: "Booking not found" });
    }

    const hasAccess = await userCanAccessBooking(booking, req.user);
    if (!hasAccess) {
      return res.status(403).json({ message: "Access denied for this booking's area" });
    }

    // Persist handover readings on booking prior to generating agreement PDF
    let handoverUpdated = false;
    if (fuel_out_liters !== undefined && fuel_out_liters !== "" && fuel_out_liters !== null) {
      const fuelNum = Number(fuel_out_liters);
      if (isNaN(fuelNum) || fuelNum < 0) {
        return res.status(400).json({ message: "Fuel out liters must be a valid non-negative number" });
      }
      booking.fuel_out_liters = fuelNum;
      handoverUpdated = true;
    }
    if (km_in !== undefined && km_in !== "" && km_in !== null) {
      const kmNum = Number(km_in);
      if (isNaN(kmNum) || kmNum < 0) {
        return res.status(400).json({ message: "KM In must be a valid non-negative odometer reading" });
      }
      booking.km_in = kmNum;
      handoverUpdated = true;
    }
    if (handoverUpdated) {
      await booking.save();
    }

    // Prevent duplicate signing requests
    if (booking.esign?.status === "completed") {
      const existing = await EsignRecord.findOne({ document_id: booking.esign.document_id });
      return res.status(200).json({
        success: true,
        alreadyCompleted: true,
        esign: sanitizeEsignResponse(booking, existing),
      });
    }

    if (
      booking.esign?.status === "pending" &&
      booking.esign?.esign_link &&
      !forceReinitiate
    ) {
      const existing = await EsignRecord.findOne({ document_id: booking.esign.document_id });
      return res.status(200).json({
        success: true,
        alreadyPending: true,
        esign: sanitizeEsignResponse(booking, existing),
      });
    }

    const customer = await Customer.findById(booking.customer_id);
    if (!customer) {
      return res.status(404).json({ message: "Customer record not found for this booking" });
    }

    const bike = booking.bike_id
      ? await Bike.findById(booking.bike_id).populate("area_id", "name city").lean()
      : null;
    const cluster =
      !bike && booking.cluster_id
        ? await Cluster.findById(booking.cluster_id).populate("area_id", "name city").lean()
        : null;
    const bookingArea = booking.area_id
      ? await Area.findById(booking.area_id).select("name city").lean()
      : null;

    const pdfBuffer = await generateRentalAgreementPdf({
      booking: bookingArea ? { ...booking.toObject(), area_id: bookingArea } : booking,
      customer,
      bike,
      cluster,
    });
    const pdfBase64 = pdfBuffer.toString("base64");

    const shortToken = crypto.randomBytes(4).toString("hex");
    const referenceId = `PIPIP_AG_${String(booking._id).slice(-10)}_${shortToken}`;
    const docName = `Pipip_Agreement_${String(booking._id).slice(-8)}.pdf`;

    const cfg = signcareService.getSignCareConfig();
    const defaultReturnUrl =
      returnUrl ||
      (process.env.BASE_URL ? `${process.env.BASE_URL.replace(/\/+$/, "")}/` : null) ||
      cfg.returnUrl ||
      null;
    const resolvedWebhookUrl = resolveHttpsWebhookUrl(
      req,
      cfg.esignWebhookUrl,
      "/api/esign/webhook",
      cfg.webhookSecret
    );

    const signCareResp = await signcareService.createEsignRequest({
      referenceId,
      documentName: docName,
      pdfBase64,
      signerName: customer.name || booking.customer_name || "Customer",
      signerEmail: customer.email || booking.customer_email || "",
      signerPhone: customer.phone || booking.contact_number || "",
      userReferenceId: `CUST_${String(customer._id).slice(-12)}`,
      responseUrl: resolvedWebhookUrl,
      returnUrl: defaultReturnUrl,
      pageCoordinates: [AGREEMENT_SIGNATURE_PLACEMENT],
    });

    const esignDoc = await EsignRecord.create({
      booking_id: booking._id,
      customer_id: customer._id,
      reference_id: signCareResp.documentReferenceId,
      document_id: signCareResp.documentId,
      document_name: docName,
      signer_user_ref_id: signCareResp.userRefId,
      signer_id: signCareResp.signerId,
      esign_link: signCareResp.esignLink,
      status: "pending",
      signer_status: "Pending",
      last_checked_at: new Date(),
      initiated_by: req.user?._id || req.user?.id || null,
    });

    booking.esign = {
      status: "pending",
      document_id: signCareResp.documentId,
      reference_id: signCareResp.documentReferenceId,
      esign_link: signCareResp.esignLink,
      signer_status: "Pending",
      signed_document_url: null,
      signed_at: null,
      last_checked_at: new Date(),
      failure_reason: null,
    };
    await booking.save();

    await logAudit({
      action: "ESIGN_INITIATED",
      severity: "info",
      performed_by: req.user?._id || req.user?.id || null,
      user_email: req.user?.email || null,
      ip_address: getClientIp(req),
      target_id: String(booking._id),
      target_name: customer.name || booking.customer_name,
      details: {
        document_id: signCareResp.documentId,
        reference_id: signCareResp.documentReferenceId,
      },
    });

    res.status(200).json({
      success: true,
      esign: sanitizeEsignResponse(booking, esignDoc),
    });
  } catch (error) {
    console.error("[SignCare eSign Initiate Error]:", error.message);
    res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Failed to initiate rental agreement eSign",
      code: error.code || "ESIGN_INIT_FAILED",
    });
  }
};

/**
 * GET /api/esign/status/:bookingId
 * Queries SignCare POST /api/v1/eSign/status and updates Booking + Customer when Completed.
 */
exports.getEsignStatus = async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.bookingId);
    if (!booking) {
      return res.status(404).json({ message: "Booking not found" });
    }

    const hasAccess = await userCanAccessBooking(booking, req.user);
    if (!hasAccess) {
      return res.status(403).json({ message: "Access denied for this booking's area" });
    }

    const esignDoc = await EsignRecord.findOne({ booking_id: booking._id }).sort({ createdAt: -1 });
    const documentId = booking.esign?.document_id || esignDoc?.document_id;
    const referenceId = booking.esign?.reference_id || esignDoc?.reference_id;

    if (!documentId || !referenceId) {
      return res.status(200).json({
        success: true,
        esign: sanitizeEsignResponse(booking, esignDoc),
      });
    }

    if (
      booking.esign?.status === "completed" &&
      booking.esign?.signed_document_url &&
      req.query.refresh !== "true"
    ) {
      return res.status(200).json({
        success: true,
        esign: sanitizeEsignResponse(booking, esignDoc),
      });
    }

    const statusResult = await signcareService.getEsignStatus({
      documentId,
      documentReferenceId: referenceId,
    });

    const targetRecord =
      esignDoc ||
      (await EsignRecord.create({
        booking_id: booking._id,
        customer_id: booking.customer_id,
        reference_id: referenceId,
        document_id: documentId,
        status: "pending",
      }));

    await syncEsignFromSignCare({
      esignDoc: targetRecord,
      booking,
      statusResult,
      req,
    });

    res.status(200).json({
      success: true,
      esign: sanitizeEsignResponse(booking, targetRecord),
    });
  } catch (error) {
    console.error("[SignCare eSign Status Error]:", error.message);
    res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Failed to fetch eSign status",
    });
  }
};

/**
 * POST /api/esign/resend/:bookingId
 * Calls SignCare POST /api/v1/eSign/resendInvitation (1 req per 5 min limit).
 */
exports.resendEsignInvitation = async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.bookingId);
    if (!booking) {
      return res.status(404).json({ message: "Booking not found" });
    }

    const hasAccess = await userCanAccessBooking(booking, req.user);
    if (!hasAccess) {
      return res.status(403).json({ message: "Access denied for this booking's area" });
    }

    if (booking.esign?.status === "completed") {
      return res.status(400).json({ message: "Agreement is already signed." });
    }

    const esignDoc = await EsignRecord.findOne({ booking_id: booking._id }).sort({ createdAt: -1 });
    const documentId = booking.esign?.document_id || esignDoc?.document_id;
    if (!documentId) {
      return res.status(400).json({ message: "No active eSign invitation found for this booking." });
    }

    if (esignDoc?.last_resent_at) {
      const elapsedMs = Date.now() - new Date(esignDoc.last_resent_at).getTime();
      const cooldownMs = 5 * 60 * 1000;
      if (elapsedMs < cooldownMs) {
        const waitSec = Math.ceil((cooldownMs - elapsedMs) / 1000);
        return res.status(429).json({
          message: `SignCare allows resending once every 5 minutes. Please wait ${waitSec}s before resending.`,
        });
      }
    }

    await signcareService.resendEsignInvitation({ documentId });

    if (esignDoc) {
      esignDoc.last_resent_at = new Date();
      await esignDoc.save();
    }

    await logAudit({
      action: "ESIGN_RESENT",
      severity: "info",
      performed_by: req.user?._id || req.user?.id || null,
      user_email: req.user?.email || null,
      ip_address: getClientIp(req),
      target_id: String(booking._id),
      target_name: booking.customer_name || null,
      details: { document_id: documentId },
    });

    res.status(200).json({
      success: true,
      message: "eSign invitation resent to customer.",
      esign: sanitizeEsignResponse(booking, esignDoc),
    });
  } catch (error) {
    console.error("[SignCare eSign Resend Error]:", error.message);
    res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Failed to resend eSign invitation",
    });
  }
};

/**
 * POST /api/esign/webhook
 * SignCare eSign Webhook Receiver.
 * Re-verifies document status directly with SignCare POST /api/v1/eSign/status
 * so forged webhook calls cannot mark agreements signed.
 */
exports.handleEsignWebhook = async (req, res) => {
  try {
    const { webhookSecret } = signcareService.getSignCareConfig();
    if (webhookSecret) {
      const incomingToken = req.headers["x-webhook-secret"] || req.query?.token;
      if (incomingToken !== webhookSecret) {
        return res.status(401).json({ message: "Unauthorized webhook request" });
      }
    }

    const body = req.body || {};
    const payload = body.data && typeof body.data === "object" ? body.data : body;
    const documentId = payload.documentId;
    const documentReferenceId = payload.documentReferenceId;

    if (!documentId) {
      return res.status(200).json({ status: 200, message: "Webhook received" });
    }

    const esignDoc = await EsignRecord.findOne({ document_id: documentId });
    const booking = esignDoc
      ? await Booking.findById(esignDoc.booking_id)
      : await Booking.findOne({ "esign.document_id": documentId });

    if (!booking) {
      return res.status(200).json({ status: 200, message: "Webhook received" });
    }

    if (esignDoc) {
      esignDoc.webhook_events_count = (esignDoc.webhook_events_count || 0) + 1;
      await esignDoc.save();
    }

    if (booking.esign?.status === "completed" && booking.esign?.signed_document_url) {
      return res.status(200).json({ status: 200, message: "Webhook received" });
    }

    // Authoritative server-to-server verification with SignCare
    const refId = documentReferenceId || booking.esign?.reference_id || esignDoc?.reference_id;
    const verifiedStatus = await signcareService.getEsignStatus({
      documentId,
      documentReferenceId: refId,
    });

    const targetRecord =
      esignDoc ||
      (await EsignRecord.create({
        booking_id: booking._id,
        customer_id: booking.customer_id,
        reference_id: refId,
        document_id: documentId,
        status: "pending",
      }));

    await syncEsignFromSignCare({
      esignDoc: targetRecord,
      booking,
      statusResult: verifiedStatus,
      req,
    });

    res.status(200).json({ status: 200, message: "Webhook received" });
  } catch (error) {
    console.error("[SignCare eSign Webhook Error]:", error.message);
    res.status(200).json({ status: 200, message: "Webhook received" });
  }
};

/**
 * GET /api/esign/document/:bookingId
 * Streams the signed rental agreement PDF through the backend so browser PDF viewers
 * never fail with Cloudinary raw-PDF ACL 401 errors.
 */
exports.streamSignedAgreementPdf = async (req, res) => {
  try {
    const { bookingId } = req.params;
    const booking = await Booking.findById(bookingId);
    if (!booking) {
      return res.status(404).json({ message: "Booking not found" });
    }

    const hasAccess = await userCanAccessBooking(booking, req.user);
    if (!hasAccess) {
      return res.status(403).json({ message: "Access denied for this booking" });
    }

    const esignDoc = await EsignRecord.findOne({ booking_id: booking._id })
      .sort({ createdAt: -1 })
      .lean();
    const pdfUrl =
      booking.esign?.signed_document_url || esignDoc?.signed_document_url || null;

    const docId = booking.esign?.document_id || esignDoc?.document_id;
    const refId = booking.esign?.reference_id || esignDoc?.reference_id;

    if (pdfUrl) {
      try {
        const buf = await fetchPdfBufferFromCloudinaryUrl(pdfUrl);
        await logAudit({
          action: "ESIGN_DOCUMENT_VIEWED",
          severity: "info",
          performed_by: req.user?._id || req.user?.id || null,
          user_email: req.user?.email || null,
          ip_address: getClientIp(req),
          user_agent: req.headers?.["user-agent"] || "",
          target_id: String(booking._id),
          target_name: booking.customer_name || null,
          details: { document_id: docId || null, reference_id: refId || null, source: "cloudinary" },
        });
        res.setHeader("Content-Type", "application/pdf");
        res.setHeader("Cache-Control", "private, no-store");
        res.setHeader(
          "Content-Disposition",
          `inline; filename="Pipip_Agreement_${String(booking._id).slice(-8)}.pdf"`
        );
        return res.send(buf);
      } catch (cldErr) {
        console.warn("[eSign PDF Cloudinary Fetch Fallback]:", cldErr.message);
      }
    }

    if (docId && refId) {
      const statusResult = await signcareService.getEsignStatus({
        documentId: docId,
        documentReferenceId: refId,
      });
      if (statusResult?.signedPdfBase64) {
        const buf = Buffer.from(statusResult.signedPdfBase64, "base64");
        await logAudit({
          action: "ESIGN_DOCUMENT_VIEWED",
          severity: "info",
          performed_by: req.user?._id || req.user?.id || null,
          user_email: req.user?.email || null,
          ip_address: getClientIp(req),
          user_agent: req.headers?.["user-agent"] || "",
          target_id: String(booking._id),
          target_name: booking.customer_name || null,
          details: { document_id: docId, reference_id: refId, source: "signcare" },
        });
        res.setHeader("Content-Type", "application/pdf");
        res.setHeader("Cache-Control", "private, no-store");
        res.setHeader(
          "Content-Disposition",
          `inline; filename="Pipip_Agreement_${String(booking._id).slice(-8)}.pdf"`
        );
        return res.send(buf);
      }
    }

    return res.status(404).json({ message: "Signed rental agreement PDF is not available yet" });
  } catch (error) {
    console.error("[Stream Signed Agreement PDF Error]:", error.message);
    return res.status(error.statusCode || 500).json({
      message: error.message || "Failed to load signed agreement PDF",
    });
  }
};

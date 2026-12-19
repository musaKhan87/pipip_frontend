const axios = require("axios");
const crypto = require("crypto");

/**
 * SignCare Core API Service (DigiLocker Aadhaar KYC & Electronic eSign)
 * Keeps all credentials strictly server-side and masks/omits sensitive PII & OTPs.
 */

function getSignCareConfig() {
  const baseUrl = (process.env.SIGNCARE_BASE_URL || "https://uat-ext.signcare.io").replace(/\/+$/, "");
  const apiKey = (process.env.SIGNCARE_API_KEY || "").trim();
  const appId = (process.env.SIGNCARE_APP_ID || "").trim();
  const publicBaseUrl = (process.env.SIGNCARE_PUBLIC_BASE_URL || "").trim().replace(/\/+$/, "");
  const legacyWebhookUrl = (process.env.SIGNCARE_WEBHOOK_URL || "").trim();
  const aadhaarWebhookUrl =
    (process.env.SIGNCARE_AADHAAR_WEBHOOK_URL || "").trim() ||
    (publicBaseUrl ? `${publicBaseUrl}/api/kyc/aadhaar/webhook` : "") ||
    legacyWebhookUrl;
  const esignWebhookUrl =
    (process.env.SIGNCARE_ESIGN_WEBHOOK_URL || "").trim() ||
    (publicBaseUrl ? `${publicBaseUrl}/api/esign/webhook` : "") ||
    legacyWebhookUrl;
  const returnUrl = (process.env.SIGNCARE_RETURN_URL || "").trim();
  const webhookSecret = (process.env.SIGNCARE_WEBHOOK_SECRET || "").trim();
  const serviceName = sanitizeLabel(
    process.env.SIGNCARE_SERVICE_NAME || "Pipip Services",
    "Pipip Services"
  );
  const purpose = sanitizeLabel(
    process.env.SIGNCARE_PURPOSE || "Know Your Customer",
    "Know Your Customer"
  );

  return {
    baseUrl,
    apiKey,
    appId,
    publicBaseUrl,
    aadhaarWebhookUrl,
    esignWebhookUrl,
    webhookUrl: legacyWebhookUrl,
    returnUrl,
    webhookSecret,
    serviceName,
    purpose,
  };
}

function assertConfigured() {
  const cfg = getSignCareConfig();
  if (
    !cfg.apiKey ||
    !cfg.appId ||
    cfg.apiKey.startsWith("your_") ||
    cfg.appId.startsWith("your_")
  ) {
    const err = new Error(
      "SignCare API credentials (SIGNCARE_API_KEY and SIGNCARE_APP_ID) are not configured on the server."
    );
    err.statusCode = 503;
    err.code = "SIGNCARE_NOT_CONFIGURED";
    throw err;
  }
  return cfg;
}

function buildHeaders(cfg) {
  return {
    "X-API-KEY": cfg.apiKey,
    "X-API-APP-ID": cfg.appId,
    "Content-Type": "application/json",
  };
}

function sanitizeLabel(value, fallback) {
  const cleaned = String(value || "")
    .replace(/[^A-Za-z0-9_ ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 100);
  return cleaned || fallback;
}

function sanitizeIdentifier(value, prefix = "PIPIP") {
  const cleaned = String(value || "")
    .replace(/[^A-Za-z0-9_-]/g, "_")
    .slice(0, 64);
  if (cleaned) return cleaned;
  return `${prefix}_${crypto.randomUUID().replace(/-/g, "").slice(0, 20)}`;
}

function sanitizeDocFileName(value) {
  const cleaned = String(value || "Pipip_Rental_Agreement.pdf")
    .replace(/[^A-Za-z0-9 ,@_.'\-()[\]]/g, "_")
    .trim()
    .slice(0, 50);
  if (!cleaned) return "Agreement.pdf";
  return cleaned.toLowerCase().endsWith(".pdf") ? cleaned : `${cleaned.slice(0, 46)}.pdf`;
}

function normalizeIndianMobile(phone) {
  const digits = String(phone || "").replace(/\D/g, "");
  if (digits.length === 10) return digits;
  if (digits.length > 10) return digits.slice(-10);
  return "";
}

function maskAadhaar(rawUid) {
  if (!rawUid) return null;
  const digits = String(rawUid).replace(/\D/g, "");
  if (digits.length >= 4) {
    return `XXXX-XXXX-${digits.slice(-4)}`;
  }
  const str = String(rawUid).trim();
  if (str.length >= 4) {
    return `XXXX-XXXX-${str.slice(-4)}`;
  }
  return null;
}

function extractXmlAttr(xml, attrName) {
  if (!xml || typeof xml !== "string") return null;
  const regex = new RegExp(`\\b${attrName}\\s*=\\s*["']([^"']*)["']`, "i");
  const match = xml.match(regex);
  return match ? match[1].trim() : null;
}

function extractXmlTagText(xml, tagName) {
  if (!xml || typeof xml !== "string") return null;
  const regex = new RegExp(`<${tagName}[^>]*>([^<]+)</${tagName}>`, "i");
  const match = xml.match(regex);
  return match ? match[1].trim() : null;
}

function firstNonEmpty(...vals) {
  for (const v of vals) {
    if (v !== undefined && v !== null) {
      const s = String(v).trim();
      if (s && s !== "null" && s !== "undefined") return s;
    }
  }
  return null;
}

/**
 * Extracts a portrait JPEG image (e.g. driver passport photo) embedded inside a
 * DigiLocker PDF's /DCTDecode image XObjects. Excludes square QR seals, wide banners,
 * and narrow tall emblems by checking portrait aspect ratio (0.62 <= w/h <= 0.92).
 */
function extractPortraitJpegBase64FromPdf(pdfBase64) {
  if (!pdfBase64 || typeof pdfBase64 !== "string") return null;
  try {
    const clean = pdfBase64.replace(/^data:application\/pdf;base64,/i, "");
    const buf = Buffer.from(clean, "base64");
    const latin = buf.toString("latin1");
    const objRegex = /(\d+)\s+0\s+obj\b([\s\S]*?)endobj/g;
    const candidates = [];
    let m;

    while ((m = objRegex.exec(latin)) !== null) {
      const body = m[2];
      if (!/\/Subtype\s*\/Image\b/.test(body) || !/\/Filter\s*\/DCTDecode\b/.test(body)) {
        continue;
      }
      const w = parseInt(body.match(/\/Width\s+(\d+)/)?.[1] || "0", 10);
      const h = parseInt(body.match(/\/Height\s+(\d+)/)?.[1] || "0", 10);
      if (w < 80 || h < 100) continue;
      const ratio = w / h;
      if (ratio < 0.62 || ratio > 0.92) continue;

      const streamMarkerIdx = body.indexOf("stream");
      const endStreamIdx = body.lastIndexOf("endstream");
      if (streamMarkerIdx === -1 || endStreamIdx <= streamMarkerIdx) continue;

      let startOffset = streamMarkerIdx + 6;
      if (body[startOffset] === "\r" && body[startOffset + 1] === "\n") {
        startOffset += 2;
      } else if (body[startOffset] === "\n" || body[startOffset] === "\r") {
        startOffset += 1;
      }

      let imgBuf = Buffer.from(body.slice(startOffset, endStreamIdx), "latin1");
      // Trim trailing stream newline before endstream
      while (
        imgBuf.length > 2 &&
        (imgBuf[imgBuf.length - 1] === 0x0a || imgBuf[imgBuf.length - 1] === 0x0d)
      ) {
        imgBuf = imgBuf.subarray(0, imgBuf.length - 1);
      }

      if (imgBuf.length > 500 && imgBuf[0] === 0xff && imgBuf[1] === 0xd8) {
        candidates.push({
          score: Math.abs(ratio - 0.75),
          base64: imgBuf.toString("base64"),
        });
      }
    }

    if (candidates.length === 0) return null;
    candidates.sort((a, b) => a.score - b.score);
    return candidates[0].base64;
  } catch {
    return null;
  }
}

function extractCompleteAddress(detailsObj = {}, dataXml = null) {
  const nestedAddr =
    (typeof detailsObj?.address === "object" && detailsObj.address !== null
      ? detailsObj.address
      : null) ||
    (typeof detailsObj?.splitAddress === "object" && detailsObj.splitAddress !== null
      ? detailsObj.splitAddress
      : null) ||
    (typeof detailsObj?.split_address === "object" && detailsObj.split_address !== null
      ? detailsObj.split_address
      : null) ||
    (typeof detailsObj?.addressDetails === "object" && detailsObj.addressDetails !== null
      ? detailsObj.addressDetails
      : null) ||
    {};

  const addressParts = {
    care_of: firstNonEmpty(
      detailsObj?.co,
      detailsObj?.careOf,
      detailsObj?.care_of,
      detailsObj?.fatherName,
      nestedAddr?.co,
      nestedAddr?.careOf,
      extractXmlAttr(dataXml, "co")
    ),
    house: firstNonEmpty(
      detailsObj?.house,
      nestedAddr?.house,
      nestedAddr?.houseNumber,
      detailsObj?.addressLine1,
      nestedAddr?.addressLine1,
      extractXmlAttr(dataXml, "house")
    ),
    street: firstNonEmpty(
      detailsObj?.street,
      nestedAddr?.street,
      detailsObj?.addressLine2,
      nestedAddr?.addressLine2,
      extractXmlAttr(dataXml, "street")
    ),
    landmark: firstNonEmpty(
      detailsObj?.lm,
      detailsObj?.landmark,
      nestedAddr?.lm,
      nestedAddr?.landmark,
      detailsObj?.addressLine3,
      nestedAddr?.addressLine3,
      extractXmlAttr(dataXml, "lm")
    ),
    locality: firstNonEmpty(
      detailsObj?.loc,
      detailsObj?.locality,
      nestedAddr?.loc,
      nestedAddr?.locality,
      extractXmlAttr(dataXml, "loc")
    ),
    vtc: firstNonEmpty(
      detailsObj?.vtc,
      detailsObj?.village,
      detailsObj?.city,
      nestedAddr?.vtc,
      nestedAddr?.village,
      nestedAddr?.city,
      extractXmlAttr(dataXml, "vtc")
    ),
    post_office: firstNonEmpty(
      detailsObj?.po,
      detailsObj?.postOffice,
      nestedAddr?.po,
      extractXmlAttr(dataXml, "po")
    ),
    subdist: firstNonEmpty(
      detailsObj?.subdist,
      detailsObj?.subDistrict,
      nestedAddr?.subdist,
      nestedAddr?.subDistrict,
      extractXmlAttr(dataXml, "subdist")
    ),
    district: firstNonEmpty(
      detailsObj?.dist,
      detailsObj?.district,
      nestedAddr?.dist,
      nestedAddr?.district,
      extractXmlAttr(dataXml, "dist")
    ),
    state: firstNonEmpty(
      detailsObj?.state,
      nestedAddr?.state,
      extractXmlAttr(dataXml, "state")
    ),
    pincode: firstNonEmpty(
      detailsObj?.pc,
      detailsObj?.pincode,
      detailsObj?.pinCode,
      detailsObj?.pin_code,
      detailsObj?.zip,
      nestedAddr?.pc,
      nestedAddr?.pincode,
      nestedAddr?.pinCode,
      extractXmlAttr(dataXml, "pc")
    ),
    country: firstNonEmpty(
      detailsObj?.country,
      nestedAddr?.country,
      extractXmlAttr(dataXml, "country")
    ),
  };

  const assembledParts = [
    addressParts.care_of,
    addressParts.house,
    addressParts.street,
    addressParts.landmark,
    addressParts.locality,
    addressParts.vtc,
    addressParts.post_office ? `PO: ${addressParts.post_office}` : null,
    addressParts.subdist,
    addressParts.district,
    addressParts.state,
    addressParts.pincode,
    addressParts.country,
  ].filter(Boolean);

  // Deduplicate case-insensitively while preserving order
  const seen = new Set();
  const uniqueParts = [];
  for (const part of assembledParts) {
    const key = part.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      uniqueParts.push(part);
    }
  }
  const assembledAddress = uniqueParts.length > 0 ? uniqueParts.join(", ") : null;

  const directStringAddress = firstNonEmpty(
    typeof detailsObj?.address === "string" ? detailsObj.address : null,
    detailsObj?.full_address,
    detailsObj?.fullAddress,
    detailsObj?.formattedAddress,
    detailsObj?.completeAddress
  );

  // Choose whichever carries fuller address information, or combine if directStringAddress is only line 1
  let completeAddress = assembledAddress || directStringAddress;
  if (directStringAddress && assembledAddress) {
    if (directStringAddress.length > assembledAddress.length) {
      completeAddress = directStringAddress;
    } else if (!assembledAddress.toLowerCase().includes(directStringAddress.toLowerCase())) {
      completeAddress = `${directStringAddress}, ${assembledAddress}`;
    }
  }

  return { completeAddress, addressParts };
}

function findDocNode(data, code) {
  const upperCode = code.toUpperCase();
  const aliases = {
    ADHAR: ["ADHAR", "adhar", "aadhaar", "Aadhaar", "AADHAAR"],
    PANCR: ["PANCR", "pancr", "pan", "PAN", "panCard", "PAN_CARD"],
    DRVLC: ["DRVLC", "drvlc", "dl", "DL", "drivingLicence", "drivingLicense", "DRIVING_LICENCE"],
    RVCER: ["RVCER", "rvcer", "rc", "RC"],
  }[upperCode] || [upperCode];

  for (const key of aliases) {
    if (data?.[key] && typeof data[key] === "object") {
      return data[key];
    }
  }

  const docsList = Array.isArray(data?.documents)
    ? data.documents
    : Array.isArray(data?.docs)
      ? data.docs
      : Array.isArray(data?.fetchedDocuments)
        ? data.fetchedDocuments
        : null;

  if (docsList) {
    const match = docsList.find((d) => {
      const t = String(d?.docType || d?.type || d?.doc_type || d?.doctype || "").toUpperCase();
      return t === upperCode || aliases.some((a) => a.toUpperCase() === t);
    });
    if (match) return match;
  }

  return null;
}

function parseAxiosError(error, contextLabel) {
  const status = error?.response?.status || error?.statusCode || 502;
  const respData = error?.response?.data;
  const msg =
    respData?.message ||
    respData?.error ||
    (Array.isArray(respData?.messages) ? respData.messages.join(", ") : null) ||
    error?.message ||
    `${contextLabel} request failed`;

  const err = new Error(msg);
  err.statusCode = status >= 400 && status < 600 ? status : 502;
  err.providerCode = respData?.code || respData?.statusCode || status;
  return err;
}

async function requestWithTransientRetry(fn, retries = 1) {
  let lastErr;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      const status = err?.response?.status;
      const isTransient = !status || status >= 500 || err.code === "ECONNABORTED";
      if (!isTransient || attempt === retries) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, 700 * (attempt + 1)));
    }
  }
  throw lastErr;
}

/**
 * 1. Initialize SignCare DigiLocker Aadhaar KYC session
 * POST /api/v1/digilocker/init
 */
async function initDigilocker({
  requestId,
  usingAadhaar = true,
  mobileNumber,
  redirectUrl,
  webhookUrl,
  docs = ["ADHAR"],
}) {
  const cfg = assertConfigured();

  const body = {
    consent: "Y",
    consent_text:
      "I consent to SignCare fetching the requested information via this API",
    request_id: requestId || crypto.randomUUID(),
    docs: Array.isArray(docs) && docs.length > 0 ? docs : ["ADHAR"],
    using_aadhaar: Boolean(usingAadhaar),
    purpose: cfg.purpose,
    service_name: cfg.serviceName,
  };

  const effectiveWebhookUrl = (webhookUrl || cfg.aadhaarWebhookUrl || "").trim();
  if (effectiveWebhookUrl.startsWith("https://")) {
    body.webhookUrl = effectiveWebhookUrl;
  }

  const effectiveRedirectUrl = (redirectUrl || cfg.returnUrl || "").trim();
  if (
    effectiveRedirectUrl.startsWith("https://") ||
    effectiveRedirectUrl.startsWith("http://localhost") ||
    effectiveRedirectUrl.startsWith("http://127.0.0.1")
  ) {
    body.redirectUrl = effectiveRedirectUrl;
  }

  if (!body.using_aadhaar && mobileNumber) {
    const cleanMobile = normalizeIndianMobile(mobileNumber);
    if (cleanMobile) body.mobileNumber = cleanMobile;
  }

  try {
    const response = await axios.post(
      `${cfg.baseUrl}/api/v1/digilocker/init`,
      body,
      {
        headers: buildHeaders(cfg),
        timeout: 15000,
      }
    );

    const raw = response.data || {};
    const payload = raw.data && typeof raw.data === "object" ? raw.data : raw;

    const transactionId =
      payload.transection_Id ||
      payload.transactionId ||
      payload.transaction_id ||
      raw.transection_Id ||
      raw.transactionId ||
      null;

    const requestUrl =
      payload.request_url ||
      payload.requestUrl ||
      raw.request_url ||
      raw.requestUrl ||
      null;

    if (!transactionId || !requestUrl) {
      throw new Error(
        raw.message || "SignCare DigiLocker init did not return transactionId and request_url."
      );
    }

    return {
      requestId: body.request_id,
      transactionId,
      requestUrl,
      isBillable: Boolean(payload.isBillable ?? raw.isBillable ?? false),
      rawStatus: raw.status || payload.status || "INITIATED",
    };
  } catch (error) {
    throw parseAxiosError(error, "SignCare DigiLocker init");
  }
}

/**
 * Parse SignCare DigiLocker details or webhook payload safely.
 * Masks Aadhaar numbers and extracts only non-sensitive demographic KYC attributes.
 */
function parseDigilockerResponse(rawPayload) {
  const root = rawPayload || {};
  const data = root.data && typeof root.data === "object" ? root.data : root;

  const transactionId =
    data.transection_Id ||
    data.transactionId ||
    data.transaction_id ||
    root.transection_Id ||
    root.transactionId ||
    null;

  const rawStatus = String(
    data.status ||
      root.status ||
      data.digilocker_status ||
      data.documentStatus ||
      ""
  ).toLowerCase();

  const message = String(root.message || data.message || "").toLowerCase();

  // Check if permanently deleted (>30 days) or expired
  if (
    rawStatus.includes("expired") ||
    rawStatus.includes("deleted") ||
    message.includes("permanently deleted") ||
    (!rawStatus.includes("fail") && !rawStatus.includes("reject") && message.includes("expired"))
  ) {
    return {
      status: "expired",
      transactionId,
      isBillable: Boolean(data.isBillable ?? root.isBillable ?? false),
      verifiedDetails: null,
      failureReason: root.message || data.message || "DigiLocker session expired or deleted after 30 days.",
      providerMetadata: {
        raw_status: rawStatus || "expired",
        is_billable: Boolean(data.isBillable ?? root.isBillable ?? false),
      },
    };
  }

  // Locate ADHAR, PANCR, DRVLC document nodes across SignCare envelope shapes
  const adharDoc = findDocNode(data, "ADHAR") || data;
  const panDoc = findDocNode(data, "PANCR");
  const dlDoc = findDocNode(data, "DRVLC");

  const detailsObj =
    adharDoc?.Details ||
    adharDoc?.details ||
    data.Details ||
    data.details ||
    null;

  const dataXml =
    adharDoc?.DataXml ||
    adharDoc?.dataXml ||
    data.DataXml ||
    data.dataXml ||
    null;

  const parsedName = firstNonEmpty(
    detailsObj?.name,
    detailsObj?.fullName,
    detailsObj?.Name,
    extractXmlAttr(dataXml, "name"),
    extractXmlTagText(dataXml, "name")
  );

  const parsedUid = firstNonEmpty(
    detailsObj?.uid,
    detailsObj?.aadhaarNumber,
    detailsObj?.aadhaar_number,
    detailsObj?.maskedAadhaar,
    extractXmlAttr(dataXml, "uid")
  );

  const parsedDob = firstNonEmpty(
    detailsObj?.dob,
    detailsObj?.dateOfBirth,
    detailsObj?.DOB,
    extractXmlAttr(dataXml, "dob"),
    extractXmlTagText(dataXml, "dob")
  );

  const parsedGender = firstNonEmpty(
    detailsObj?.gender,
    detailsObj?.Gender,
    extractXmlAttr(dataXml, "gender"),
    extractXmlTagText(dataXml, "gender")
  );

  const parsedPhone = firstNonEmpty(
    detailsObj?.phone,
    detailsObj?.mobile,
    detailsObj?.mobileNumber,
    extractXmlAttr(dataXml, "phone"),
    extractXmlAttr(dataXml, "m")
  );

  const { completeAddress, addressParts } = extractCompleteAddress(detailsObj || {}, dataXml);
  const parsedCareOf = addressParts.care_of;
  const parsedPincode = addressParts.pincode;
  const parsedState = addressParts.state;

  const photoBase64 = firstNonEmpty(
    detailsObj?.photo,
    detailsObj?.Photo,
    detailsObj?.image,
    detailsObj?.pht,
    adharDoc?.photo,
    data?.photo,
    extractXmlTagText(dataXml, "Pht")
  );
  const pdfBase64 = firstNonEmpty(
    adharDoc?.dataPdf,
    adharDoc?.DataPdf,
    adharDoc?.pdf,
    data?.dataPdf
  );

  // Parse PANCR (PAN Card) if returned
  let panDetails = null;
  let panPdfBase64 = null;
  if (panDoc) {
    const pDet = panDoc.Details || panDoc.details || panDoc;
    const pXml = panDoc.DataXml || panDoc.dataXml || null;
    const panUriMatch = String(panDoc?.issued?.uri || "").match(/-PANCR-([A-Za-z0-9]+)$/i);
    const panNum = firstNonEmpty(
      pDet?.pan,
      pDet?.panNumber,
      pDet?.pan_number,
      pDet?.idNumber,
      pDet?.uid,
      extractXmlAttr(pXml, "num"),
      extractXmlAttr(pXml, "pan"),
      extractXmlTagText(pXml, "PAN"),
      panUriMatch ? panUriMatch[1] : null
    );
    const panName = firstNonEmpty(
      pDet?.name,
      pDet?.fullName,
      extractXmlAttr(pXml, "name"),
      extractXmlTagText(pXml, "Name"),
      String(panDoc.status || "").toUpperCase() === "FETCHED" ? parsedName : null
    );
    const panDob = firstNonEmpty(
      pDet?.dob,
      pDet?.dateOfBirth,
      extractXmlAttr(pXml, "dob"),
      extractXmlTagText(pXml, "DOB")
    );
    panPdfBase64 = firstNonEmpty(
      panDoc?.dataPdf,
      panDoc?.DataPdf,
      panDoc?.pdf
    );
    if (panNum || panName || panPdfBase64 || String(panDoc.status || "").toUpperCase() === "FETCHED") {
      panDetails = {
        status: "verified",
        pan_number: panNum,
        name: panName,
        dob: panDob,
        verified_at: new Date(),
      };
    }
  }

  // Parse DRVLC (Driving Licence) if returned
  let dlDetails = null;
  let dlPdfBase64 = null;
  if (dlDoc) {
    const dDet = dlDoc.Details || dlDoc.details || dlDoc;
    const dXml = dlDoc.DataXml || dlDoc.dataXml || null;
    const issuedInfo = dlDoc.issued && typeof dlDoc.issued === "object" ? dlDoc.issued : null;
    const dlUriMatch = String(issuedInfo?.uri || "").match(/-DRVLC-([A-Za-z0-9/_-]+)$/i);
    const dlNum = firstNonEmpty(
      dDet?.dlNumber,
      dDet?.dl_number,
      dDet?.licenceNumber,
      dDet?.licenseNumber,
      dDet?.dlNo,
      dDet?.idNumber,
      dDet?.uid,
      extractXmlAttr(dXml, "dlno"),
      extractXmlAttr(dXml, "num"),
      extractXmlTagText(dXml, "DLNumber"),
      dlUriMatch ? dlUriMatch[1] : null
    );
    const dlStatusFetched = String(dlDoc.status || "").toUpperCase() === "FETCHED";
    const dlName = firstNonEmpty(
      dDet?.name,
      dDet?.fullName,
      extractXmlAttr(dXml, "name"),
      extractXmlTagText(dXml, "Name"),
      dlStatusFetched ? parsedName : null
    );
    const dlDob = firstNonEmpty(
      dDet?.dob,
      dDet?.dateOfBirth,
      extractXmlAttr(dXml, "dob"),
      extractXmlTagText(dXml, "DOB"),
      dlStatusFetched ? parsedDob : null
    );
    const dlGuardian = firstNonEmpty(
      dDet?.fatherName,
      dDet?.co,
      dDet?.swd,
      dDet?.relationName,
      extractXmlAttr(dXml, "swd"),
      extractXmlAttr(dXml, "co")
    );
    const { completeAddress: dlAddress } = extractCompleteAddress(dDet || {}, dXml);
    const dlIssue = firstNonEmpty(
      dDet?.issueDate,
      dDet?.doi,
      dDet?.issuedOn,
      extractXmlAttr(dXml, "issuedOn"),
      extractXmlAttr(dXml, "doi"),
      issuedInfo?.date
    );
    const dlValidTill = firstNonEmpty(
      dDet?.validTill,
      dDet?.expiryDate,
      dDet?.validity,
      dDet?.ntValidityTo,
      dDet?.trValidityTo,
      extractXmlAttr(dXml, "validTill"),
      extractXmlAttr(dXml, "doe")
    );
    const rawCov = dDet?.vehicleClasses || dDet?.cov || dDet?.classOfVehicle || extractXmlAttr(dXml, "cov");
    const dlClasses = Array.isArray(rawCov)
      ? rawCov.map((c) => String(c).trim()).filter(Boolean)
      : typeof rawCov === "string" && rawCov.trim()
        ? rawCov.split(/[,/]+/).map((c) => c.trim()).filter(Boolean)
        : [];
    const dlRto = firstNonEmpty(
      dDet?.rto,
      dDet?.rtoName,
      dDet?.issuingAuthority,
      extractXmlAttr(dXml, "rto"),
      issuedInfo?.issuer
    );
    dlPdfBase64 = firstNonEmpty(
      dlDoc?.dataPdf,
      dlDoc?.DataPdf,
      dlDoc?.pdf
    );
    const dlPhotoBase64 = firstNonEmpty(
      dDet?.photo,
      dDet?.Photo,
      dDet?.image,
      dlDoc?.photo,
      extractXmlTagText(dXml, "Pht"),
      extractPortraitJpegBase64FromPdf(dlPdfBase64)
    );

    if (dlNum || dlName || dlPdfBase64 || dlStatusFetched) {
      dlDetails = {
        status: "verified",
        dl_number: dlNum,
        name: dlName,
        dob: dlDob,
        father_or_husband_name: dlGuardian,
        address: dlAddress,
        issue_date: dlIssue,
        valid_till: dlValidTill,
        vehicle_classes: dlClasses,
        rto_name: dlRto,
        verified_at: new Date(),
        _photoBase64: dlPhotoBase64 || null,
      };
    }
  }

  const dlPhotoBase64 = dlDetails?._photoBase64 || null;
  if (dlDetails && "_photoBase64" in dlDetails) {
    delete dlDetails._photoBase64;
  }

  const hasVerifiedIdentity = Boolean(parsedName || parsedUid || detailsObj || dataXml || panDetails || dlDetails);

  if (
    rawStatus.includes("fail") ||
    rawStatus.includes("reject") ||
    rawStatus.includes("cancel") ||
    rawStatus.includes("error") ||
    (root.success === false && !hasVerifiedIdentity && !rawStatus.includes("pending"))
  ) {
    return {
      status: "failed",
      transactionId,
      isBillable: Boolean(data.isBillable ?? root.isBillable ?? false),
      verifiedDetails: null,
      panDetails: null,
      dlDetails: null,
      failureReason:
        root.message ||
        data.message ||
        data.error ||
        "DigiLocker Aadhaar verification failed or was cancelled.",
      providerMetadata: {
        raw_status: rawStatus || "failed",
        is_billable: Boolean(data.isBillable ?? root.isBillable ?? false),
      },
    };
  }

  if (
    hasVerifiedIdentity &&
    (rawStatus === "" ||
      rawStatus.includes("success") ||
      rawStatus.includes("complete") ||
      rawStatus.includes("verified") ||
      rawStatus === "ok" ||
      root.success === true)
  ) {
    return {
      status: "verified",
      transactionId,
      isBillable: Boolean(data.isBillable ?? root.isBillable ?? true),
      verifiedDetails: {
        masked_aadhaar: maskAadhaar(parsedUid),
        name: parsedName,
        dob: parsedDob,
        gender: parsedGender,
        phone: parsedPhone ? normalizeIndianMobile(parsedPhone) : null,
        address: completeAddress,
        address_parts: addressParts,
        pincode: parsedPincode,
        state: parsedState,
        care_of: parsedCareOf,
      },
      aadhaarAssets: {
        photoBase64: photoBase64 || null,
        pdfBase64: pdfBase64 || null,
      },
      dlAssets: {
        photoBase64: dlPhotoBase64 || null,
        pdfBase64: dlPdfBase64 || null,
      },
      panAssets: {
        pdfBase64: panPdfBase64 || null,
      },
      panDetails,
      dlDetails,
      failureReason: null,
      providerMetadata: {
        raw_status: rawStatus || "verified",
        is_billable: Boolean(data.isBillable ?? root.isBillable ?? true),
        has_xml: Boolean(dataXml),
        fetched_docs: [
          parsedName || parsedUid ? "ADHAR" : null,
          panDetails ? "PANCR" : null,
          dlDetails ? "DRVLC" : null,
        ].filter(Boolean),
      },
    };
  }

  return {
    status: "pending",
    transactionId,
    isBillable: Boolean(data.isBillable ?? root.isBillable ?? false),
    verifiedDetails: null,
    panDetails: null,
    dlDetails: null,
    failureReason: null,
    providerMetadata: {
      raw_status: rawStatus || "pending",
      is_billable: Boolean(data.isBillable ?? root.isBillable ?? false),
    },
  };
}

/**
 * 2. Fetch SignCare DigiLocker document details by transactionId
 * GET /api/v1/digilocker/details/{transactionId}
 */
async function getDigilockerDetails(transactionId) {
  const cfg = assertConfigured();
  if (!transactionId) {
    const err = new Error("DigiLocker transactionId is required");
    err.statusCode = 400;
    throw err;
  }

  try {
    const response = await requestWithTransientRetry(() =>
      axios.get(
        `${cfg.baseUrl}/api/v1/digilocker/details/${encodeURIComponent(transactionId)}`,
        {
          headers: {
            "X-API-KEY": cfg.apiKey,
            "X-API-APP-ID": cfg.appId,
          },
          timeout: 15000,
        }
      )
    );

    return parseDigilockerResponse(response.data);
  } catch (error) {
    // SignCare may return 400/404 while user hasn't finished consent yet
    const status = error?.response?.status;
    const msg = String(error?.response?.data?.message || "").toLowerCase();
    if (
      status === 404 ||
      msg.includes("pending") ||
      msg.includes("not completed") ||
      msg.includes("in progress")
    ) {
      return {
        status: "pending",
        transactionId,
        isBillable: false,
        verifiedDetails: null,
        failureReason: null,
        providerMetadata: { raw_status: "pending", http_status: status },
      };
    }
    throw parseAxiosError(error, "SignCare DigiLocker details");
  }
}

/**
 * 3. Initiate SignCare Electronic Signature (eSign) request
 * POST /api/v1/eSign/request
 */
async function createEsignRequest({
  referenceId,
  documentName,
  pdfBase64,
  signerName,
  signerEmail,
  signerPhone,
  userReferenceId,
  responseUrl,
  returnUrl,
  pageCoordinates = null,
}) {
  const cfg = assertConfigured();

  const cleanEmail = signerEmail && String(signerEmail).includes("@") ? String(signerEmail).trim() : "";
  const cleanPhone = normalizeIndianMobile(signerPhone);

  if (!cleanEmail && !cleanPhone) {
    const err = new Error(
      "Customer must have either an email address or a valid 10-digit mobile number to send an eSign request."
    );
    err.statusCode = 400;
    throw err;
  }

  const placementPages =
    Array.isArray(pageCoordinates) && pageCoordinates.length > 0
      ? pageCoordinates
      : null;

  const signerObj = {
    name: String(signerName || "Customer").trim().slice(0, 100),
    userReferenceId: sanitizeIdentifier(userReferenceId, "SIGNER"),
    userType: "Signer",
    signatureType: "Electronic",
    electronicOptions: {
      canDraw: true,
      canType: true,
      canUpload: false,
      captureGPSLocation: true,
      capturePhoto: false,
    },
    ...(placementPages
      ? {
          signAppearance: 5, // PageCoordinates
          pageToBeSigned: 6, // SPECIFY
          pageNumber: placementPages.map((p) => String(p.pageNumber)).join("-"),
          pageCoordinates: placementPages,
        }
      : {
          signAppearance: 3, // Bottom_Left
          pageToBeSigned: 2, // LAST page
        }),
  };

  if (cleanEmail) signerObj.emailId = cleanEmail;
  if (cleanPhone) signerObj.mobileNo = cleanPhone;

  const body = {
    referenceId: sanitizeIdentifier(referenceId, "PIPIP_ESIGN"),
    documentInfo: {
      name: sanitizeDocFileName(documentName),
      content: pdfBase64,
    },
    sequentialSigning: false,
    userInfo: [signerObj],
    descriptionForInvitee:
      "Please review and sign your Pipip two-wheeler rental agreement before vehicle handover.",
    skipVerificationCode: false,
    senderName: "Pipip Rentals",
    uiMode: false,
  };

  const effectiveResponseUrl = (responseUrl || cfg.esignWebhookUrl || "").trim();
  if (effectiveResponseUrl.startsWith("https://")) {
    body.responseUrl = effectiveResponseUrl;
  }

  const effectiveReturnUrl = (returnUrl || cfg.returnUrl || "").trim();
  if (effectiveReturnUrl.startsWith("https://")) {
    body.returnUrl = effectiveReturnUrl;
  }

  try {
    const response = await axios.post(
      `${cfg.baseUrl}/api/v1/eSign/request`,
      body,
      {
        headers: buildHeaders(cfg),
        timeout: 20000,
      }
    );

    const raw = response.data || {};
    const data = raw.data && typeof raw.data === "object" ? raw.data : raw;
    const firstSigner = Array.isArray(data.userInfo) ? data.userInfo[0] : null;

    if (!data.documentId) {
      throw new Error(
        (Array.isArray(raw.messages) ? raw.messages.join(", ") : null) ||
          raw.message ||
          "SignCare eSign request did not return a documentId."
      );
    }

    return {
      documentId: data.documentId,
      documentReferenceId: data.documentReferenceId || body.referenceId,
      esignLink: firstSigner?.esignLink || firstSigner?.eSignLink || null,
      signerId: firstSigner?.userId || null,
      userRefId: firstSigner?.userRefId || signerObj.userReferenceId,
      responseTimeStamp: data.responseTimeStamp || null,
    };
  } catch (error) {
    throw parseAxiosError(error, "SignCare eSign request");
  }
}

function normalizeEsignStatus(documentStatus, signerStatus) {
  const docSt = String(documentStatus || "").trim().toLowerCase();
  const sigSt = String(signerStatus || "").trim().toLowerCase();

  if (
    docSt === "completed" ||
    docSt === "signed" ||
    docSt === "complete" ||
    docSt === "success" ||
    (sigSt === "signed" && (!docSt || docSt === "inprogress" || docSt === "in_progress")) ||
    (sigSt === "completed" && (!docSt || docSt === "inprogress" || docSt === "in_progress"))
  ) {
    return "completed";
  }
  if (docSt === "rejected" || docSt === "declined" || sigSt === "rejected" || sigSt === "declined") {
    return "rejected";
  }
  if (docSt === "expired" || sigSt === "expired") {
    return "expired";
  }
  if (docSt === "failed" || sigSt === "failed") {
    return "failed";
  }
  return "pending";
}

/**
 * 4. Check SignCare eSign status (also returns Base64 signed PDF `content` when Completed)
 * POST /api/v1/eSign/status
 */
async function getEsignStatus({ documentId, documentReferenceId }) {
  const cfg = assertConfigured();

  if (!documentId || !documentReferenceId) {
    const err = new Error("documentId and documentReferenceId are required to check eSign status");
    err.statusCode = 400;
    throw err;
  }

  try {
    const response = await requestWithTransientRetry(() =>
      axios.post(
        `${cfg.baseUrl}/api/v1/eSign/status`,
        { documentId, documentReferenceId },
        {
          headers: buildHeaders(cfg),
          timeout: 20000,
        }
      )
    );

    const raw = response.data || {};
    const payload = raw.data && typeof raw.data === "object" ? raw.data : raw;
    const signer = Array.isArray(payload.signerInfo) ? payload.signerInfo[0] : null;
    const normalizedStatus = normalizeEsignStatus(
      payload.documentStatus,
      signer?.signerStatus
    );

    return {
      documentId: payload.documentId || documentId,
      documentReferenceId: payload.documentReferenceId || documentReferenceId,
      documentStatus: payload.documentStatus || "Pending",
      normalizedStatus,
      signerStatus: signer?.signerStatus || null,
      signerId: signer?.signerId || null,
      signerName: signer?.signerName || null,
      rejectReason: signer?.rejectReason || null,
      invitationExpireTimeStamp: signer?.invitationExpireTimeStamp || null,
      signedPdfBase64: payload.content || null,
    };
  } catch (error) {
    throw parseAxiosError(error, "SignCare eSign status");
  }
}

/**
 * 5. Resend SignCare eSign invitation (rate limited by SignCare: 1 request per 5 min)
 * POST /api/v1/eSign/resendInvitation
 */
async function resendEsignInvitation({ documentId }) {
  const cfg = assertConfigured();

  if (!documentId) {
    const err = new Error("documentId is required to resend invitation");
    err.statusCode = 400;
    throw err;
  }

  try {
    const response = await axios.post(
      `${cfg.baseUrl}/api/v1/eSign/resendInvitation`,
      { documentId },
      {
        headers: buildHeaders(cfg),
        timeout: 15000,
      }
    );

    return response.data || { success: true };
  } catch (error) {
    throw parseAxiosError(error, "SignCare eSign resendInvitation");
  }
}

module.exports = {
  getSignCareConfig,
  initDigilocker,
  getDigilockerDetails,
  parseDigilockerResponse,
  createEsignRequest,
  getEsignStatus,
  resendEsignInvitation,
  normalizeEsignStatus,
  maskAadhaar,
};

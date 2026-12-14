const axios = require("axios");
const cloudinary = require("../config/cloudinary");

/**
 * Uploads a Base64-encoded PDF buffer to Cloudinary under the specified folder.
 * Uses resource_type "raw" with explicit .pdf suffix so browsers/admins can view and download directly.
 */
function uploadPdfBufferToCloudinary(pdfBase64, { folder, publicId }) {
  return new Promise((resolve, reject) => {
    if (!pdfBase64) {
      return reject(new Error("PDF content is empty"));
    }

    const cleanBase64 = String(pdfBase64).replace(/^data:application\/pdf;base64,/i, "");
    const buffer = Buffer.from(cleanBase64, "base64");

    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: "raw",
        public_id: `${publicId}.pdf`,
        overwrite: true,
      },
      (error, result) => {
        if (error) return reject(error);
        resolve(result?.secure_url || result?.url);
      }
    );

    uploadStream.end(buffer);
  });
}

/**
 * Uploads a Base64-encoded signed PDF buffer to Cloudinary under pipip/signed-agreements.
 */
function uploadSignedPdfToCloudinary(pdfBase64, { bookingId, documentId }) {
  const safeBooking = String(bookingId || "booking").replace(/[^a-zA-Z0-9_-]/g, "");
  const safeDoc = String(documentId || Date.now()).replace(/[^a-zA-Z0-9_-]/g, "");
  return uploadPdfBufferToCloudinary(pdfBase64, {
    folder: "pipip/signed-agreements",
    publicId: `agreement_${safeBooking}_${safeDoc}`,
  });
}

/**
 * Uploads a Base64-encoded DigiLocker Aadhaar PDF buffer to Cloudinary under pipip/aadhaar-kyc.
 */
function uploadAadhaarPdfToCloudinary(pdfBase64, { transactionId }) {
  const safeTxn = String(transactionId || Date.now()).replace(/[^a-zA-Z0-9_-]/g, "");
  return uploadPdfBufferToCloudinary(pdfBase64, {
    folder: "pipip/aadhaar-kyc",
    publicId: `aadhaar_doc_${safeTxn}`,
  });
}

/**
 * Uploads a Base64-encoded DigiLocker Driving Licence PDF buffer to Cloudinary under pipip/aadhaar-kyc.
 */
function uploadDlPdfToCloudinary(pdfBase64, { transactionId }) {
  const safeTxn = String(transactionId || Date.now()).replace(/[^a-zA-Z0-9_-]/g, "");
  return uploadPdfBufferToCloudinary(pdfBase64, {
    folder: "pipip/aadhaar-kyc",
    publicId: `dl_doc_${safeTxn}`,
  });
}

/**
 * Uploads a Base64-encoded image buffer (e.g. DigiLocker Aadhaar photo) to Cloudinary.
 */
function uploadBase64ImageToCloudinary(imageBase64, { folder = "pipip/aadhaar-kyc", publicId }) {
  return new Promise((resolve, reject) => {
    if (!imageBase64) {
      return reject(new Error("Image content is empty"));
    }

    const cleanBase64 = String(imageBase64).replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/i, "");
    const buffer = Buffer.from(cleanBase64, "base64");

    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: "image",
        public_id: publicId,
        format: "jpg",
        overwrite: true,
      },
      (error, result) => {
        if (error) return reject(error);
        resolve(result?.secure_url || result?.url);
      }
    );

    uploadStream.end(buffer);
  });
}

/**
 * Extracts Cloudinary resource_type, cloud_name, and public_id from a delivery URL
 * and downloads the raw PDF bytes via Cloudinary's signed private_download_url
 * (works even when unauthenticated CDN PDF delivery is disabled in Cloudinary security settings).
 */
async function fetchPdfBufferFromCloudinaryUrl(url) {
  if (!url || typeof url !== "string") {
    throw new Error("PDF URL is missing");
  }

  const parsedMatch = url.match(
    /https?:\/\/res\.cloudinary\.com\/([^/]+)\/(raw|image)\/upload\/(?:v\d+\/)?(.+)$/i
  );

  if (parsedMatch) {
    const [, urlCloudName, resourceType, rawPublicId] = parsedMatch;
    const configuredCloudName = process.env.CLOUDINARY_CLOUD_NAME;
    const cleanPublicId = decodeURIComponent(rawPublicId.split("?")[0]);

    if (urlCloudName && configuredCloudName && urlCloudName === configuredCloudName) {
      const signedDownloadUrl = cloudinary.utils.private_download_url(
        cleanPublicId,
        resourceType === "raw" ? undefined : "pdf",
        { resource_type: resourceType, type: "upload" }
      );
      const response = await axios.get(signedDownloadUrl, {
        responseType: "arraybuffer",
        timeout: 15000,
      });
      return Buffer.from(response.data);
    }
  }

  const fallbackResponse = await axios.get(url, {
    responseType: "arraybuffer",
    timeout: 15000,
  });
  return Buffer.from(fallbackResponse.data);
}

module.exports = {
  uploadSignedPdfToCloudinary,
  uploadAadhaarPdfToCloudinary,
  uploadDlPdfToCloudinary,
  uploadBase64ImageToCloudinary,
  fetchPdfBufferFromCloudinaryUrl,
};

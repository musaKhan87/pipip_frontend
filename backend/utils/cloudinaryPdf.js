const axios = require("axios");
const cloudinary = require("../config/cloudinary");

/**
 * Strips any Cloudinary delivery signature segment (/s--...--/) so DB records
 * never persist pre-signed CDN links for authenticated KYC/eSign assets.
 */
function stripCloudinarySignature(url) {
  if (!url || typeof url !== "string") return url;
  return url.replace(
    /(res\.cloudinary\.com\/[^/]+\/(?:raw|image)\/authenticated)\/s--[^/]+--\//i,
    "$1/"
  );
}

/**
 * Uploads a Base64-encoded PDF buffer to Cloudinary under the specified folder
 * with type: "authenticated" so direct CDN requests require an authenticated proxy.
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
        type: "authenticated",
        public_id: `${publicId}.pdf`,
        overwrite: true,
      },
      (error, result) => {
        if (error) return reject(error);
        resolve(stripCloudinarySignature(result?.secure_url || result?.url));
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
 * Uploads a Base64-encoded image buffer (e.g. DigiLocker Aadhaar/DL photo) to Cloudinary.
 * Defaults to type: "authenticated" so direct CDN URLs return 401 without a signature.
 */
function uploadBase64ImageToCloudinary(
  imageBase64,
  { folder = "pipip/aadhaar-kyc", publicId, deliveryType = "authenticated" }
) {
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
        type: deliveryType,
        public_id: publicId,
        format: "jpg",
        overwrite: true,
      },
      (error, result) => {
        if (error) return reject(error);
        resolve(stripCloudinarySignature(result?.secure_url || result?.url));
      }
    );

    uploadStream.end(buffer);
  });
}

/**
 * Extracts Cloudinary resource_type, delivery type (upload | authenticated), cloud_name,
 * and public_id from a delivery URL and downloads the asset bytes via Cloudinary's signed
 * private_download_url. Handles both legacy public ("upload") and new ("authenticated") assets.
 */
async function fetchAssetBufferFromCloudinaryUrl(url) {
  if (!url || typeof url !== "string") {
    throw new Error("Asset URL is missing");
  }

  const parsedMatch = url.match(
    /https?:\/\/res\.cloudinary\.com\/([^/]+)\/(raw|image)\/(upload|authenticated)\/(?:s--[^/]+--\/)?(?:v\d+\/)?(.+)$/i
  );

  if (parsedMatch) {
    const [, urlCloudName, resourceType, deliveryTypeRaw, rawPublicId] = parsedMatch;
    const deliveryType = deliveryTypeRaw.toLowerCase();
    const configuredCloudName = process.env.CLOUDINARY_CLOUD_NAME;
    const cleanPath = decodeURIComponent(rawPublicId.split("?")[0]);

    if (urlCloudName && configuredCloudName && urlCloudName === configuredCloudName) {
      if (resourceType.toLowerCase() === "raw") {
        const signedDownloadUrl = cloudinary.utils.private_download_url(
          cleanPath,
          undefined,
          { resource_type: "raw", type: deliveryType }
        );
        const response = await axios.get(signedDownloadUrl, {
          responseType: "arraybuffer",
          timeout: 15000,
        });
        return {
          buffer: Buffer.from(response.data),
          contentType: "application/pdf",
        };
      }

      const extMatch = cleanPath.match(/\.([a-zA-Z0-9]+)$/);
      const format = extMatch ? extMatch[1].toLowerCase() : "jpg";
      const publicIdWithoutExt = extMatch
        ? cleanPath.slice(0, -(extMatch[0].length))
        : cleanPath;
      const signedDownloadUrl = cloudinary.utils.private_download_url(
        publicIdWithoutExt,
        format,
        { resource_type: "image", type: deliveryType }
      );
      const response = await axios.get(signedDownloadUrl, {
        responseType: "arraybuffer",
        timeout: 15000,
      });
      return {
        buffer: Buffer.from(response.data),
        contentType: response.headers?.["content-type"] || `image/${format === "jpg" ? "jpeg" : format}`,
      };
    }
  }

  const fallbackResponse = await axios.get(url, {
    responseType: "arraybuffer",
    timeout: 15000,
  });
  return {
    buffer: Buffer.from(fallbackResponse.data),
    contentType: fallbackResponse.headers?.["content-type"] || "application/octet-stream",
  };
}

async function fetchPdfBufferFromCloudinaryUrl(url) {
  const { buffer } = await fetchAssetBufferFromCloudinaryUrl(url);
  return buffer;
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

function extensionForMime(contentType) {
  if (contentType === "application/pdf") return "pdf";
  if (contentType === "image/png") return "png";
  if (contentType === "image/webp") return "webp";
  return "jpg";
}

async function streamCloudinaryAsset({ assetUrl, docPrefix = "document", res, label = "Document" }) {
  if (!assetUrl) {
    return res.status(404).json({ message: `${label} not found` });
  }
  const { buffer } = await fetchAssetBufferFromCloudinaryUrl(assetUrl);
  const contentType = detectAssetContentType(assetUrl, buffer);
  const ext = extensionForMime(contentType);
  const safePrefix = String(docPrefix || "document").replace(/[^a-zA-Z0-9_-]/g, "");
  res.setHeader("Content-Type", contentType);
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("Content-Disposition", `inline; filename="${safePrefix}.${ext}"`);
  return res.send(buffer);
}

module.exports = {
  stripCloudinarySignature,
  uploadSignedPdfToCloudinary,
  uploadAadhaarPdfToCloudinary,
  uploadDlPdfToCloudinary,
  uploadBase64ImageToCloudinary,
  fetchAssetBufferFromCloudinaryUrl,
  fetchPdfBufferFromCloudinaryUrl,
  detectAssetContentType,
  streamCloudinaryAsset,
};

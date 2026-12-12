const cloudinary = require("../config/cloudinary");

/**
 * Uploads a Base64-encoded signed PDF buffer to Cloudinary under pipip/signed-agreements.
 * Uses resource_type "raw" with explicit .pdf suffix so browsers/admins can view and download directly.
 */
function uploadSignedPdfToCloudinary(pdfBase64, { bookingId, documentId }) {
  return new Promise((resolve, reject) => {
    if (!pdfBase64) {
      return reject(new Error("Signed PDF content is empty"));
    }

    const cleanBase64 = String(pdfBase64).replace(/^data:application\/pdf;base64,/i, "");
    const buffer = Buffer.from(cleanBase64, "base64");
    const safeBooking = String(bookingId || "booking").replace(/[^a-zA-Z0-9_-]/g, "");
    const safeDoc = String(documentId || Date.now()).replace(/[^a-zA-Z0-9_-]/g, "");

    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder: "pipip/signed-agreements",
        resource_type: "raw",
        public_id: `agreement_${safeBooking}_${safeDoc}.pdf`,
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

module.exports = { uploadSignedPdfToCloudinary };

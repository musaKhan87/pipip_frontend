const multer = require("multer");
const { CloudinaryStorage } = require("multer-storage-cloudinary");
const cloudinary = require("../config/cloudinary");

// Public catalog storage (bikes, expenses, service bills)
const storage = new CloudinaryStorage({
  cloudinary,
  params: {
    folder: "pipip/bikes",
    allowedFormats: ["jpg", "jpeg", "png", "webp"],
  },
});

// Authenticated storage for sensitive customer KYC documents (direct CDN URLs return 401)
const authenticatedKycStorage = new CloudinaryStorage({
  cloudinary,
  params: {
    folder: "pipip/kyc",
    type: "authenticated",
    allowedFormats: ["jpg", "jpeg", "png", "webp"],
  },
});

const upload = multer({ storage });
upload.uploadAuthenticatedKyc = multer({ storage: authenticatedKycStorage });

module.exports = upload;

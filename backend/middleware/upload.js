const multer = require("multer");
const { CloudinaryStorage } = require("multer-storage-cloudinary");
const cloudinary = require("../config/cloudinary");

// Public catalog storage (bike images only — directly viewable by public catalog links)
const storage = new CloudinaryStorage({
  cloudinary,
  params: {
    folder: "pipip/bikes",
    allowedFormats: ["jpg", "jpeg", "png", "webp"],
  },
});

// Helper creating private authenticated Cloudinary storage (direct CDN URLs return 401)
function createAuthenticatedUpload(folder) {
  const privateStorage = new CloudinaryStorage({
    cloudinary,
    params: {
      folder,
      type: "authenticated",
      resource_type: "auto",
      allowed_formats: ["jpg", "jpeg", "png", "webp", "pdf"],
    },
  });
  return multer({ storage: privateStorage });
}

const upload = multer({ storage });
upload.uploadAuthenticatedKyc = createAuthenticatedUpload("pipip/kyc");
upload.uploadAuthenticatedBooking = createAuthenticatedUpload("pipip/bookings");
upload.uploadAuthenticatedExpense = createAuthenticatedUpload("pipip/expenses");
upload.uploadAuthenticatedService = createAuthenticatedUpload("pipip/service-bills");

module.exports = upload;

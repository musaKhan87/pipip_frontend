const express = require("express");
const {
  initiateAadhaarKyc,
  checkAadhaarSessionStatus,
  checkAadhaarByRequestId,
  getAadhaarStatusByBooking,
  getAadhaarStatusByCustomer,
  handleAadhaarWebhook,
  streamAadhaarPdfByTransaction,
  streamAadhaarPdfByCustomer,
  streamDlPdfByTransaction,
  streamDlPdfByCustomer,
  streamAadhaarPhotoByTransaction,
  streamAadhaarPhotoByCustomer,
  initiatePublicAadhaarKyc,
  checkPublicAadhaarSession,
  checkPublicAadhaarByRequestId,
  streamPublicAadhaarPhoto,
} = require("../controllers/aadhaar.controller");
const { protect, authorizeRoles } = require("../middleware/auth");
const { customerCreationLimiter } = require("../middleware/rateLimiter");

const router = express.Router();

// SignCare DigiLocker Webhook (server-to-server callback; re-verified against SignCare API)
router.get("/webhook", (req, res) => {
  res.status(200).json({ status: "active", service: "signcare-digilocker-webhook" });
});
router.post("/webhook", handleAadhaarWebhook);

// Public Online Checkout DigiLocker Aadhaar KYC Routes (Rate-limited & token-scoped by request_id)
router.post("/public/initiate", customerCreationLimiter, initiatePublicAadhaarKyc);
router.get("/public/session/:transactionId", checkPublicAadhaarSession);
router.get("/public/request/:requestId", checkPublicAadhaarByRequestId);
router.get("/public/photo/:transactionId", streamPublicAadhaarPhoto);

// Admin / Manager / Staff Protected Routes
router.post(
  "/initiate",
  protect,
  authorizeRoles("super_admin", "admin", "manager", "staff"),
  initiateAadhaarKyc
);

router.get(
  "/session/:transactionId",
  protect,
  authorizeRoles("super_admin", "admin", "manager", "staff"),
  checkAadhaarSessionStatus
);

router.get(
  "/request/:requestId",
  protect,
  authorizeRoles("super_admin", "admin", "manager", "staff"),
  checkAadhaarByRequestId
);

router.get(
  "/customer/:customerId",
  protect,
  authorizeRoles("super_admin", "admin", "manager", "staff"),
  getAadhaarStatusByCustomer
);

router.get(
  "/status/:bookingId",
  protect,
  authorizeRoles("super_admin", "admin", "manager", "staff"),
  getAadhaarStatusByBooking
);

router.get(
  "/pdf/transaction/:transactionId",
  protect,
  authorizeRoles("super_admin", "admin", "manager", "staff"),
  streamAadhaarPdfByTransaction
);

router.get(
  "/pdf/customer/:customerId",
  protect,
  authorizeRoles("super_admin", "admin", "manager", "staff"),
  streamAadhaarPdfByCustomer
);

router.get(
  "/dl-pdf/transaction/:transactionId",
  protect,
  authorizeRoles("super_admin", "admin", "manager", "staff"),
  streamDlPdfByTransaction
);

router.get(
  "/dl-pdf/customer/:customerId",
  protect,
  authorizeRoles("super_admin", "admin", "manager", "staff"),
  streamDlPdfByCustomer
);

router.get(
  "/photo/transaction/:transactionId",
  protect,
  authorizeRoles("super_admin", "admin", "manager", "staff"),
  streamAadhaarPhotoByTransaction
);

router.get(
  "/photo/customer/:customerId",
  protect,
  authorizeRoles("super_admin", "admin", "manager", "staff"),
  streamAadhaarPhotoByCustomer
);

module.exports = router;

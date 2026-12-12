const express = require("express");
const {
  initiateEsign,
  getEsignStatus,
  resendEsignInvitation,
  handleEsignWebhook,
  streamSignedAgreementPdf,
} = require("../controllers/esign.controller");
const { protect, authorizeRoles } = require("../middleware/auth");

const router = express.Router();

// SignCare eSign Webhook (server-to-server callback; re-verified against SignCare API)
router.get("/webhook", (req, res) => {
  res.status(200).json({ status: "active", service: "signcare-esign-webhook" });
});
router.post("/webhook", handleEsignWebhook);

// Admin / Manager / Staff Protected Routes
router.post(
  "/initiate",
  protect,
  authorizeRoles("super_admin", "admin", "manager", "staff"),
  initiateEsign
);

router.get(
  "/status/:bookingId",
  protect,
  authorizeRoles("super_admin", "admin", "manager", "staff"),
  getEsignStatus
);

router.post(
  "/resend/:bookingId",
  protect,
  authorizeRoles("super_admin", "admin", "manager", "staff"),
  resendEsignInvitation
);

router.get(
  "/document/:bookingId",
  protect,
  authorizeRoles("super_admin", "admin", "manager", "staff"),
  streamSignedAgreementPdf
);

module.exports = router;

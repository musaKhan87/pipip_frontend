const express = require("express");
const {
  createBooking,
  getAllBookings,
  getBookingChain,
  getBookingById,
  updateBooking,
  updateBookingStatus,
  deleteBooking,
  adminCreateBooking,
  extendBooking,
  assignBikeToBooking,
  recordBookingPayment,
  streamBookingScreenshot,
} = require("../controllers/Bookingcontroller");
const { protect, adminOnly, authorizeRoles } = require("../middleware/auth");
const upload = require("../middleware/upload");
const verifyTurnstile = require("../middleware/verifyTurnstile");
const { bookingCreationLimiter } = require("../middleware/rateLimiter");
const router = express.Router();

// CREATE booking (Public Online Checkout - Protected with Rate Limiting & Turnstile Anti-Bot)
router.post("/", bookingCreationLimiter, verifyTurnstile, createBooking);

// Protected Routes (Admin / Staff / Manager)
const bookingUpload = upload.uploadAuthenticatedBooking || upload;
router.post("/admin", protect, bookingUpload.any(), adminCreateBooking);
router.get("/", protect, getAllBookings);
router.get("/:id/chain", protect, getBookingChain);
router.get("/:id/screenshot", protect, streamBookingScreenshot);
router.get("/:id", protect, getBookingById);
router.put(
  "/:id",
  protect,
  bookingUpload.fields([
    { name: "deposit_return_screenshot", maxCount: 1 },
    { name: "payment_screenshot", maxCount: 1 },
  ]),
  updateBooking
);
router.patch("/:id/status", protect, updateBookingStatus);
router.put("/:id/assign-bike", protect, assignBikeToBooking);
router.post("/:id/payment", protect, recordBookingPayment);

// Protected: Extend Booking (Requires Authentication & Authorized Role)
router.patch(
  "/:id/extend",
  protect,
  authorizeRoles("super_admin", "admin", "manager", "staff"),
  extendBooking
);

// Admin Only
router.delete("/:id", protect, adminOnly, deleteBooking);

module.exports = router;
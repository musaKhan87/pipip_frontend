const express = require("express");
const router = express.Router();
const notificationController = require("../controllers/notificationController");
const { protect, authorizeRoles } = require("../middleware/auth");

// Endpoint target: POST /api/notifications/subscribe
router.post("/subscribe", notificationController.subscribeDevice);

// GET /api/notifications/online-orders (sync missed online booking alerts)
router.get(
  "/online-orders",
  protect,
  authorizeRoles("super_admin", "admin", "manager", "staff"),
  notificationController.getRecentOnlineOrders
);

module.exports = router;
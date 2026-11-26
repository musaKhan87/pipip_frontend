const express = require("express");
const router = express.Router();
const {
  createCarRentalRequest,
  getCarRentalRequests,
  updateCarRentalStatus,
} = require("../controllers/carRentalController");
const { protect, authorizeRoles } = require("../middleware/auth");

// Public customer submission
router.post("/", createCarRentalRequest);

// Admin routes
router.get(
  "/",
  protect,
  authorizeRoles("super_admin", "admin", "manager"),
  getCarRentalRequests
);

router.patch(
  "/:id/status",
  protect,
  authorizeRoles("super_admin", "admin", "manager"),
  updateCarRentalStatus
);

module.exports = router;

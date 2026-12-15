const express = require("express");
const {
  createExpense,
  getExpenses,
  getExpenseById,
  updateExpense,
  markExpensePaid,
  streamExpenseProof,
} = require("../controllers/Expensecontroller");
const { protect } = require("../middleware/auth");
const upload = require("../middleware/upload");
const expenseUpload = upload.uploadAuthenticatedExpense || upload;

const router = express.Router();

// Apply protect middleware to all routes below
router.use(protect);

// POST create expense (with optional attachments)
router.post(
  "/",
  expenseUpload.fields([
    { name: "invoice_proof", maxCount: 5 },
    { name: "payment_proof", maxCount: 1 },
  ]),
  createExpense
);

// PUT update expense (with optional attachments)
router.put(
  "/:id",
  expenseUpload.fields([
    { name: "invoice_proof", maxCount: 5 },
    { name: "payment_proof", maxCount: 1 },
  ]),
  updateExpense
);

// PATCH verify and mark expense as paid (admin only)
router.patch("/:id/pay", markExpensePaid);

// GET all expenses (filtered by user role and search query)
router.get("/", getExpenses);

// GET single expense proof image/PDF safely
router.get("/:id/proof", streamExpenseProof);

// GET single expense by id
router.get("/:id", getExpenseById);

module.exports = router;
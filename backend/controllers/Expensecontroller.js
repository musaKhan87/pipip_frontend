const mongoose = require("mongoose");
const Expense = require("../models/Expense");
const User = require("../models/User");
const { getUserAreaIds, getAreaScope } = require("../middleware/auth");
const { logAudit, getClientIp } = require("../utils/auditLogger");
const { stripCloudinarySignature, streamCloudinaryAsset } = require("../utils/cloudinaryPdf");

// CREATE a new expense
exports.createExpense = async (req, res) => {
  try {
    const {
      expense_date,
      expense_name,
      expense_category,
      expense_done_by,
      vendor_receiver_name,
      expense_amount,
      approver_name,
      remarks,
      area_id,
    } = req.body;

    // Handle uploaded files
    let invoiceProofs = [];
    if (req.files?.invoice_proof) {
      invoiceProofs = req.files.invoice_proof.map((file) => stripCloudinarySignature(file.path));
    }

    const paymentProof = stripCloudinarySignature(req.files?.payment_proof?.[0]?.path) || null;

    if (invoiceProofs.length === 0 || !paymentProof) {
      return res.status(400).json({
        message: "Both Invoice/Receipt image and Payment Proof image are mandatory.",
      });
    }

    const scope = getAreaScope(req);
    const rawBodyArea = req.body.area_id;
    const validBodyArea =
      rawBodyArea &&
      rawBodyArea !== "all" &&
      mongoose.Types.ObjectId.isValid(rawBodyArea)
        ? rawBodyArea
        : null;

    let assignedAreaId = null;
    if (req.user.role === "manager" || req.user.role === "staff") {
      assignedAreaId =
        validBodyArea && scope?.some((id) => String(id) === String(validBodyArea))
          ? validBodyArea
          : (scope && scope[0]) || null;
    } else {
      if (rawBodyArea !== undefined) {
        assignedAreaId = validBodyArea;
      } else {
        assignedAreaId = scope && scope.length === 1 ? scope[0] : null;
      }
    }

    const expense = await Expense.create({
      expense_date,
      expense_name,
      expense_category,
      expense_done_by,
      vendor_receiver_name,
      expense_amount: Number(expense_amount),
      approver_name,
      remarks,
      invoice_proofs: invoiceProofs,
      payment_proof: paymentProof,
      created_by: req.user._id,
      area_id: assignedAreaId,
      payment_status: "unpaid",
    });

    res.status(201).json(expense);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.streamExpenseProof = async (req, res) => {
  try {
    const expense = await Expense.findById(req.params.id).lean();
    if (!expense) {
      return res.status(404).json({ message: "Expense not found" });
    }

    if (req.user?.role === "staff" || req.user?.role === "manager") {
      const userAreaIds = getUserAreaIds(req.user) || [];
      if (expense.area_id && !userAreaIds.includes(String(expense.area_id))) {
        return res.status(403).json({ message: "Access denied for this expense" });
      }
    }

    const field = req.query.field === "payment" ? "payment" : "invoice";
    let assetUrl = null;
    if (field === "payment") {
      assetUrl = expense.payment_proof || null;
    } else {
      const idx = parseInt(req.query.index, 10) || 0;
      assetUrl = expense.invoice_proofs?.[idx] || null;
    }

    if (!assetUrl) {
      return res.status(404).json({ message: "Expense proof not found" });
    }

    await logAudit({
      action: "PRIVATE_DOCUMENT_VIEWED",
      severity: "info",
      performed_by: req.user?._id || req.user?.id || null,
      user_email: req.user?.email || null,
      ip_address: getClientIp(req),
      user_agent: req.headers?.["user-agent"] || "",
      target_id: String(expense._id),
      target_name: expense.expense_name || null,
      details: { doc_type: field === "payment" ? "expense_payment_proof" : "expense_invoice_proof" },
    });

    return await streamCloudinaryAsset({
      assetUrl,
      docPrefix: `expense_${String(expense._id).slice(-8)}_${field}`,
      res,
      label: "Expense proof",
    });
  } catch (error) {
    console.error("[Stream Expense Proof Error]:", error.message);
    return res.status(error.statusCode || 500).json({
      message: error.message || "Failed to load expense proof",
    });
  }
};

// GET all expenses (with search/filters & strict area-based visibility)
exports.getExpenses = async (req, res) => {
  try {
    const { search } = req.query;
    let query = {};

    const scope = getAreaScope(req);
    if (scope && scope.length > 0) {
      query.area_id = { $in: scope };
    }

    if (search) {
      const searchConditions = [
        { expense_name: { $regex: search, $options: "i" } },
        { expense_category: { $regex: search, $options: "i" } },
        { expense_done_by: { $regex: search, $options: "i" } },
        { vendor_receiver_name: { $regex: search, $options: "i" } },
        { approver_name: { $regex: search, $options: "i" } },
      ];

      // 1. Try parsing full standard date (YYYY-MM-DD)
      const parsedDate = Date.parse(search);
      if (!isNaN(parsedDate) && search.includes("-")) {
        const searchDate = new Date(parsedDate);
        const startOfDay = new Date(searchDate.getFullYear(), searchDate.getMonth(), searchDate.getDate(), 0, 0, 0, 0);
        const endOfDay = new Date(searchDate.getFullYear(), searchDate.getMonth(), searchDate.getDate(), 23, 59, 59, 999);
        
        searchConditions.push({
          expense_date: { $gte: startOfDay, $lte: endOfDay }
        });
      }

      // 2. Handle searching a simple number (like "12") to match day, month, or year
      const num = parseInt(search, 10);
      if (!isNaN(num)) {
        searchConditions.push(
          { $expr: { $eq: [{ $dayOfMonth: "$expense_date" }, num] } },
          { $expr: { $eq: [{ $month: "$expense_date" }, num] } },
          { $expr: { $eq: [{ $year: "$expense_date" }, num] } }
        );
      }

      // 3. Handle month name matches (like "July", "Jul", "dec")
      const monthNames = [
        "january", "february", "march", "april", "may", "june",
        "july", "august", "september", "october", "november", "december"
      ];
      const monthIndex = monthNames.findIndex((m) => m.startsWith(search.toLowerCase()));
      if (monthIndex !== -1) {
        searchConditions.push({
          $expr: { $eq: [{ $month: "$expense_date" }, monthIndex + 1] }
        });
      }

      if (query.area_id) {
        query = {
          $and: [
            { area_id: query.area_id },
            { $or: searchConditions }
          ]
        };
      } else {
        query.$or = searchConditions;
      }
    }

    const expenses = await Expense.find(query)
      .populate("created_by", "fullName email")
      .populate("area_id", "name code city")
      .populate("paid_by", "fullName email")
      .sort({ expense_date: -1 }).lean();

    const normalized = expenses.map((exp) => ({
      ...exp,
      payment_status: exp.payment_status || "paid",
    }));

    res.json(normalized);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.streamExpenseProof = async (req, res) => {
  try {
    const expense = await Expense.findById(req.params.id).lean();
    if (!expense) {
      return res.status(404).json({ message: "Expense not found" });
    }

    if (req.user?.role === "staff" || req.user?.role === "manager") {
      const userAreaIds = getUserAreaIds(req.user) || [];
      if (expense.area_id && !userAreaIds.includes(String(expense.area_id))) {
        return res.status(403).json({ message: "Access denied for this expense" });
      }
    }

    const field = req.query.field === "payment" ? "payment" : "invoice";
    let assetUrl = null;
    if (field === "payment") {
      assetUrl = expense.payment_proof || null;
    } else {
      const idx = parseInt(req.query.index, 10) || 0;
      assetUrl = expense.invoice_proofs?.[idx] || null;
    }

    if (!assetUrl) {
      return res.status(404).json({ message: "Expense proof not found" });
    }

    await logAudit({
      action: "PRIVATE_DOCUMENT_VIEWED",
      severity: "info",
      performed_by: req.user?._id || req.user?.id || null,
      user_email: req.user?.email || null,
      ip_address: getClientIp(req),
      user_agent: req.headers?.["user-agent"] || "",
      target_id: String(expense._id),
      target_name: expense.expense_name || null,
      details: { doc_type: field === "payment" ? "expense_payment_proof" : "expense_invoice_proof" },
    });

    return await streamCloudinaryAsset({
      assetUrl,
      docPrefix: `expense_${String(expense._id).slice(-8)}_${field}`,
      res,
      label: "Expense proof",
    });
  } catch (error) {
    console.error("[Stream Expense Proof Error]:", error.message);
    return res.status(error.statusCode || 500).json({
      message: error.message || "Failed to load expense proof",
    });
  }
};

// GET single expense detail
exports.getExpenseById = async (req, res) => {
  try {
    const expense = await Expense.findById(req.params.id)
      .populate("created_by", "fullName email")
      .populate("area_id", "name code city")
      .populate("paid_by", "fullName email");

    if (!expense) {
      return res.status(404).json({ message: "Expense not found" });
    }

    if (!expense.payment_status) {
      expense.payment_status = "paid";
    }

    if (req.user.role !== "super_admin" && req.user.role !== "admin") {
      const userAreaIds = getUserAreaIds(req.user);
      const isCreator = expense.created_by._id.toString() === req.user._id.toString();
      const isSameArea = userAreaIds.some((aId) => aId.toString() === expense.area_id?._id?.toString() || aId.toString() === expense.area_id?.toString());
      if (!isCreator && !isSameArea) {
        return res.status(403).json({ message: "Access denied to this expense record" });
      }
    }

    res.json(expense);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.streamExpenseProof = async (req, res) => {
  try {
    const expense = await Expense.findById(req.params.id).lean();
    if (!expense) {
      return res.status(404).json({ message: "Expense not found" });
    }

    if (req.user?.role === "staff" || req.user?.role === "manager") {
      const userAreaIds = getUserAreaIds(req.user) || [];
      if (expense.area_id && !userAreaIds.includes(String(expense.area_id))) {
        return res.status(403).json({ message: "Access denied for this expense" });
      }
    }

    const field = req.query.field === "payment" ? "payment" : "invoice";
    let assetUrl = null;
    if (field === "payment") {
      assetUrl = expense.payment_proof || null;
    } else {
      const idx = parseInt(req.query.index, 10) || 0;
      assetUrl = expense.invoice_proofs?.[idx] || null;
    }

    if (!assetUrl) {
      return res.status(404).json({ message: "Expense proof not found" });
    }

    await logAudit({
      action: "PRIVATE_DOCUMENT_VIEWED",
      severity: "info",
      performed_by: req.user?._id || req.user?.id || null,
      user_email: req.user?.email || null,
      ip_address: getClientIp(req),
      user_agent: req.headers?.["user-agent"] || "",
      target_id: String(expense._id),
      target_name: expense.expense_name || null,
      details: { doc_type: field === "payment" ? "expense_payment_proof" : "expense_invoice_proof" },
    });

    return await streamCloudinaryAsset({
      assetUrl,
      docPrefix: `expense_${String(expense._id).slice(-8)}_${field}`,
      res,
      label: "Expense proof",
    });
  } catch (error) {
    console.error("[Stream Expense Proof Error]:", error.message);
    return res.status(error.statusCode || 500).json({
      message: error.message || "Failed to load expense proof",
    });
  }
};

// UPDATE an existing expense
exports.updateExpense = async (req, res) => {
  try {
    const expense = await Expense.findById(req.params.id);
    if (!expense) {
      return res.status(404).json({ message: "Expense not found" });
    }

    if (!expense.payment_status) {
      expense.payment_status = "paid";
    }

    if (req.user.role !== "super_admin" && req.user.role !== "admin") {
      const userAreaIds = getUserAreaIds(req.user);
      const isCreator = expense.created_by.toString() === req.user._id.toString();
      const isSameArea = userAreaIds.some((aId) => aId.toString() === expense.area_id?.toString());
      if (!isCreator && !isSameArea) {
        return res.status(403).json({ message: "Access denied to edit this expense record" });
      }
    }

    const {
      expense_date,
      expense_name,
      expense_category,
      expense_done_by,
      vendor_receiver_name,
      expense_amount,
      approver_name,
      remarks,
      remaining_invoices, // existing invoice URLs that user kept
      area_id,
    } = req.body;

    const updateData = {
      expense_date,
      expense_name,
      expense_category,
      expense_done_by,
      vendor_receiver_name,
      expense_amount: Number(expense_amount),
      approver_name,
      remarks,
    };

    // Update area_id based on role permissions
    if (req.user.role === "super_admin" || req.user.role === "admin") {
      if (area_id !== undefined) {
        updateData.area_id =
          area_id &&
          area_id !== "all" &&
          area_id !== "null" &&
          area_id !== "undefined" &&
          mongoose.Types.ObjectId.isValid(area_id)
            ? area_id
            : null;
      }
    } else {
      const scope = getAreaScope(req);
      if (scope && scope.length > 0) {
        updateData.area_id = scope[0];
      }
    }

    // 1. Process invoice proofs
    let finalInvoices = [];
    if (remaining_invoices) {
      try {
        finalInvoices = JSON.parse(remaining_invoices);
      } catch (e) {
        // Fallback if not stringified JSON
        finalInvoices = Array.isArray(remaining_invoices) ? remaining_invoices : [remaining_invoices];
      }
    } else {
      finalInvoices = expense.invoice_proofs || [];
    }

    if (req.files?.invoice_proof) {
      const newInvoicePaths = req.files.invoice_proof.map((file) => stripCloudinarySignature(file.path));
      finalInvoices = [...finalInvoices, ...newInvoicePaths];
    }
    updateData.invoice_proofs = finalInvoices.slice(0, 5);

    // 2. Process payment proof
    if (req.files?.payment_proof) {
      updateData.payment_proof = stripCloudinarySignature(req.files.payment_proof[0].path);
    }

    const hasInvoice = updateData.invoice_proofs && updateData.invoice_proofs.length > 0;
    const hasPayment = Boolean(updateData.payment_proof || expense.payment_proof);
    if (!hasInvoice || !hasPayment) {
      return res.status(400).json({
        message: "Both Invoice/Receipt image and Payment Proof image are mandatory.",
      });
    }

    const updatedExpense = await Expense.findByIdAndUpdate(
      req.params.id,
      { $set: updateData },
      { new: true }
    )
      .populate("created_by", "fullName email")
      .populate("area_id", "name code city")
      .populate("paid_by", "fullName email");

    res.json(updatedExpense);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.streamExpenseProof = async (req, res) => {
  try {
    const expense = await Expense.findById(req.params.id).lean();
    if (!expense) {
      return res.status(404).json({ message: "Expense not found" });
    }

    if (req.user?.role === "staff" || req.user?.role === "manager") {
      const userAreaIds = getUserAreaIds(req.user) || [];
      if (expense.area_id && !userAreaIds.includes(String(expense.area_id))) {
        return res.status(403).json({ message: "Access denied for this expense" });
      }
    }

    const field = req.query.field === "payment" ? "payment" : "invoice";
    let assetUrl = null;
    if (field === "payment") {
      assetUrl = expense.payment_proof || null;
    } else {
      const idx = parseInt(req.query.index, 10) || 0;
      assetUrl = expense.invoice_proofs?.[idx] || null;
    }

    if (!assetUrl) {
      return res.status(404).json({ message: "Expense proof not found" });
    }

    await logAudit({
      action: "PRIVATE_DOCUMENT_VIEWED",
      severity: "info",
      performed_by: req.user?._id || req.user?.id || null,
      user_email: req.user?.email || null,
      ip_address: getClientIp(req),
      user_agent: req.headers?.["user-agent"] || "",
      target_id: String(expense._id),
      target_name: expense.expense_name || null,
      details: { doc_type: field === "payment" ? "expense_payment_proof" : "expense_invoice_proof" },
    });

    return await streamCloudinaryAsset({
      assetUrl,
      docPrefix: `expense_${String(expense._id).slice(-8)}_${field}`,
      res,
      label: "Expense proof",
    });
  } catch (error) {
    console.error("[Stream Expense Proof Error]:", error.message);
    return res.status(error.statusCode || 500).json({
      message: error.message || "Failed to load expense proof",
    });
  }
};

// VERIFY & MARK EXPENSE AS PAID (Admin / Super Admin only)
exports.markExpensePaid = async (req, res) => {
  try {
    if (req.user.role !== "super_admin" && req.user.role !== "admin") {
      return res.status(403).json({
        message: "Only admins can verify and mark expenses as paid",
      });
    }

    const expense = await Expense.findById(req.params.id);
    if (!expense) {
      return res.status(404).json({ message: "Expense not found" });
    }

    if (!expense.payment_status) {
      expense.payment_status = "paid";
    }

    const nextStatus = req.body?.payment_status === "unpaid" ? "unpaid" : "paid";
    const updatePayload =
      nextStatus === "paid"
        ? {
            payment_status: "paid",
            paid_at: new Date(),
            paid_by: req.user._id,
            paid_by_name: req.user.fullName || req.user.email || "Admin",
          }
        : {
            payment_status: "unpaid",
            paid_at: null,
            paid_by: null,
            paid_by_name: "",
          };

    const updated = await Expense.findByIdAndUpdate(
      req.params.id,
      { $set: updatePayload },
      { new: true }
    )
      .populate("created_by", "fullName email")
      .populate("area_id", "name code city")
      .populate("paid_by", "fullName email");

    res.json(updated);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.streamExpenseProof = async (req, res) => {
  try {
    const expense = await Expense.findById(req.params.id).lean();
    if (!expense) {
      return res.status(404).json({ message: "Expense not found" });
    }

    if (req.user?.role === "staff" || req.user?.role === "manager") {
      const userAreaIds = getUserAreaIds(req.user) || [];
      if (expense.area_id && !userAreaIds.includes(String(expense.area_id))) {
        return res.status(403).json({ message: "Access denied for this expense" });
      }
    }

    const field = req.query.field === "payment" ? "payment" : "invoice";
    let assetUrl = null;
    if (field === "payment") {
      assetUrl = expense.payment_proof || null;
    } else {
      const idx = parseInt(req.query.index, 10) || 0;
      assetUrl = expense.invoice_proofs?.[idx] || null;
    }

    if (!assetUrl) {
      return res.status(404).json({ message: "Expense proof not found" });
    }

    await logAudit({
      action: "PRIVATE_DOCUMENT_VIEWED",
      severity: "info",
      performed_by: req.user?._id || req.user?.id || null,
      user_email: req.user?.email || null,
      ip_address: getClientIp(req),
      user_agent: req.headers?.["user-agent"] || "",
      target_id: String(expense._id),
      target_name: expense.expense_name || null,
      details: { doc_type: field === "payment" ? "expense_payment_proof" : "expense_invoice_proof" },
    });

    return await streamCloudinaryAsset({
      assetUrl,
      docPrefix: `expense_${String(expense._id).slice(-8)}_${field}`,
      res,
      label: "Expense proof",
    });
  } catch (error) {
    console.error("[Stream Expense Proof Error]:", error.message);
    return res.status(error.statusCode || 500).json({
      message: error.message || "Failed to load expense proof",
    });
  }
};
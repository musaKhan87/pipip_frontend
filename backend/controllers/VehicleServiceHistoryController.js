const VehicleServiceHistory = require("../models/VehicleServiceHistory");
const Bike = require("../models/Bike");
const { getAreaScope, getUserAreaIds } = require("../middleware/auth");
const { logAudit, getClientIp } = require("../utils/auditLogger");
const { stripCloudinarySignature, streamCloudinaryAsset } = require("../utils/cloudinaryPdf");

// CREATE new vehicle service history entry
exports.createServiceRecord = async (req, res) => {
  try {
    const { bike_id, service_date, service_amount, bill_link, remarks } = req.body;

    if (!bike_id || !service_date || !service_amount) {
      return res.status(400).json({
        message: "Bike, Service Date, and Service Amount are required.",
      });
    }

    const bike = await Bike.findById(bike_id);
    if (!bike) {
      return res.status(404).json({ message: "Selected bike not found." });
    }

    // Determine final bill link (uploaded file path or raw URL link)
    let finalBillLink = bill_link || "";
    if (req.file) {
      finalBillLink = stripCloudinarySignature(req.file.path);
    } else if (req.files?.bill_link?.[0]) {
      finalBillLink = stripCloudinarySignature(req.files.bill_link[0].path);
    }

    const serviceAmountNum = Number(service_amount);

    // Automatically assign area_id from bike or fallback to user area
    const assignedAreaId =
      bike.area_id ||
      req.user?.areaId?._id ||
      req.user?.areaId ||
      req.user?.assigned_areas?.[0]?._id ||
      req.user?.assigned_areas?.[0] ||
      null;

    // 1. Create service record
    const serviceRecord = await VehicleServiceHistory.create({
      bike_id,
      service_date,
      service_amount: serviceAmountNum,
      bill_link: finalBillLink,
      remarks: remarks || "",
      recorded_by: req.user._id,
      area_id: assignedAreaId,
    });

    // 2. Automatically update Bike total service expenses and last service date
    bike.bike_expenses = (bike.bike_expenses || 0) + serviceAmountNum;

    const newServiceDate = new Date(service_date);
    if (
      !bike.last_service_date ||
      newServiceDate >= new Date(bike.last_service_date)
    ) {
      bike.last_service_date = service_date;
    }

    await bike.save();

    const populatedRecord = await VehicleServiceHistory.findById(
      serviceRecord._id
    )
      .populate(
        "bike_id",
        "bike_name model number_plate bike_expenses last_service_date image_url area_id"
      )
      .populate("area_id", "name code")
      .populate("recorded_by", "fullName email");

    res.status(201).json({
      message: "Vehicle service history recorded successfully",
      record: populatedRecord,
      updated_bike: bike,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.streamServiceBill = async (req, res) => {
  try {
    const record = await VehicleServiceHistory.findById(req.params.id).lean();
    if (!record) {
      return res.status(404).json({ message: "Service record not found" });
    }

    if (req.user?.role === "staff" || req.user?.role === "manager") {
      const userAreaIds = getUserAreaIds(req.user) || [];
      if (record.area_id && !userAreaIds.includes(String(record.area_id))) {
        return res.status(403).json({ message: "Access denied for this service record" });
      }
    }

    if (!record.bill_link) {
      return res.status(404).json({ message: "Service bill not found" });
    }

    await logAudit({
      action: "PRIVATE_DOCUMENT_VIEWED",
      severity: "info",
      performed_by: req.user?._id || req.user?.id || null,
      user_email: req.user?.email || null,
      ip_address: getClientIp(req),
      user_agent: req.headers?.["user-agent"] || "",
      target_id: String(record._id),
      details: { doc_type: "service_bill" },
    });

    return await streamCloudinaryAsset({
      assetUrl: record.bill_link,
      docPrefix: `service_bill_${String(record._id).slice(-8)}`,
      res,
      label: "Service bill",
    });
  } catch (error) {
    console.error("[Stream Service Bill Error]:", error.message);
    return res.status(error.statusCode || 500).json({
      message: error.message || "Failed to load service bill",
    });
  }
};

// GET all vehicle service records (with optional search/bike filter & area scoping)
exports.getServiceRecords = async (req, res) => {
  try {
    const { search, bike_id } = req.query;
    let filter = {};

    const scope = getAreaScope(req);
    if (scope && scope.length > 0) {
      filter.area_id = { $in: scope };
    }

    if (bike_id) {
      filter.bike_id = bike_id;
    }

    let records = await VehicleServiceHistory.find(filter)
      .populate(
        "bike_id",
        "bike_name model number_plate bike_expenses last_service_date image_url area_id"
      )
      .populate("area_id", "name code")
      .populate("recorded_by", "fullName email")
      .sort({ service_date: -1, createdAt: -1 });

    if (search) {
      const q = search.toLowerCase();
      records = records.filter((r) => {
        const bikeName = r.bike_id?.bike_name?.toLowerCase() || "";
        const bikeModel = r.bike_id?.model?.toLowerCase() || "";
        const numberPlate = r.bike_id?.number_plate?.toLowerCase() || "";
        const remarks = r.remarks?.toLowerCase() || "";
        const areaName = r.area_id?.name?.toLowerCase() || "";
        return (
          bikeName.includes(q) ||
          bikeModel.includes(q) ||
          numberPlate.includes(q) ||
          remarks.includes(q) ||
          areaName.includes(q)
        );
      });
    }

    res.json(records);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.streamServiceBill = async (req, res) => {
  try {
    const record = await VehicleServiceHistory.findById(req.params.id).lean();
    if (!record) {
      return res.status(404).json({ message: "Service record not found" });
    }

    if (req.user?.role === "staff" || req.user?.role === "manager") {
      const userAreaIds = getUserAreaIds(req.user) || [];
      if (record.area_id && !userAreaIds.includes(String(record.area_id))) {
        return res.status(403).json({ message: "Access denied for this service record" });
      }
    }

    if (!record.bill_link) {
      return res.status(404).json({ message: "Service bill not found" });
    }

    await logAudit({
      action: "PRIVATE_DOCUMENT_VIEWED",
      severity: "info",
      performed_by: req.user?._id || req.user?.id || null,
      user_email: req.user?.email || null,
      ip_address: getClientIp(req),
      user_agent: req.headers?.["user-agent"] || "",
      target_id: String(record._id),
      details: { doc_type: "service_bill" },
    });

    return await streamCloudinaryAsset({
      assetUrl: record.bill_link,
      docPrefix: `service_bill_${String(record._id).slice(-8)}`,
      res,
      label: "Service bill",
    });
  } catch (error) {
    console.error("[Stream Service Bill Error]:", error.message);
    return res.status(error.statusCode || 500).json({
      message: error.message || "Failed to load service bill",
    });
  }
};

// GET specific bike service history timeline & summary
exports.getBikeServiceTimeline = async (req, res) => {
  try {
    const { bikeId } = req.params;
    const bike = await Bike.findById(bikeId);
    if (!bike) {
      return res.status(404).json({ message: "Bike not found" });
    }

    const serviceLogs = await VehicleServiceHistory.find({ bike_id: bikeId })
      .populate("recorded_by", "fullName email")
      .sort({ service_date: -1, createdAt: -1 });

    res.json({
      bike,
      total_service_expenses: bike.bike_expenses || 0,
      last_service_date: bike.last_service_date || null,
      total_service_count: serviceLogs.length,
      logs: serviceLogs,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.streamServiceBill = async (req, res) => {
  try {
    const record = await VehicleServiceHistory.findById(req.params.id).lean();
    if (!record) {
      return res.status(404).json({ message: "Service record not found" });
    }

    if (req.user?.role === "staff" || req.user?.role === "manager") {
      const userAreaIds = getUserAreaIds(req.user) || [];
      if (record.area_id && !userAreaIds.includes(String(record.area_id))) {
        return res.status(403).json({ message: "Access denied for this service record" });
      }
    }

    if (!record.bill_link) {
      return res.status(404).json({ message: "Service bill not found" });
    }

    await logAudit({
      action: "PRIVATE_DOCUMENT_VIEWED",
      severity: "info",
      performed_by: req.user?._id || req.user?.id || null,
      user_email: req.user?.email || null,
      ip_address: getClientIp(req),
      user_agent: req.headers?.["user-agent"] || "",
      target_id: String(record._id),
      details: { doc_type: "service_bill" },
    });

    return await streamCloudinaryAsset({
      assetUrl: record.bill_link,
      docPrefix: `service_bill_${String(record._id).slice(-8)}`,
      res,
      label: "Service bill",
    });
  } catch (error) {
    console.error("[Stream Service Bill Error]:", error.message);
    return res.status(error.statusCode || 500).json({
      message: error.message || "Failed to load service bill",
    });
  }
};

// UPDATE a service record
exports.updateServiceRecord = async (req, res) => {
  try {
    const record = await VehicleServiceHistory.findById(req.params.id);
    if (!record) {
      return res.status(404).json({ message: "Service record not found" });
    }

    const { service_date, service_amount, bill_link, remarks } = req.body;
    const oldAmount = record.service_amount;
    const newAmount = Number(service_amount || oldAmount);

    let finalBillLink = record.bill_link;
    if (req.file) {
      finalBillLink = stripCloudinarySignature(req.file.path);
    } else if (bill_link !== undefined) {
      finalBillLink = bill_link;
    }

    record.service_date = service_date || record.service_date;
    record.service_amount = newAmount;
    record.bill_link = finalBillLink;
    record.remarks = remarks !== undefined ? remarks : record.remarks;
    await record.save();

    // Adjust Bike cumulative expense delta
    const bike = await Bike.findById(record.bike_id);
    if (bike) {
      const delta = newAmount - oldAmount;
      bike.bike_expenses = Math.max(0, (bike.bike_expenses || 0) + delta);

      // Recalculate latest service date for this bike
      const latestRecord = await VehicleServiceHistory.findOne({
        bike_id: bike._id,
      }).sort({ service_date: -1 });
      if (latestRecord) {
        bike.last_service_date = latestRecord.service_date;
      }
      await bike.save();
    }

    const updated = await VehicleServiceHistory.findById(record._id)
      .populate(
        "bike_id",
        "bike_name model number_plate bike_expenses last_service_date image_url area_id"
      )
      .populate("area_id", "name code")
      .populate("recorded_by", "fullName email");

    res.json(updated);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.streamServiceBill = async (req, res) => {
  try {
    const record = await VehicleServiceHistory.findById(req.params.id).lean();
    if (!record) {
      return res.status(404).json({ message: "Service record not found" });
    }

    if (req.user?.role === "staff" || req.user?.role === "manager") {
      const userAreaIds = getUserAreaIds(req.user) || [];
      if (record.area_id && !userAreaIds.includes(String(record.area_id))) {
        return res.status(403).json({ message: "Access denied for this service record" });
      }
    }

    if (!record.bill_link) {
      return res.status(404).json({ message: "Service bill not found" });
    }

    await logAudit({
      action: "PRIVATE_DOCUMENT_VIEWED",
      severity: "info",
      performed_by: req.user?._id || req.user?.id || null,
      user_email: req.user?.email || null,
      ip_address: getClientIp(req),
      user_agent: req.headers?.["user-agent"] || "",
      target_id: String(record._id),
      details: { doc_type: "service_bill" },
    });

    return await streamCloudinaryAsset({
      assetUrl: record.bill_link,
      docPrefix: `service_bill_${String(record._id).slice(-8)}`,
      res,
      label: "Service bill",
    });
  } catch (error) {
    console.error("[Stream Service Bill Error]:", error.message);
    return res.status(error.statusCode || 500).json({
      message: error.message || "Failed to load service bill",
    });
  }
};

// DELETE a service record
exports.deleteServiceRecord = async (req, res) => {
  try {
    const record = await VehicleServiceHistory.findById(req.params.id);
    if (!record) {
      return res.status(404).json({ message: "Service record not found" });
    }

    const bikeId = record.bike_id;
    const amount = record.service_amount;

    await VehicleServiceHistory.findByIdAndDelete(req.params.id);

    // Adjust Bike cumulative expense
    const bike = await Bike.findById(bikeId);
    if (bike) {
      bike.bike_expenses = Math.max(0, (bike.bike_expenses || 0) - amount);

      const latestRecord = await VehicleServiceHistory.findOne({
        bike_id: bike._id,
      }).sort({ service_date: -1 });

      bike.last_service_date = latestRecord ? latestRecord.service_date : null;
      await bike.save();
    }

    res.json({ message: "Vehicle service record deleted successfully" });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.streamServiceBill = async (req, res) => {
  try {
    const record = await VehicleServiceHistory.findById(req.params.id).lean();
    if (!record) {
      return res.status(404).json({ message: "Service record not found" });
    }

    if (req.user?.role === "staff" || req.user?.role === "manager") {
      const userAreaIds = getUserAreaIds(req.user) || [];
      if (record.area_id && !userAreaIds.includes(String(record.area_id))) {
        return res.status(403).json({ message: "Access denied for this service record" });
      }
    }

    if (!record.bill_link) {
      return res.status(404).json({ message: "Service bill not found" });
    }

    await logAudit({
      action: "PRIVATE_DOCUMENT_VIEWED",
      severity: "info",
      performed_by: req.user?._id || req.user?.id || null,
      user_email: req.user?.email || null,
      ip_address: getClientIp(req),
      user_agent: req.headers?.["user-agent"] || "",
      target_id: String(record._id),
      details: { doc_type: "service_bill" },
    });

    return await streamCloudinaryAsset({
      assetUrl: record.bill_link,
      docPrefix: `service_bill_${String(record._id).slice(-8)}`,
      res,
      label: "Service bill",
    });
  } catch (error) {
    console.error("[Stream Service Bill Error]:", error.message);
    return res.status(error.statusCode || 500).json({
      message: error.message || "Failed to load service bill",
    });
  }
};
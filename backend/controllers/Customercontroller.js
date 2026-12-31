const jwt = require("jsonwebtoken");
const { stripCloudinarySignature } = require("../utils/cloudinaryPdf");
const Booking = require("../models/Booking");
const Customer = require("../models/Customer");
const Bike = require("../models/Bike");
const Cluster = require("../models/Cluster");
const User = require("../models/User");
const KycVerification = require("../models/KycVerification");
const { getAreaScope, getUserAreaIds } = require("../middleware/auth");

exports.createCustomer = async (req, res) => {
  try {
    const aadhaarImage = stripCloudinarySignature(req.files?.aadhaar_image?.[0]?.path) || null;
    const licenseImage = stripCloudinarySignature(req.files?.license_image?.[0]?.path) || null;

    // Handle the 5 extra documents
    let extraDocs = [];
    if (req.files?.extra_documents) {
      extraDocs = req.files.extra_documents.map(file => stripCloudinarySignature(file.path));
    }

    const requireAadhaarKyc =
      req.body.require_aadhaar_kyc === true || req.body.require_aadhaar_kyc === "true";
    const aadhaarTxnId = req.body.aadhaar_transaction_id || null;
    const aadhaarVerificationId = req.body.aadhaar_verification_id || null;

    let kycDoc = null;
    if (aadhaarTxnId || aadhaarVerificationId) {
      const kycFilter = aadhaarTxnId
        ? { transaction_id: aadhaarTxnId }
        : { _id: aadhaarVerificationId };
      kycDoc = await KycVerification.findOne(kycFilter);
    }

    if (requireAadhaarKyc && (!kycDoc || kycDoc.status !== "verified")) {
      return res.status(400).json({
        message: "Aadhaar verification via DigiLocker must be completed before creating this customer.",
        code: "AADHAAR_KYC_REQUIRED",
      });
    }

    let area_id = req.body.area_id || null;
    // If user is manager or staff, default area_id to their assigned area if not provided
    if (!area_id && req.headers.authorization?.startsWith("Bearer")) {
      try {
        const token = req.headers.authorization.split(" ")[1];
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const currentUser = await User.findById(decoded.id).populate("assigned_areas").populate("areaId");
        if (currentUser && (currentUser.role === "manager" || currentUser.role === "staff")) {
          area_id = currentUser.areaId?._id || currentUser.areaId || currentUser.assigned_areas?.[0]?._id || currentUser.assigned_areas?.[0] || null;
        }
      } catch (e) {}
    }

    const customerPayload = {
      ...req.body,
      area_id: area_id || undefined,
      aadhaar_image_url: aadhaarImage,
      license_image_url: licenseImage,
      extra_documents: extraDocs // Store the array of paths
    };
    delete customerPayload.require_aadhaar_kyc;
    delete customerPayload.aadhaar_transaction_id;
    delete customerPayload.aadhaar_verification_id;

    if (kycDoc && kycDoc.status === "verified" && kycDoc.verified_details) {
      customerPayload.aadhaar_kyc = {
        status: "verified",
        verification_ref_id: kycDoc.request_id,
        transaction_id: kycDoc.transaction_id,
        masked_aadhaar: kycDoc.verified_details.masked_aadhaar,
        verified_name: kycDoc.verified_details.name,
        verified_dob: kycDoc.verified_details.dob,
        verified_gender: kycDoc.verified_details.gender,
        verified_care_of: kycDoc.verified_details.care_of,
        verified_address: kycDoc.verified_details.address,
        address_parts: kycDoc.verified_details.address_parts || {},
        verified_at: kycDoc.verified_at || new Date(),
        failure_reason: null,
        photo_url: kycDoc.verified_details.photo_url || null,
        aadhaar_pdf_url: kycDoc.verified_details.aadhaar_pdf_url || null,
        provider: "signcare_digilocker",
      };
      if (!customerPayload.aadhaar_image_url && kycDoc.verified_details.photo_url) {
        customerPayload.aadhaar_image_url = kycDoc.verified_details.photo_url;
      }
      const reqDocs = Array.isArray(kycDoc.requested_docs) ? kycDoc.requested_docs : ["ADHAR"];
      if (reqDocs.includes("PANCR") && kycDoc.pan_details?.status === "verified") {
        customerPayload.pan_kyc = {
          status: "verified",
          pan_number: kycDoc.pan_details.pan_number,
          verified_name: kycDoc.pan_details.name,
          verified_dob: kycDoc.pan_details.dob,
          transaction_id: kycDoc.transaction_id,
          verified_at: kycDoc.pan_details.verified_at || kycDoc.verified_at || new Date(),
        };
      }
      if (reqDocs.includes("DRVLC") && kycDoc.dl_details?.status === "verified") {
        customerPayload.dl_kyc = {
          status: "verified",
          dl_number: kycDoc.dl_details.dl_number,
          verified_name: kycDoc.dl_details.name,
          verified_dob: kycDoc.dl_details.dob,
          father_or_husband_name: kycDoc.dl_details.father_or_husband_name,
          verified_address: kycDoc.dl_details.address,
          issue_date: kycDoc.dl_details.issue_date,
          valid_till: kycDoc.dl_details.valid_till,
          vehicle_classes: kycDoc.dl_details.vehicle_classes || [],
          rto_name: kycDoc.dl_details.rto_name,
          photo_url: kycDoc.dl_details.photo_url || null,
          dl_pdf_url: kycDoc.dl_details.dl_pdf_url || null,
          transaction_id: kycDoc.transaction_id,
          verified_at: kycDoc.dl_details.verified_at || kycDoc.verified_at || new Date(),
        };
        if (!customerPayload.license_image_url && kycDoc.dl_details.photo_url) {
          customerPayload.license_image_url = kycDoc.dl_details.photo_url;
        }
      }
      if (!customerPayload.address && kycDoc.verified_details.address) {
        customerPayload.address = kycDoc.verified_details.address;
      }
      if (!customerPayload.id_proof_type) {
        customerPayload.id_proof_type = "Aadhaar (DigiLocker)";
      }
      if (!customerPayload.id_proof_number && kycDoc.verified_details.masked_aadhaar) {
        customerPayload.id_proof_number = kycDoc.verified_details.masked_aadhaar;
      }
    }

    const customer = await Customer.create(customerPayload);

    if (kycDoc) {
      kycDoc.customer_id = customer._id;
      kycDoc.consumed_by_customer = true;
      await kycDoc.save();
    }

    res.status(201).json(customer);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getCustomer = async (req, res) => {
  try {
    const search = req.query.search ? req.query.search.trim() : "";

    let currentUser = req.user;
    if (!currentUser && req.headers.authorization?.startsWith("Bearer")) {
      try {
        const token = req.headers.authorization.split(" ")[1];
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        currentUser = await User.findById(decoded.id).populate("assigned_areas").populate("areaId");
        req.user = currentUser;
      } catch (err) {}
    }

    const andConditions = [];

    if (search) {
      andConditions.push({
        $or: [
          { name: { $regex: search, $options: "i" } },
          { phone: { $regex: search, $options: "i" } },
          { email: { $regex: search, $options: "i" } },
        ],
      });
    }

    const scope = currentUser ? getAreaScope(req) : null;
    if (scope && scope.length > 0) {
      // Find bikes and clusters in scope
      const areaBikes = await Bike.find({ area_id: { $in: scope } }).select("_id").lean();
      const bikeIds = areaBikes.map((b) => b._id);
      const areaClusters = await Cluster.find({ area_id: { $in: scope } }).select("_id").lean();
      const clusterIds = areaClusters.map((c) => c._id);

      // Find all bookings with those bikes or clusters
      const bookings = await Booking.find({
        $or: [
          { bike_id: { $in: bikeIds } },
          { cluster_id: { $in: clusterIds } },
        ],
      }).select("customer_id").lean();

      const bookingCustomerIds = [
        ...new Set(bookings.map((b) => b.customer_id?.toString()).filter(Boolean)),
      ];

      const areaOrConditions = [];
      if (bookingCustomerIds.length > 0) {
        areaOrConditions.push({ _id: { $in: bookingCustomerIds } });
      }
      areaOrConditions.push({ area_id: { $in: scope } });

      andConditions.push({ $or: areaOrConditions });
    }

    const query = andConditions.length > 0 ? { $and: andConditions } : {};
    const limitVal = req.query.limit
      ? Math.min(200, Math.max(1, parseInt(req.query.limit, 10) || 25))
      : null;

    let customerQuery = Customer.find(query)
      .populate("area_id", "name city")
      .sort({ createdAt: -1 });

    if (limitVal) {
      customerQuery = customerQuery.limit(limitVal);
    }

    const customers = await customerQuery.lean();

    // For customers without direct area_id, resolve from their latest booking's bike
    const customersWithoutArea = customers.filter((c) => !c.area_id);
    if (customersWithoutArea.length > 0) {
      const custIds = customersWithoutArea.map((c) => c._id);
      const recentBookings = await Booking.find({ customer_id: { $in: custIds } })
        .sort({ createdAt: -1 })
        .populate("area_id", "name city")
        .populate({
          path: "bike_id",
          select: "area_id",
          populate: { path: "area_id", select: "name city" },
        })
        .populate({
          path: "cluster_id",
          select: "area_id",
          populate: { path: "area_id", select: "name city" },
        })
        .lean();

      const custAreaMap = new Map();
      for (const b of recentBookings) {
        const cId = b.customer_id?.toString();
        if (cId && !custAreaMap.has(cId)) {
          const areaObj = b.area_id || b.bike_id?.area_id || b.cluster_id?.area_id;
          if (areaObj) {
            custAreaMap.set(cId, areaObj);
          }
        }
      }

      customers.forEach((c) => {
        if (!c.area_id) {
          const resolved = custAreaMap.get(c._id.toString());
          if (resolved) {
            c.area_id = resolved;
          }
        }
      });
    }

    res.json(customers);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};



/* ================= UPDATE CUSTOMER ================= */
// exports.updateCustomer = async (req, res) => {
//   try {
//     const customer = await Customer.findByIdAndUpdate(
//       req.params.id,
//       req.body,
//       { new: true }
//     );

//     if (!customer) {
//       return res.status(404).json({ message: "Customer not found" });
//     }

//     res.json(customer);
//   } catch (error) {
//     res.status(500).json({ message: error.message });
//   }
// };


// exports.updateCustomer = async (req, res) => {
//   try {
//     const customer = await Customer.findById(req.params.id);
//     if (!customer) return res.status(404).json({ message: "Not found" });

//     const updateData = { ...req.body };

//     // 1. Handle Single Uploads (Aadhaar/License)
//     if (req.files?.aadhaar_image) {
//       updateData.aadhaar_image_url = req.files.aadhaar_image[0].path;
//     }
//     if (req.files?.license_image) {
//       updateData.license_image_url = req.files.license_image[0].path;
//     }

//     // 2. Handle Extra Documents Syncing
//     let finalDocs = [];
//     if (req.body.remaining_documents) {
//       finalDocs = JSON.parse(req.body.remaining_documents);
//     } else {
//       finalDocs = customer.extra_documents || [];
//     }

//     if (req.files?.extra_documents) {
//       const newPaths = req.files.extra_documents.map(f => f.path);
//       finalDocs = [...finalDocs, ...newPaths];
//     }

//     updateData.extra_documents = finalDocs.slice(0, 5);

//     const updatedCustomer = await Customer.findByIdAndUpdate(
//       req.params.id,
//       { $set: updateData },
//       { new: true }
//     );

//     res.json(updatedCustomer);
//   } catch (error) {
//     res.status(500).json({ message: error.message });
//   }
// };


exports.updateCustomer = async (req, res) => {
  try {
    const customer = await Customer.findById(req.params.id);
    if (!customer)
      return res.status(404).json({ message: "Customer not found" });

    const updateData = { ...req.body };

    // Handle File Updates
    if (req.files?.aadhaar_image) {
      updateData.aadhaar_image_url = stripCloudinarySignature(req.files.aadhaar_image[0].path);
    }
    if (req.files?.license_image) {
      updateData.license_image_url = stripCloudinarySignature(req.files.license_image[0].path);
    }

    // Sync Extra Documents
    let finalDocs = [];
    if (req.body.remaining_documents) {
      finalDocs = JSON.parse(req.body.remaining_documents);
    } else {
      finalDocs = customer.extra_documents || [];
    }

    if (req.files?.extra_documents) {
      const newPaths = req.files.extra_documents.map((f) => stripCloudinarySignature(f.path));
      finalDocs = [...finalDocs, ...newPaths];
    }
    updateData.extra_documents = finalDocs.slice(0, 5);

    const updatedCustomer = await Customer.findByIdAndUpdate(
      req.params.id,
      { $set: updateData },
      { new: true },
    );
    res.json(updatedCustomer);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};



/* ================= DELETE CUSTOMER ================= */
exports.deleteCustomer = async (req, res) => {
  try {
    const bookingCount = await Booking.countDocuments({
      customer_id: req.params.id,
    });

    if (bookingCount > 0) {
      return res.status(400).json({
        message: "Cannot delete customer with existing bookings",
      });
    }

    await Customer.findByIdAndDelete(req.params.id);
    res.json({ message: "Customer deleted successfully" });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

/* ================= CUSTOMER BOOKING HISTORY ================= */
exports.getCustomerBookings = async (req, res) => {
  try {
    let currentUser = req.user;
    if (!currentUser && req.headers.authorization?.startsWith("Bearer")) {
      try {
        const token = req.headers.authorization.split(" ")[1];
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        currentUser = await User.findById(decoded.id).populate("assigned_areas").populate("areaId");
        req.user = currentUser;
      } catch (err) {}
    }

    const filter = { customer_id: req.params.id };
    const scope = currentUser ? getAreaScope(req) : null;
    if (scope && scope.length > 0) {
      const areaBikes = await Bike.find({ area_id: { $in: scope } }).select("_id").lean();
      const bikeIds = areaBikes.map((b) => b._id);
      const areaClusters = await Cluster.find({ area_id: { $in: scope } }).select("_id").lean();
      const clusterIds = areaClusters.map((c) => c._id);
      filter.$or = [
        { bike_id: { $in: bikeIds } },
        { cluster_id: { $in: clusterIds } },
      ];
    }

    const bookings = await Booking.find(filter)
      .populate("bike_id")
      .populate("cluster_id")
      .sort({ start_datetime: -1 });

    res.json(bookings);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
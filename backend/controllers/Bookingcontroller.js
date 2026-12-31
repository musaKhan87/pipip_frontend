// controllers/booking.controller.js
// const Booking = require("../models/Booking");
// const Customer = require("../models/Customer");
// const Bike = require("../models/Bike");
// exports.createBooking = async (req, res) => {
//   const booking = await Booking.create(req.body);
//   res.status(201).json(booking);
// };


// exports.createBooking = async (req, res) => {
//     console.log("Booking", req.body)
//   try {
//     const {
//       bike_id,
//       start_datetime,
//       end_datetime,
//       is_new_customer,
//       customer_id,
//       customer_name,
//       customer_phone,
//       customer_email,
//       notes,
//     } = req.body;

//     // 1️⃣ Validate dates
//     if (new Date(end_datetime) <= new Date(start_datetime)) {
//       return res.status(400).json({ message: "End date must be after start date" });
//     }

//     // 2️⃣ Resolve customer
//     let finalCustomerId = customer_id;

//     if (is_new_customer === true || is_new_customer === "true") {
//       if (!customer_name || !customer_phone) {
//         return res.status(400).json({ message: "Customer details required" });
//       }

//       const customer = await Customer.create({
//         name: customer_name,
//         phone: customer_phone,
//         email: customer_email || null,
//       });

//       finalCustomerId = customer._id;
//     }

//     if (!finalCustomerId) {
//       return res.status(400).json({ message: "Customer ID missing" });
//     }

//     // 3️⃣ Get bike & calculate amount
//     const bike = await Bike.findById(bike_id);
//     if (!bike) return res.status(404).json({ message: "Bike not found" });

//     const hours =
//       (new Date(end_datetime) - new Date(start_datetime)) / (1000 * 60 * 60);

//     const total_amount = Math.ceil(hours) * bike.price_per_hour;

//     // 4️⃣ Create booking
//     const booking = await Booking.create({
//       customer_id: finalCustomerId,
//       bike_id,
//       start_datetime,
//       end_datetime,
//       total_amount,
//       notes,
//     });

//     res.status(201).json(booking);
//   } catch (error) {
//     console.error("BOOKING ERROR:", error);
//     res.status(500).json({ message: error.message });
//   }
// };





// /**
//  * GET ALL BOOKINGS (ADMIN)
//  */
// exports.getAllBookings = async (req, res) => {
//   try {
//     const bookings = await Booking.find()
//       .populate("customer_id", "name phone email")
//       .populate("bike_id", "model number_plate")
//       .sort({ createdAt: -1 });

//     const formatted = bookings.map((b) => ({
//       ...b.toObject(),
//       customers: b.customer_id,
//       bikes: b.bike_id,
//     }));

//     res.json(formatted);
//   } catch (err) {
//     res.status(500).json({ message: err.message });
//   }
// };

// /**
//  * GET SINGLE BOOKING
//  */
// exports.getBookingById = async (req, res) => {
//   try {
//     const booking = await Booking.findById(req.params.id)
//       .populate("customer_id", "name phone email")
//       .populate("bike_id", "model number_plate");

//     if (!booking) {
//       return res.status(404).json({ message: "Booking not found" });
//     }

//     res.json({
//       ...booking.toObject(),
//       customers: booking.customer_id,
//       bikes: booking.bike_id,
//     });
//   } catch (err) {
//     res.status(500).json({ message: err.message });
//   }
// };

// /**
//  * UPDATE BOOKING (ADMIN CAN EDIT DETAILS)
//  */
// exports.updateBooking = async (req, res) => {
//   try {
//     const booking = await Booking.findById(req.params.id);

//     if (!booking) {
//       return res.status(404).json({ message: "Booking not found" });
//     }

//     const { start_datetime, end_datetime, total_amount, notes } = req.body;

//     if (start_datetime !== undefined) booking.start_datetime = start_datetime;

//     if (end_datetime !== undefined) booking.end_datetime = end_datetime;

//     if (total_amount !== undefined) booking.total_amount = total_amount;

//     if (notes !== undefined) booking.notes = notes;

//     booking.updated_by_admin = true;

//     await booking.save();

//     res.json({
//       message: "Booking updated successfully",
//       booking,
//     });
//   } catch (err) {
//     res.status(500).json({ message: err.message });
//   }
// };

// /**
//  * UPDATE BOOKING STATUS (FAST ADMIN ACTION)
//  */
// exports.updateBookingStatus = async (req, res) => {
//   try {
//     const { status } = req.body;

//     const allowedStatus = [
//       "pending",
//       "confirmed",
//       "active",
//       "completed",
//       "cancelled",
//     ];

//     if (!allowedStatus.includes(status)) {
//       return res.status(400).json({ message: "Invalid status" });
//     }

//     const booking = await Booking.findByIdAndUpdate(
//       req.params.id,
//       { status, updated_by_admin: true },
//       { new: true },
//     );

//     if (!booking) {
//       return res.status(404).json({ message: "Booking not found" });
//     }

//     res.json({
//       message: "Booking status updated",
//       booking,
//     });
//   } catch (err) {
//     res.status(500).json({ message: err.message });
//   }
// };

// /**
//  * DELETE / CANCEL BOOKING
//  */
// exports.deleteBooking = async (req, res) => {
//   try {
//     const booking = await Booking.findById(req.params.id);

//     if (!booking) {
//       return res.status(404).json({ message: "Booking not found" });
//     }

//     await booking.deleteOne();

//     res.json({ message: "Booking deleted successfully" });
//   } catch (err) {
//     res.status(500).json({ message: err.message });
//   }
// };

// controllers/booking.controller.js
const Bike = require("../models/Bike");
const Booking = require("../models/Booking");
const Cluster = require("../models/Cluster");
const Customer = require("../models/Customer");
const KycVerification = require("../models/KycVerification");
const { sendOrderAlerts } = require("./notificationController");
const { getUserAreaIds, getAreaScope } = require("../middleware/auth");
const { logAudit, getClientIp } = require("../utils/auditLogger");
const { stripCloudinarySignature, streamCloudinaryAsset } = require("../utils/cloudinaryPdf");
const {
  normalizeAreaId,
  buildBookingAreaCondition,
  resolveBookingAreaId,
} = require("../utils/bookingAreaHelper");
const {
  NEW_FLOW_CUTOFF,
  isNewFlowBooking,
  getBookingFinancials,
} = require("../utils/bookingFinancials");

// Hoisted formatter to avoid constructing Intl.DateTimeFormat per booking row
const istDateTimeFormatter = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: true,
});

// Helper to check if a booking belongs to a staff/manager's assigned areas
const checkBookingAreaAccess = async (booking, user) => {
  if (!user || user.role === "super_admin" || user.role === "admin") return true;
  if (user.role !== "staff" && user.role !== "manager") return true;

  const userAreaIds = getUserAreaIds(user);
  if (!userAreaIds || userAreaIds.length === 0) return false;

  const areaId = await resolveBookingAreaId(booking);
  if (!areaId) return false;
  return userAreaIds.some(
    (assignedAreaId) => assignedAreaId.toString() === areaId.toString()
  );
};

/**
 * Helper to compute exact rental amount strictly server-side from vehicle rates & duration
 */
const calculateServerRentalAmount = (item, startDatetime, endDatetime) => {
  if (!item) return 0;
  const start = new Date(startDatetime);
  const end = new Date(endDatetime);
  const totalHours = Math.max(1, Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60)));

  const days = Math.floor(totalHours / 24);
  const remainingHours = totalHours % 24;

  let rentalPrice = 0;
  const hourlyRate = Number(item.price_per_hour || 0);
  const dailyRate = Number(item.price_per_day || 0);

  if (days === 0) {
    if (totalHours < 3) {
      rentalPrice = 3 * hourlyRate;
    } else if (totalHours <= 5) {
      rentalPrice = totalHours * hourlyRate;
    } else {
      rentalPrice = dailyRate;
    }
  } else {
    rentalPrice = days * dailyRate;
    if (remainingHours > 0) {
      if (remainingHours >= 6) {
        rentalPrice += dailyRate;
      } else {
        rentalPrice += Math.min(remainingHours * hourlyRate, dailyRate);
      }
    }
  }

  return rentalPrice || 0;
};

exports.createBooking = async (req, res) => {
  try {
    const {
      customer_id,
      bike_id,
      cluster_id,
      start_datetime,
      end_datetime,
      notes,
      deposit_amount,
      payment_order_id,
      vehicle_make_model,
    } = req.body;

    // 1. Mandatory Input Validation
    if (!customer_id) {
      return res.status(400).json({ message: "Customer ID is required" });
    }
    if (!start_datetime || !end_datetime) {
      return res.status(400).json({ message: "Start and end dates are required" });
    }
    const start = new Date(start_datetime);
    const end = new Date(end_datetime);
    if (isNaN(start.getTime()) || isNaN(end.getTime()) || end <= start) {
      return res.status(400).json({ message: "Invalid duration: End time must be after start time" });
    }
    if (!bike_id && !cluster_id) {
      return res.status(400).json({ message: "Bike ID or Cluster ID is required" });
    }

    // 2. Fetch authoritative vehicle record from DB
    let targetVehicle = null;
    let vehicleName = vehicle_make_model || "Vehicle";
    let numberPlate = null;

    if (bike_id) {
      targetVehicle = await Bike.findOne({ _id: bike_id, is_deleted: { $ne: true } });
      if (!targetVehicle) {
        return res.status(404).json({ message: "Selected bike not found or unavailable" });
      }
      vehicleName = `${targetVehicle.bike_name || targetVehicle.model} (${targetVehicle.number_plate})`;
      numberPlate = targetVehicle.number_plate;
    } else if (cluster_id) {
      targetVehicle = await Cluster.findOne({ _id: cluster_id, is_deleted: { $ne: true } });
      if (!targetVehicle) {
        return res.status(404).json({ message: "Selected cluster not found or unavailable" });
      }
      vehicleName = `Cluster: ${targetVehicle.name}`;
    }

    // 3. Server-Side Calculation of total_amount with client fallback
    let serverCalculatedAmount = calculateServerRentalAmount(targetVehicle, start, end);
    if (!serverCalculatedAmount || isNaN(serverCalculatedAmount) || serverCalculatedAmount <= 0) {
      serverCalculatedAmount = Number(req.body.total_amount) || 0;
    }

    // 4. Initial state evaluation
    let finalStatus = req.body.status || "pending";
    let finalPaymentStatus = req.body.payment_status || "pending";

    // 5. Verify Cashfree payment status if payment_order_id is provided
    if (payment_order_id) {
      try {
        const { Cashfree, CFEnvironment } = require("cashfree-pg");
        if (!Cashfree.XClientId && process.env.CASHFREE_APP_ID) {
          Cashfree.XClientId = process.env.CASHFREE_APP_ID;
          Cashfree.XClientSecret = process.env.CASHFREE_SECRET_KEY;
          const hasSandboxKeys =
            String(process.env.CASHFREE_APP_ID || "").startsWith("TEST") ||
            String(process.env.CASHFREE_SECRET_KEY || "").startsWith("cfsk_ma_test_");
          Cashfree.XEnvironment =
            !hasSandboxKeys &&
            (process.env.CASHFREE_ENV || "").trim().toLowerCase() === "production"
              ? CFEnvironment.PRODUCTION
              : CFEnvironment.SANDBOX;
        }
        const cfPayments = await Cashfree.PGOrderFetchPayments("2023-08-01", payment_order_id);
        const isPaid = cfPayments?.data?.some((p) => p.payment_status === "SUCCESS");
        if (isPaid || req.body.payment_status === "paid" || req.body.status === "confirmed") {
          finalStatus = "confirmed";
          finalPaymentStatus = "paid";
        }
      } catch (cfErr) {
        console.warn("[Cashfree Verification] Failed to verify payment order:", cfErr.message);
        if (req.body.payment_status === "paid" || req.body.status === "confirmed") {
          finalStatus = "confirmed";
          finalPaymentStatus = "paid";
        }
      }
    } else if (req.body.payment_status === "paid" || req.body.status === "confirmed") {
      finalStatus = "confirmed";
      finalPaymentStatus = "paid";
    }

    // 6. Resolve Customer Information & Verify Aadhaar KYC for Online Checkout
    let customerName = req.body.customer_name || "Online Customer";
    let customerEmail = req.body.customer_email || "";
    let customerPhone = req.body.customer_phone || "";
    let customerLocation = req.body.customer_location || "";
    let resolvedKycRef = req.body.aadhaar_kyc_ref || null;

    const customerDoc = await Customer.findById(customer_id).lean();
    if (!customerDoc) {
      return res.status(404).json({ message: "Customer not found" });
    }
    if (customerDoc.aadhaar_kyc?.status !== "verified") {
      return res.status(400).json({
        message: "Aadhaar verification via DigiLocker must be completed before creating an online booking.",
        code: "AADHAAR_KYC_REQUIRED",
      });
    }
    customerName = customerDoc.name || customerName;
    customerEmail = customerDoc.email || customerEmail;
    customerPhone = customerDoc.phone || customerPhone;
    customerLocation = customerLocation || customerDoc.aadhaar_kyc?.verified_address || customerDoc.address || "";
    resolvedKycRef = resolvedKycRef || customerDoc.aadhaar_kyc?.transaction_id || null;

    const tokenPaid = Number(req.body.paid_amount) || (finalPaymentStatus === "paid" ? serverCalculatedAmount : 0);
    const isFullPaid = tokenPaid >= serverCalculatedAmount;
    finalPaymentStatus = isFullPaid ? "paid" : (tokenPaid > 0 ? "partial" : "pending");

    const bookingData = {
      customer_id,
      customer_name: customerName,
      contact_number: customerPhone,
      customer_email: customerEmail,
      customer_location: customerLocation,
      aadhaar_kyc_ref: resolvedKycRef,
      bike_id: bike_id || null,
      cluster_id: cluster_id || null,
      area_id: normalizeAreaId(targetVehicle?.area_id) || null,
      vehicle_make_model: vehicleName,
      start_datetime: start,
      end_datetime: end,
      total_amount: serverCalculatedAmount,
      deposit_amount: Number(deposit_amount) || 0,
      notes: notes || undefined,
      booking_source: "online",
      status: finalStatus,
      payment_status: finalPaymentStatus,
      paid_amount: tokenPaid,
      supports_partial_payments: true,
      payments: tokenPaid > 0 ? [
        {
          amount: tokenPaid,
          payment_method: "online",
          transaction_id: payment_order_id,
          paid_at: new Date(),
          notes: "Online token payment via Cashfree",
          recorded_by: "Customer (Online)",
        }
      ] : [],
      payment_order_id: payment_order_id || null,
    };

    // Idempotency: Return existing booking if payment order was already recorded
    if (payment_order_id) {
      const existing = await Booking.findOne({ payment_order_id });
      if (existing) {
        return res.status(200).json(existing);
      }
    }

    const booking = await Booking.create(bookingData);

    if (resolvedKycRef) {
      try {
        await KycVerification.updateOne(
          { $or: [{ transaction_id: resolvedKycRef }, { request_id: resolvedKycRef }] },
          { $set: { booking_id: booking._id, customer_id: customer_id } }
        );
      } catch (kycLinkErr) {
        console.warn("Failed to link KYC verification to online booking:", kycLinkErr.message);
      }
    }

    // 🔒 AUTO-SYNC: If online booking is confirmed or active, mark bike as booked immediately
    if (booking.bike_id && (finalStatus === "confirmed" || finalStatus === "active")) {
      try {
        await Bike.findByIdAndUpdate(booking.bike_id, { status: "booked" });
      } catch (bikeSyncErr) {
        console.warn("Failed to sync bike status on online booking creation:", bikeSyncErr.message);
      }
    }

    // Ensure customer has vehicle's operating hub area_id linked
    try {
      if (customer_id && targetVehicle?.area_id) {
        const targetAreaId = typeof targetVehicle.area_id === "object" ? targetVehicle.area_id._id : targetVehicle.area_id;
        if (targetAreaId) {
          await Customer.findByIdAndUpdate(customer_id, {
            $set: { area_id: targetAreaId },
          });
        }
      }
    } catch (custAreaErr) {
      console.warn("Failed to set customer area_id:", custAreaErr.message);
    }

    // 7. Broadcast notification alert if payment was confirmed
    try {
      if (finalStatus === "confirmed" && finalPaymentStatus === "paid") {
        const io = req.app?.get ? req.app.get("io") : null;
        sendOrderAlerts(booking, io);
      }
    } catch (alertErr) {
      console.warn("Failed to broadcast order alert:", alertErr.message);
    }

    // 8. 🛡️ AUDIT LOG: Record Online Booking permanently in the AuditLog collection
    try {
      await logAudit({
        action: "ONLINE_BOOKING_CREATED",
        severity: finalStatus === "confirmed" ? "info" : "warning",
        performed_by: null, // Public online customer checkout
        user_email: customerEmail,
        ip_address: getClientIp(req),
        user_agent: req.headers["user-agent"] || "",
        target_id: booking._id?.toString(),
        target_name: `${vehicleName} - ${customerName}`,
        details: {
          booking_id: booking._id,
          booking_source: "online",
          customer_id: booking.customer_id,
          customer_name: customerName,
          customer_phone: customerPhone,
          customer_email: customerEmail,
          bike_id: booking.bike_id || null,
          cluster_id: booking.cluster_id || null,
          vehicle_model: vehicleName,
          number_plate: numberPlate,
          start_datetime: booking.start_datetime,
          end_datetime: booking.end_datetime,
          total_amount: booking.total_amount,
          deposit_amount: booking.deposit_amount,
          status: booking.status,
          payment_status: booking.payment_status,
          payment_order_id: booking.payment_order_id || null,
        },
      });
    } catch (auditErr) {
      console.error("Online Booking Audit Error:", auditErr.message);
    }

    res.status(201).json(booking);
  } catch (error) {
    console.error("Website Booking Error:", error);
    res.status(500).json({ message: error.message });
  }
};


// exports.adminCreateBooking = async (req, res) => {
//   const {
//     bike_id,
//     start_datetime,
//     end_datetime,
//     customer_id,
//     notes,
//   } = req.body;


//   const bike = await Bike.findById(bike_id);
//       if (!bike) return res.status(404).json({ message: "Bike not found" });

//       const hourlyRate = Number(bike.price_per_hour || 0);
//       const start = new Date(start_datetime);
//       const end = new Date(end_datetime);
//       const hours = Math.max(1, Math.ceil((end - start) / (1000 * 60 * 60)));
//       const total_amount = hours * hourlyRate;

//       // 3. Create the Booking
//       const booking = await Booking.create({
//         customer_id,
//         bike_id,
//         start_datetime: start,
//         end_datetime: end,
//         total_amount,
//         notes,
//         booking_source: "admin",
//       });

//   res.status(201).json(booking);
  
// }

// exports.adminCreateBooking = async (req, res) => {
//   try {
//     const { bike_id, start_datetime, end_datetime, customer_id, notes } =
//       req.body;

//     const bike = await Bike.findById(bike_id);
//     if (!bike) return res.status(404).json({ message: "Bike not found" });

//     const start = new Date(start_datetime);
//     const end = new Date(end_datetime);

//     // 1. Calculate Total Hours
//     const totalHours = Math.max(1, Math.ceil((end - start) / (1000 * 60 * 60)));

//     let total_amount = 0;
//     const hourlyRate = Number(bike.price_per_hour || 0);
//     const dailyRate = Number(bike.price_per_day || 0);

//     // 2. Logic: If 24 hours or more AND a daily rate exists
//     if (totalHours >= 24 && dailyRate > 0) {
//       const days = Math.floor(totalHours / 24);
//       const remainingHours = totalHours % 24;

//       // Calculate: (Full Days * Daily Price) + (Extra Hours * Hourly Price)
//       total_amount = days * dailyRate + remainingHours * hourlyRate;

//       // Optimization: If remaining hours cost more than another full day,
//       // just charge for an extra day (whichever is cheaper)
//       if (remainingHours * hourlyRate > dailyRate) {
//         total_amount = (days + 1) * dailyRate;
//       }
//     } else {
//       // Logic: Less than 24 hours (or no daily rate set)
//       total_amount = totalHours * hourlyRate;
//     }

//     // 3. Create the Booking
//     const booking = await Booking.create({
//       customer_id,
//       bike_id,
//       start_datetime: start,
//       end_datetime: end,
//       total_amount,
//       notes,
//       booking_source: "admin",
//       status: "confirmed", // Or "active" depending on your flow
//     });

//     res.status(201).json(booking);
//   } catch (error) {
//     console.error("Booking Error:", error);
//     res.status(500).json({ message: "Server error creating booking" });
//   }
// };


// exports.adminCreateBooking = async (req, res) => {
//   try {

//     const {
//       bike_id,
//       start_datetime,
//       end_datetime,
//       customer_id,

//       customer_name,
//       contact_number,
//       customer_email,
//       customer_location,

//       lead_source,
//       source_name,

//       vehicle_make_model,
//       rental_type,

//       deposit_amount,

//       reference_partner_share,
//       reference_partner_share_given,

//       provider_partner_share,
//       provider_partner_share_given,

//       fuel_quantity,
//       account_manager,

//       remarks,
//       notes,

//       payment_method

//     } = req.body;

//     const bike = await Bike.findById(bike_id);

//     if (!bike) {
//       return res.status(404).json({ message: "Bike not found" });
//     }

//     const start = new Date(start_datetime);
//     const end = new Date(end_datetime);

//     const totalHours = Math.max(
//       1,
//       Math.ceil((end - start) / (1000 * 60 * 60))
//     );

//     let total_amount = 0;

//     const hourlyRate = Number(bike.price_per_hour || 0);
//     const dailyRate = Number(bike.price_per_day || 0);

//     if (totalHours >= 24 && dailyRate > 0) {

//       const days = Math.floor(totalHours / 24);
//       const remainingHours = totalHours % 24;

//       total_amount = days * dailyRate + remainingHours * hourlyRate;

//       if (remainingHours * hourlyRate > dailyRate) {
//         total_amount = (days + 1) * dailyRate;
//       }

//     } else {

//       total_amount = totalHours * hourlyRate;

//     }

//     const booking = await Booking.create({

//       customer_id,
//       bike_id,

//       customer_name,
//       contact_number,
//       customer_email,
//       customer_location,

//       lead_source,
//       source_name,

//       vehicle_make_model,
//       rental_type,

//       start_datetime: start,
//       end_datetime: end,

//       total_amount,

//       deposit_amount: Number(deposit_amount),

//       reference_partner_share: Number(reference_partner_share) || 0,
//       reference_partner_share_given,

//       provider_partner_share: Number(provider_partner_share) || 0,
//       provider_partner_share_given,

//       fuel_quantity: Number(fuel_quantity) || 0,

//       account_manager,

//       remarks,
//       notes,

//       payment_method,
//       payment_splits,

//       status: "confirmed",
//       updated_by_admin: true,

//     });

//     res.status(201).json(booking);

//   } catch (error) {

//     console.error("Booking Error:", error);

//     res.status(500).json({
//       message: "Server error creating booking",
//     });

//   }
// };


exports.adminCreateBooking = async (req, res) => {
  try {

    const {
      bike_id,
      start_datetime,
      end_datetime,
      customer_id,

      customer_name,
      contact_number,
      customer_email,
      customer_location,

      lead_source,
      source_name,

      vehicle_make_model,
      rental_type,
      total_amount: manual_total_amount,
      paid_amount,
      initial_paid_amount,
      deposit_amount,

      reference_partner_share,
      reference_partner_share_given,

      provider_partner_share,
      provider_partner_share_given,

      fuel_quantity,
      account_manager,

      remarks,
      notes,

      payment_method,
      payment_splits,

      // ✅ NEW FIELDS (added)
      fuel_out_liters,
      fuel_in_liters,
      km_in,
      km_out,
      penalty_amount,
      fuel_amount,
      extra_hours,
      challan_amount,
      damage_cost,
      pickup_drop_charges,
      aadhaar_kyc_ref

    } = req.body;

    if (
      (manual_total_amount !== undefined && Number(manual_total_amount) < 0) ||
      (deposit_amount !== undefined && Number(deposit_amount) < 0) ||
      (km_in !== undefined && km_in !== "" && Number(km_in) < 0) ||
      (km_out !== undefined && km_out !== "" && Number(km_out) < 0) ||
      (penalty_amount !== undefined && Number(penalty_amount) < 0) ||
      (fuel_amount !== undefined && Number(fuel_amount) < 0) ||
      (extra_hours !== undefined && Number(extra_hours) < 0) ||
      (challan_amount !== undefined && Number(challan_amount) < 0) ||
      (damage_cost !== undefined && Number(damage_cost) < 0) ||
      (pickup_drop_charges !== undefined && Number(pickup_drop_charges) < 0)
    ) {
      return res.status(400).json({ message: "Monetary amounts cannot be negative" });
    }

    const bike = await Bike.findById(bike_id);

    if (!bike) {
      return res.status(404).json({ message: "Bike not found" });
    }

    if (req.user && (req.user.role === "staff" || req.user.role === "manager")) {
      const userAreaIds = getUserAreaIds(req.user);
      const hasBikeArea = userAreaIds?.some(
        (areaId) => areaId.toString() === bike.area_id?.toString()
      );
      if (!hasBikeArea) {
        return res.status(403).json({ message: "Access denied: You cannot create bookings for bikes in unassigned areas" });
      }
    }

    // const start = new Date(start_datetime);
    // const end = new Date(end_datetime);

    let start_datetime_ist = start_datetime;
    if (!start_datetime.includes("Z") && !start_datetime.includes("+")) {
      start_datetime_ist = `${start_datetime}+05:30`;
    }
    const start = new Date(start_datetime_ist);

    let end_datetime_ist = end_datetime;
    if (!end_datetime.includes("Z") && !end_datetime.includes("+")) {
      end_datetime_ist = `${end_datetime}+05:30`;
    }
    const end = new Date(end_datetime_ist);

    // ✅ Safety check
    if (end <= start) {
      return res.status(400).json({ message: "End date must be after start date" });
    }

    const totalHours = Math.max(
      1,
      Math.ceil((end - start) / (1000 * 60 * 60))
    );

    // let total_amount = 0;


    // const hourlyRate = Number(bike.price_per_hour || 0);
    // const dailyRate = Number(bike.price_per_day || 0);

    // if (totalHours >= 24 && dailyRate > 0) {

    //   const days = Math.floor(totalHours / 24);
    //   const remainingHours = totalHours % 24;

    //   total_amount = days * dailyRate + remainingHours * hourlyRate;

    //   if (remainingHours * hourlyRate > dailyRate) {
    //     total_amount = (days + 1) * dailyRate;
    //   }

    // } else {

    //   total_amount = totalHours * hourlyRate;

    // }

    // ✅ Replaced the old calculation block with this:
    let final_total_amount = 0;

    if (
      manual_total_amount !== undefined &&
      manual_total_amount !== null &&
      manual_total_amount !== ""
    ) {
      final_total_amount = Number(manual_total_amount);
    } else {
      const totalHours = Math.max(
        1,
        Math.ceil((end - start) / (1000 * 60 * 60)),
      );
      const hourlyRate = Number(bike.price_per_hour || 0);
      const dailyRate = Number(bike.price_per_day || 0);

      // if (totalHours >= 24 && dailyRate > 0) {
      //   const days = Math.floor(totalHours / 24);
      //   const remainingHours = totalHours % 24;
      //   final_total_amount = days * dailyRate + remainingHours * hourlyRate;

      const days = Math.floor(totalHours / 24);
      const remainingHours = totalHours % 24;

        // if (remainingHours * hourlyRate > dailyRate) {
        //   final_total_amount = (days + 1) * dailyRate;

        if (days === 0) {
        if (totalHours < 3) {
          final_total_amount = 3 * hourlyRate;
        } else if (totalHours <= 5) {
          final_total_amount = totalHours * hourlyRate;
        } else {
          final_total_amount = dailyRate;

        }
      } else {
        // final_total_amount = totalHours * hourlyRate;
        final_total_amount = days * dailyRate;
        if (remainingHours > 0) {
          if (remainingHours >= 6) {
            final_total_amount += dailyRate;
          } else {
            final_total_amount += Math.min(remainingHours * hourlyRate, dailyRate);
          }
        }
      }
    }

    let parsedSplits = [];
    if (payment_splits) {
      try {
        const rawSplits = typeof payment_splits === "string" ? JSON.parse(payment_splits) : payment_splits;
        if (Array.isArray(rawSplits)) {
          parsedSplits = rawSplits
            .map((s) => ({
              amount: Math.max(0, Number(s.amount) || 0),
              payment_method: s.payment_method || "cash",
            }))
            .filter((s) => s.amount > 0);
        }
      } catch (e) {
        parsedSplits = [];
      }
    }

    const computedInitialPaid = (() => {
      if (parsedSplits.length > 0) {
        return parsedSplits.reduce((sum, s) => sum + s.amount, 0);
      }
      if (paid_amount !== undefined && paid_amount !== "") return Math.max(0, Number(paid_amount) || 0);
      if (initial_paid_amount !== undefined && initial_paid_amount !== "") return Math.max(0, Number(initial_paid_amount) || 0);
      return final_total_amount;
    })();

    const booking = await Booking.create({

      customer_id,
      bike_id,
      area_id: normalizeAreaId(bike?.area_id) || null,

      customer_name,
      contact_number,
      customer_email,
      customer_location,

      lead_source,
      source_name,

      vehicle_make_model,
      rental_type,

      start_datetime: start,
      end_datetime: end,


      total_amount: final_total_amount,

      paid_amount: computedInitialPaid,

      payment_status: (() => {
        if (computedInitialPaid >= final_total_amount) return "paid";
        if (computedInitialPaid > 0) return "partial";
        return "pending";
      })(),

      supports_partial_payments: true,

      payments: (() => {
        if (parsedSplits.length > 0) {
          return parsedSplits.map((s) => ({
            amount: s.amount,
            payment_method: s.payment_method,
            paid_at: new Date(),
            notes: notes || "Split payment on creation",
            recorded_by: req.user?.fullName || req.user?.name || "Admin",
          }));
        }

        if (computedInitialPaid > 0) {
          return [
            {
              amount: computedInitialPaid,
              payment_method: payment_method || "cash",
              paid_at: new Date(),
              notes: notes || "Initial payment on creation",
              recorded_by: req.user?.fullName || req.user?.name || "Admin",
            }
          ];
        }
        return [];
      })(),

      // ✅ SAFE NUMBER CONVERSION
      deposit_amount: Number(deposit_amount) || 0,

      reference_partner_share: Number(reference_partner_share) || 0,
      reference_partner_share_given: reference_partner_share_given || false,

      provider_partner_share: Number(provider_partner_share) || 0,
      provider_partner_share_given: provider_partner_share_given || false,

      fuel_quantity: Number(fuel_quantity) || 0,

      // ✅ NEW FIELDS ADDED
      fuel_out_liters: fuel_out_liters !== undefined && fuel_out_liters !== "" ? Number(fuel_out_liters) : undefined,
      fuel_in_liters: fuel_in_liters !== undefined && fuel_in_liters !== "" ? Number(fuel_in_liters) : undefined,
      km_in: km_in !== undefined && km_in !== "" ? Number(km_in) : undefined,
      km_out: km_out !== undefined && km_out !== "" ? Number(km_out) : undefined,

      penalty_amount: Number(penalty_amount) || 0,
      fuel_amount: Number(fuel_amount) || 0,
      extra_hours: Number(extra_hours) || 0,
      challan_amount: Number(challan_amount) || 0,
      damage_cost: Number(damage_cost) || 0,
      pickup_drop_charges: Number(pickup_drop_charges) || 0,


     booking_source: "admin",   // ✅ add this back


      account_manager,

      remarks,
      notes,

      payment_method,
      payment_splits,
      aadhaar_kyc_ref: aadhaar_kyc_ref || null,

      status: "confirmed",
      updated_by_admin: true,

    });

    if (aadhaar_kyc_ref) {
      try {
        await KycVerification.updateOne(
          { $or: [{ transaction_id: aadhaar_kyc_ref }, { request_id: aadhaar_kyc_ref }] },
          { $set: { booking_id: booking._id, customer_id: customer_id } }
        );
      } catch (kycLinkErr) {
        console.warn("Failed to link KYC verification to booking:", kycLinkErr.message);
      }
    }

    // 🔒 AUTO-SYNC: Mark assigned bike as booked on admin booking creation
    if (bike_id) {
      try {
        await Bike.findByIdAndUpdate(bike_id, { status: "booked" });
      } catch (bikeSyncErr) {
        console.warn("Failed to sync bike status on admin booking creation:", bikeSyncErr.message);
      }
    }

    res.status(201).json(booking);

  } catch (error) {

    console.error("Booking Error:", error);

    res.status(500).json({
      message: "Server error creating booking",
    });

  }
};




/**
 * GET ALL BOOKINGS (ADMIN)
 */
// exports.getAllBookings = async (req, res) => {
//   try {
//     const bookings = await Booking.find()
//       .populate("customer_id", "name phone email")
//       .populate("bike_id", "model number_plate")
//       .sort({ createdAt: -1 });

//     const formatted = bookings.map((b) => ({
//       ...b.toObject(),
//       customers: b.customer_id,
//       bikes: b.bike_id,
//     }));

//     res.json(formatted);
//   } catch (err) {
//     res.status(500).json({ message: err.message });
//   }
// };

exports.getAllBookings = async (req, res) => {
  try {
    const andConditions = [];

    if (req.query.status && req.query.status !== "all") {
      andConditions.push({ status: req.query.status });
    }

    const areaScope = req.user ? getAreaScope(req) : null;

    if (areaScope && areaScope.length > 0) {
      const areaCondition = await buildBookingAreaCondition(areaScope);
      if (areaCondition) {
        andConditions.push(areaCondition);
      }
    } else if (req.user && req.user.role === "investor") {
      const escapeRegex = (text) => (text ? text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") : "");
      const nameRegex = new RegExp(`^${escapeRegex(req.user.fullName)}$`, "i");
      const emailRegex = new RegExp(`^${escapeRegex(req.user.email)}$`, "i");
      const investorBikes = await Bike.find({
        $or: [
          { bike_owner: { $regex: nameRegex } },
          { bike_owner: { $regex: emailRegex } },
        ],
      }).select("_id").lean();
      andConditions.push({ bike_id: { $in: investorBikes.map((b) => b._id) } });
    }

    // Server-side search filter (matches customer, phone, vehicle, number plate, or booking ID/suffix)
    if (req.query.search && typeof req.query.search === "string" && req.query.search.trim() !== "") {
      const trimmedSearch = req.query.search.trim();
      const escapedSearch = trimmedSearch.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const searchRegex = new RegExp(escapedSearch, "i");

      const matchedBikes = await Bike.find({
        $or: [
          { number_plate: { $regex: searchRegex } },
          { model: { $regex: searchRegex } },
          { bike_name: { $regex: searchRegex } },
        ],
      }).select("_id").lean();

      const searchConditions = [
        { customer_name: { $regex: searchRegex } },
        { contact_number: { $regex: searchRegex } },
        { vehicle_make_model: { $regex: searchRegex } },
      ];

      if (matchedBikes.length > 0) {
        searchConditions.push({ bike_id: { $in: matchedBikes.map((b) => b._id) } });
      }

      if (/^[0-9a-fA-F]{24}$/.test(trimmedSearch)) {
        searchConditions.push({ _id: trimmedSearch });
      } else if (/^[0-9a-fA-F]{4,23}$/.test(trimmedSearch)) {
        searchConditions.push({
          $expr: {
            $regexMatch: {
              input: { $toString: "$_id" },
              regex: `${escapedSearch}$`,
              options: "i",
            },
          },
        });
      }

      andConditions.push({ $or: searchConditions });
    }

    const baseFilter = andConditions.length > 0 ? { $and: [...andConditions] } : {};

    const isNewCond = {
      $or: [
        { is_extension: true },
        { has_extension: true },
        { createdAt: { $gte: NEW_FLOW_CUTOFF } },
      ],
    };

    const totalDueExpr = {
      $cond: [
        { $eq: ["$is_extension", true] },
        { $ifNull: ["$total_amount", 0] },
        { $add: [{ $ifNull: ["$total_amount", 0] }, { $ifNull: ["$extended_amount", 0] }] },
      ],
    };

    const pendingDueFilterParts = [
      isNewCond,
      { status: { $ne: "cancelled" } },
      { payment_status: { $ne: "paid" } },
      { $expr: { $gt: [totalDueExpr, { $ifNull: ["$paid_amount", 0] }] } },
    ];

    const paymentFilter = req.query.paymentFilter;
    const filterParts = [...andConditions];
    if (paymentFilter === "pending_due") {
      filterParts.push(...pendingDueFilterParts);
    } else if (paymentFilter === "partial") {
      filterParts.push(isNewCond, {
        $or: [
          { payment_status: "partial" },
          {
            $and: [
              { payment_status: { $ne: "paid" } },
              {
                $expr: {
                  $and: [
                    { $gt: [{ $ifNull: ["$paid_amount", 0] }, 0] },
                    { $gt: [totalDueExpr, { $ifNull: ["$paid_amount", 0] }] },
                  ],
                },
              },
            ],
          },
        ],
      });
    } else if (paymentFilter === "paid") {
      filterParts.push({
        $or: [
          { payment_status: "paid" },
          {
            $and: [
              isNewCond,
              {
                $expr: {
                  $and: [
                    { $gt: [{ $ifNull: ["$paid_amount", 0] }, 0] },
                    { $lte: [totalDueExpr, { $ifNull: ["$paid_amount", 0] }] },
                  ],
                },
              },
            ],
          },
        ],
      });
    }

    const filter = filterParts.length > 0 ? { $and: filterParts } : {};
    const pendingDuesFilter = { $and: [...andConditions, ...pendingDueFilterParts] };

    const isInvestor = req.user && req.user.role === "investor";
    const isPaginated = req.query.page !== undefined || req.query.limit !== undefined;
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.max(1, parseInt(req.query.limit) || 25);
    const skip = (page - 1) * limit;

    let query = Booking.find(filter)
      .select("-customer_license_files -customer_id_proof_files")
      .populate("area_id", "name city")
      .populate("customer_id", isInvestor ? "" : "name phone email aadhaar_image_url license_image_url aadhaar_kyc pan_kyc dl_kyc signed_agreements")
      .populate({
        path: "bike_id",
        select: "bike_name model number_plate bike_owner area_id",
        populate: { path: "area_id", select: "name city" },
      })
      .populate({
        path: "cluster_id",
        select: "name area_id",
        populate: { path: "area_id", select: "name city" },
      })
      .populate({
        path: "parent_booking_id",
        select: "_id customer_name contact_number total_amount deposit_amount start_datetime end_datetime status is_extension has_extension parent_booking_id extension_booking_id deposit_held_in paid_amount payment_status payments vehicle_make_model",
      })
      .populate({
        path: "extension_booking_id",
        select: "_id customer_name contact_number total_amount start_datetime end_datetime status is_extension has_extension parent_booking_id extension_booking_id deposit_held_in paid_amount payment_status payments vehicle_make_model",
      })
      .populate({
        path: "deposit_held_in",
        select: "_id customer_name contact_number total_amount deposit_amount start_datetime end_datetime status is_extension has_extension parent_booking_id extension_booking_id deposit_held_in paid_amount payment_status payments vehicle_make_model",
      })
      .sort({ createdAt: -1 });

    if (isPaginated) {
      query = query.skip(skip).limit(limit);
    }

    const [bookings, totalCount, pendingDuesCount] = await Promise.all([
      query.lean(),
      isPaginated ? Booking.countDocuments(filter) : Promise.resolve(0),
      isPaginated ? Booking.countDocuments(pendingDuesFilter) : Promise.resolve(0),
    ]);

    const formatted = bookings.map((b) => {
      if (isInvestor) {
        delete b.customer_name;
        delete b.contact_number;
        delete b.customer_email;
        delete b.customer_location;
        delete b.customer_id;
        delete b.customer_license_files;
        delete b.customer_id_proof_files;
        delete b.payment_screenshot;
        delete b.deposit_return_screenshot;
        delete b.remarks;
        delete b.aadhaar_kyc_ref;
        delete b.esign;
      }

      const fin = getBookingFinancials(b);

      return {
        ...b,
        vehicle_make_model: (
          b.bike_id
            ? (b.bike_id.bike_name || b.bike_id.model || b.vehicle_make_model || "Bike")
            : (b.vehicle_make_model || "Bike")
        ).replace(/^undefined\s*/i, "").trim(),
        customers: isInvestor ? null : b.customer_id,
        bikes: b.bike_id,
        totalDue: fin.totalDue,
        paid_amount: fin.paidAmount,
        pending_amount: fin.pendingAmount,
        supports_partial_payments: fin.isNew,
        start_datetime_display: b.start_datetime ? istDateTimeFormatter.format(new Date(b.start_datetime)) : "",
        end_datetime_display: b.end_datetime ? istDateTimeFormatter.format(new Date(b.end_datetime)) : "",
      };
    });

    if (isPaginated) {
      return res.json({
        bookings: formatted,
        totalCount,
        totalPages: Math.ceil(totalCount / limit) || 1,
        currentPage: page,
        pendingDuesCount,
      });
    }

    res.json(formatted);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

/**
 * GET FULL EXTENSION CHAIN FOR A BOOKING (supports multi-hop across pages)
 */
exports.getBookingChain = async (req, res) => {
  try {
    const target = await Booking.findById(req.params.id).select("_id deposit_held_in parent_booking_id").lean();
    if (!target) {
      return res.status(404).json({ message: "Booking not found" });
    }

    let rootId = target.deposit_held_in || null;
    if (!rootId) {
      let cur = target;
      const seen = new Set([String(cur._id)]);
      while (cur && cur.parent_booking_id) {
        const pId = String(cur.parent_booking_id);
        if (seen.has(pId)) break;
        seen.add(pId);
        const parent = await Booking.findById(pId).select("_id deposit_held_in parent_booking_id").lean();
        if (!parent) {
          rootId = pId;
          break;
        }
        cur = parent;
        if (parent.deposit_held_in) {
          rootId = parent.deposit_held_in;
          break;
        }
      }
      if (!rootId) rootId = cur._id;
    }

    const chainDocs = await Booking.find({
      $or: [
        { _id: rootId },
        { deposit_held_in: rootId },
        { parent_booking_id: rootId },
      ],
    })
      .select("-customer_license_files -customer_id_proof_files")
      .populate("area_id", "name city")
      .populate("customer_id", "name phone email")
      .populate({
        path: "bike_id",
        select: "bike_name model number_plate bike_owner area_id",
        populate: { path: "area_id", select: "name city" },
      })
      .populate({
        path: "cluster_id",
        select: "name area_id",
        populate: { path: "area_id", select: "name city" },
      })
      .sort({ start_datetime: 1, createdAt: 1 })
      .lean();

    const formatted = chainDocs.map((b) => {
      const fin = getBookingFinancials(b);
      return {
        ...b,
        customers: b.customer_id,
        bikes: b.bike_id,
        totalDue: fin.totalDue,
        paid_amount: fin.paidAmount,
        pending_amount: fin.pendingAmount,
        supports_partial_payments: fin.isNew,
      };
    });

    res.json(formatted);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

/**
 * GET SINGLE BOOKING
 */
exports.getBookingById = async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id)
      .populate("area_id", "name city")
      .populate("customer_id", "name phone email aadhaar_image_url license_image_url aadhaar_kyc pan_kyc dl_kyc signed_agreements")
      // .populate("bike_id", "model number_plate");
      .populate({
        path: "bike_id",
        select: "model number_plate area_id",
        populate: { path: "area_id", select: "name city" },
      })
      .populate({
        path: "cluster_id",
        select: "name area_id",
        populate: { path: "area_id", select: "name city" },
      })
      .populate({
        path: "parent_booking_id",
        select: "_id customer_name contact_number total_amount deposit_amount start_datetime end_datetime status is_extension has_extension parent_booking_id extension_booking_id deposit_held_in paid_amount payment_status payments vehicle_make_model",
      })
      .populate({
        path: "extension_booking_id",
        select: "_id customer_name contact_number total_amount start_datetime end_datetime status is_extension has_extension parent_booking_id extension_booking_id deposit_held_in paid_amount payment_status payments vehicle_make_model",
      })
      .populate({
        path: "deposit_held_in",
        select: "_id customer_name contact_number total_amount deposit_amount start_datetime end_datetime status is_extension has_extension parent_booking_id extension_booking_id deposit_held_in paid_amount payment_status payments vehicle_make_model",
      });

    if (!booking) {
      return res.status(404).json({ message: "Booking not found" });
    }

    if (req.user && req.user.role === "staff") {
      const hasAccess = await checkBookingAreaAccess(booking, req.user);
      if (!hasAccess) {
        return res.status(403).json({ message: "Access denied: You do not have access to this area's bookings" });
      }
    }

    const bObj = booking.toObject();
    const fin = getBookingFinancials(bObj);

    bObj.vehicle_make_model = (
      booking.bike_id
        ? (booking.bike_id.bike_name || booking.bike_id.model || bObj.vehicle_make_model || "Bike")
        : (bObj.vehicle_make_model || "Bike")
    ).replace(/^undefined\s*/i, "").trim();
    res.json({
      ...bObj,
      customers: booking.customer_id,
      bikes: booking.bike_id,
      totalDue: fin.totalDue,
      paid_amount: fin.paidAmount,
      pending_amount: fin.pendingAmount,
      supports_partial_payments: fin.isNew,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

/**
 * UPDATE BOOKING (ADMIN CAN EDIT DETAILS)
 */
// exports.updateBooking = async (req, res) => {
//   try {
//     const booking = await Booking.findById(req.params.id);

//     if (!booking) {
//       return res.status(404).json({ message: "Booking not found" });
//     }

//     const { start_datetime, end_datetime, total_amount, notes } = req.body;

//     if (start_datetime !== undefined) booking.start_datetime = start_datetime;

//     if (end_datetime !== undefined) booking.end_datetime = end_datetime;

//     if (total_amount !== undefined) booking.total_amount = total_amount;

//     if (notes !== undefined) booking.notes = notes;

//     booking.updated_by_admin = true;

//     await booking.save();

//     res.json({
//       message: "Booking updated successfully",
//       booking,
//     });
//   } catch (err) {
//     res.status(500).json({ message: err.message });
//   }
// };


exports.updateBooking = async (req, res) => {
  try {
    console.log("BODY:", req.body);   // ✅ debug
    console.log("FILE:", req.file);   // ✅ debug

    const booking = await Booking.findById(req.params.id);
    if (!booking) {
      return res.status(404).json({ message: "Booking not found" });
    }
    if (
      booking.status === "completed" &&
      (!req.user || (req.user.role !== "admin" && req.user.role !== "super_admin"))
    ) {
      return res.status(403).json({
        message: "Access denied: Only admins can edit completed bookings",
      });
    }
    if (req.user && req.user.role === "staff") {
      const hasAccess = await checkBookingAreaAccess(booking, req.user);
      if (!hasAccess) {
        return res.status(403).json({ message: "Access denied: You do not have access to this area's bookings" });
      }
      // if (req.body.bike_id) {
      if (req.body && req.body.bike_id) {
        const bike = await Bike.findById(req.body.bike_id);
        if (bike) {
          const hasBikeArea = req.user.assigned_areas.some(
            (area) => (area._id?.toString() || area.toString()) === bike.area_id?.toString()
          );
          if (!hasBikeArea) {
            return res.status(403).json({ message: "Access denied: Target bike is in an unassigned area" });
          }
        }
      }
    }

    const body = req.body || {}; // ✅ SAFE FIX

    // Guard against completing or cancelling parent booking while active child extension exists
    if (body.status && body.status !== booking.status && (body.status === "completed" || body.status === "cancelled") && booking.has_extension) {
      const activeChild = await Booking.findOne({
        parent_booking_id: booking._id,
        status: { $nin: ["completed", "cancelled"] },
      });
      if (activeChild) {
        return res.status(400).json({
          message: `Cannot ${body.status} a booking with an active extension. Please ${body.status} the extension booking instead.`,
        });
      }
    }

    const isNegativeOrInvalid = (val) =>
      val !== undefined && val !== null && val !== "" && (isNaN(Number(val)) || Number(val) < 0);

    if (
      isNegativeOrInvalid(body.total_amount) ||
      isNegativeOrInvalid(body.deposit_amount) ||
      isNegativeOrInvalid(body.penalty_amount) ||
      isNegativeOrInvalid(body.km_in) ||
      isNegativeOrInvalid(body.km_out) ||
      isNegativeOrInvalid(body.fuel_out_liters) ||
      isNegativeOrInvalid(body.fuel_in_liters) ||
      isNegativeOrInvalid(body.fuel_amount) ||
      isNegativeOrInvalid(body.extra_hours) ||
      isNegativeOrInvalid(body.challan_amount) ||
      isNegativeOrInvalid(body.damage_cost) ||
      isNegativeOrInvalid(body.pickup_drop_charges) ||
      isNegativeOrInvalid(body.deposit_refund_amount)
    ) {
      return res.status(400).json({ message: "Numeric and monetary amounts must be valid non-negative numbers" });
    }

    const parseOptionalNullableNumber = (val) => {
      if (val === undefined) return undefined;
      if (val === null || val === "") return null;
      return Number(val);
    };

    const parseOptionalCharge = (val) => {
      if (val === undefined) return undefined;
      if (val === null || val === "") return 0;
      return Number(val);
    };

    const updateData = {
      ...body,

      fuel_out_liters: parseOptionalNullableNumber(body.fuel_out_liters),

      fuel_in_liters: parseOptionalNullableNumber(body.fuel_in_liters),

      km_in: parseOptionalNullableNumber(body.km_in),

      km_out: parseOptionalNullableNumber(body.km_out),

      penalty_amount: parseOptionalCharge(body.penalty_amount),

      fuel_amount: parseOptionalCharge(body.fuel_amount),

      extra_hours: parseOptionalCharge(body.extra_hours),

      challan_amount: parseOptionalCharge(body.challan_amount),

      damage_cost: parseOptionalCharge(body.damage_cost),

      pickup_drop_charges: parseOptionalCharge(body.pickup_drop_charges),
      deposit_refund_amount: parseOptionalNullableNumber(body.deposit_refund_amount),
      deposit_return_method:
        body.deposit_return_method !== undefined
          ? (["cash", "online", "upi", "bank_transfer", ""].includes(
              String(body.deposit_return_method).toLowerCase()
            )
              ? String(body.deposit_return_method).toLowerCase()
              : "")
          : undefined,
      updated_by_admin: true,
    };

    Object.keys(updateData).forEach((k) => {
      if (updateData[k] === undefined) {
        delete updateData[k];
      }
    });
    delete updateData.area_id;

    // ✅ IMAGE SAVE (Deposit Return Screenshot with legacy payment_screenshot fallback)
    const depositReturnFile = req.files?.deposit_return_screenshot?.[0];
    const legacyPaymentFile = req.files?.payment_screenshot?.[0] || req.file;
    if (depositReturnFile) {
      updateData.deposit_return_screenshot = stripCloudinarySignature(depositReturnFile.path);
    } else if (legacyPaymentFile) {
      const strippedPath = stripCloudinarySignature(legacyPaymentFile.path);
      updateData.deposit_return_screenshot = strippedPath;
      updateData.payment_screenshot = strippedPath;
    }

    const oldBikeId = booking.bike_id ? booking.bike_id.toString() : null;
    const newBikeId = updateData.bike_id ? updateData.bike_id.toString() : null;
    const oldStatus = booking.status;
    const newStatus = updateData.status;

    if (newStatus && newStatus !== oldStatus) {
      if (newStatus === "active" && oldStatus !== "active" && !booking.is_extension) {
        if (booking.esign?.status !== "completed") {
          return res.status(400).json({
            message: "Customer must complete Rental Agreement eSign before starting the rental.",
            code: "ESIGN_REQUIRED",
          });
        }
      }
      if (newStatus === "active" && !booking.activated_at) {
        updateData.activated_at = new Date();
      } else if (newStatus === "completed" && !booking.completed_at) {
        updateData.completed_at = new Date();
      }
    }

    if (newBikeId && (newBikeId !== oldBikeId || !updateData.vehicle_make_model)) {
      const targetBike = await Bike.findById(newBikeId).select("bike_name model area_id").lean();
      if (targetBike) {
        updateData.vehicle_make_model = (
          targetBike.bike_name || targetBike.model || "Bike"
        ).replace(/^undefined\s*/i, "").trim();
        if (
          (newBikeId !== oldBikeId && (oldStatus === "pending" || oldStatus === "confirmed")) ||
          !booking.area_id
        ) {
          updateData.area_id = normalizeAreaId(targetBike.area_id) || booking.area_id || null;
        }
      }
    }

    // const booking = await Booking.findByIdAndUpdate(
    const updatedBooking = await Booking.findByIdAndUpdate(
      req.params.id,
      { $set: updateData },
      {
        new: true,
        runValidators: false,
      }
    );

    // Sync bike statuses based on changes
    if (newBikeId && newBikeId !== oldBikeId) {
      if (oldBikeId && oldStatus !== "completed") {
        await Bike.findByIdAndUpdate(oldBikeId, { status: "available" });
      }
      if (newBikeId) {
        const currentStatus = newStatus || oldStatus;
        if (currentStatus === "confirmed" || currentStatus === "active") {
          await Bike.findByIdAndUpdate(newBikeId, { status: "booked" });
        }
      }
    } else if (newStatus && newStatus !== oldStatus) {
      const bikeToUpdate = newBikeId || oldBikeId;
      if (bikeToUpdate) {
        if (newStatus === "completed" || newStatus === "cancelled") {
          // If this is a child extension being completed, complete any parent bookings in the chain
          if (newStatus === "completed" && booking.parent_booking_id) {
            let currentParentId = booking.parent_booking_id;
            while (currentParentId) {
              const parent = await Booking.findById(currentParentId);
              if (parent && parent.status !== "completed") {
                parent.status = "completed";
                if (!parent.completed_at) parent.completed_at = new Date();
                await parent.save();
                currentParentId = parent.parent_booking_id;
              } else {
                break;
              }
            }
          }

          // If a child extension is cancelled, revert the parent booking back to "active"
          if (newStatus === "cancelled" && booking.parent_booking_id) {
            const parent = await Booking.findById(booking.parent_booking_id);
            if (parent && parent.status === "extended") {
              parent.has_extension = false;
              parent.extension_booking_id = null;
              parent.status = "active";
              await parent.save();
            }
          }

          // Check if any active booking remains for this bike
          const activeRemaining = await Booking.exists({
            bike_id: bikeToUpdate,
            _id: { $ne: booking._id },
            status: { $in: ["active", "confirmed", "extended"] },
          });

          if (!activeRemaining) {
            await Bike.findByIdAndUpdate(bikeToUpdate, { status: "available" });
          }
        } else if (newStatus === "confirmed" || newStatus === "active" || newStatus === "extended") {
          await Bike.findByIdAndUpdate(bikeToUpdate, { status: "booked" });
        }
      }
    }

    await logAudit({
      action: "UPDATE_BOOKING",
      severity: "info",
      performed_by: req.user?._id || req.user?.id,
      user_email: req.user?.email,
      ip_address: getClientIp(req),
      target_id: booking._id,
      target_name: booking.customer_name,
      details: {
        updated_keys: Object.keys(body),
        previous_total: booking.total_amount,
        new_total: updatedBooking.total_amount,
        previous_status: oldStatus,
        new_status: newStatus || oldStatus,
      },
    });

    res.status(200).json(updatedBooking);
  } catch (error) {
    console.error("Update Booking Error:", error);
    res.status(500).json({ message: error.message });
  }
};


// exports.updateBooking = async (req, res) => {
//   try {

//     let updateData = { ...req.body };

//     // ✅ Convert numeric fields safely
//     const numberFields = [
//       "fuel_out_liters",
//       "fuel_in_liters",
//       "penalty_amount",
//       "challan_amount",
//       "damage_cost",
//       "deposit_amount",
//       "reference_partner_share",
//       "provider_partner_share",
//       "fuel_quantity"
//     ];

//     numberFields.forEach((field) => {
//       if (req.body[field] !== undefined) {
//         updateData[field] = Number(req.body[field]);
//       }
//     });

//     const booking = await Booking.findByIdAndUpdate(
//       req.params.id,
//       { $set: updateData },
//       {
//         new: true,
//         runValidators: false
//       }
//     );

//     res.status(200).json(booking);

//   } catch (error) {
//     console.error("Update Booking Error:", error);
//     res.status(500).json({ message: error.message });
//   }
// };



/**
 * UPDATE BOOKING STATUS (FAST ADMIN ACTION)
 */
exports.updateBookingStatus = async (req, res) => {
  try {
    const { status } = req.body;

    const allowedStatus = [
      "pending",
      "confirmed",
      "active",
      "completed",
      "cancelled",
    ];

    if (!allowedStatus.includes(status)) {
      return res.status(400).json({ message: "Invalid status" });
    }

    // const booking = await Booking.findByIdAndUpdate(
    const booking = await Booking.findById(req.params.id);
    if (!booking) {
      return res.status(404).json({ message: "Booking not found" });
    }
    if (
      booking.status === "completed" &&
      (!req.user || (req.user.role !== "admin" && req.user.role !== "super_admin"))
    ) {
      return res.status(403).json({
        message: "Access denied: Only admins can edit completed bookings",
      });
    }
    if (req.user && req.user.role === "staff") {
      const hasAccess = await checkBookingAreaAccess(booking, req.user);
      if (!hasAccess) {
        return res.status(403).json({ message: "Access denied: You do not have access to this area's bookings" });
      }
    }
    // Prevent completing or cancelling a parent booking while an active child extension exists
    if ((status === "completed" || status === "cancelled") && booking.has_extension) {
      const activeChild = await Booking.findOne({
        parent_booking_id: booking._id,
        status: { $nin: ["completed", "cancelled"] },
      });
      if (activeChild) {
        return res.status(400).json({
          message: `Cannot ${status} a booking with an active extension. Please ${status} the extension booking instead.`,
        });
      }
    }

    if (status === "active" && booking.status !== "active" && !booking.is_extension) {
      if (booking.esign?.status !== "completed") {
        return res.status(400).json({
          message: "Customer must complete Rental Agreement eSign before starting the rental.",
          code: "ESIGN_REQUIRED",
        });
      }
    }

    const statusUpdatePayload = { status, updated_by_admin: true };
    if (status === "active" && !booking.activated_at) {
      statusUpdatePayload.activated_at = new Date();
    } else if (status === "completed" && !booking.completed_at) {
      statusUpdatePayload.completed_at = new Date();
    }

    const updatedBooking = await Booking.findByIdAndUpdate(
      req.params.id,
      statusUpdatePayload,
      { new: true },
    );

    // If the status is completed or cancelled, handle bike availability & linked extensions
    if (status === "completed" || status === "cancelled") {
      // If completing a child extension, mark parent bookings in chain as completed
      if (status === "completed" && booking.parent_booking_id) {
        let currentParentId = booking.parent_booking_id;
        while (currentParentId) {
          const parent = await Booking.findById(currentParentId);
          if (parent && parent.status !== "completed") {
            parent.status = "completed";
            if (!parent.completed_at) parent.completed_at = new Date();
            await parent.save();
            currentParentId = parent.parent_booking_id;
          } else {
            break;
          }
        }
      }

      // If cancelling a child extension, revert parent booking back to active
      if (status === "cancelled" && booking.parent_booking_id) {
        const parent = await Booking.findById(booking.parent_booking_id);
        if (parent && parent.status === "extended") {
          parent.has_extension = false;
          parent.extension_booking_id = null;
          parent.status = "active";
          await parent.save();
        }
      }

      if (booking.bike_id) {
        const activeRemaining = await Booking.exists({
          bike_id: booking.bike_id,
          _id: { $ne: booking._id },
          status: { $in: ["active", "confirmed", "extended"] },
        });

        if (!activeRemaining) {
          await Bike.findByIdAndUpdate(booking.bike_id, { status: "available" });
        }
      }
    } else if (status === "active" || status === "confirmed" || status === "extended") {
      // If active, confirmed, or extended, ensure the bike status is "booked"
      if (booking.bike_id) {
        await Bike.findByIdAndUpdate(booking.bike_id, { status: "booked" });
      }
    }

    await logAudit({
      action: status === "cancelled" ? "CANCEL_BOOKING" : "UPDATE_BOOKING_STATUS",
      severity: status === "cancelled" ? "warning" : "info",
      performed_by: req.user?._id || req.user?.id,
      user_email: req.user?.email,
      ip_address: getClientIp(req),
      target_id: booking._id,
      target_name: booking.customer_name,
      details: {
        previous_status: booking.status,
        new_status: status,
      },
    });

    res.json({
      message: "Booking status updated",
      booking: updatedBooking,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

/**
 * DELETE / CANCEL BOOKING
 */
exports.deleteBooking = async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id);

    if (!booking) {
      return res.status(404).json({ message: "Booking not found" });
    }

    await booking.deleteOne();

    // If deleting a child extension, revert parent booking back to active
    if (booking.parent_booking_id) {
      const parent = await Booking.findById(booking.parent_booking_id);
      if (parent && parent.status === "extended") {
        parent.has_extension = false;
        parent.extension_booking_id = null;
        parent.status = "active";
        await parent.save();
      }
    }

    if (booking.bike_id) {
      const activeRemaining = await Booking.exists({
        bike_id: booking.bike_id,
        _id: { $ne: booking._id },
        status: { $in: ["active", "confirmed", "extended"] },
      });
      if (!activeRemaining) {
        await Bike.findByIdAndUpdate(booking.bike_id, { status: "available" });
      }
    }

    await logAudit({
      action: "DELETE_BOOKING",
      severity: "critical",
      performed_by: req.user?._id || req.user?.id,
      user_email: req.user?.email,
      ip_address: getClientIp(req),
      target_id: booking._id,
      target_name: booking.customer_name,
      details: {
        booking_status: booking.status,
        total_amount: booking.total_amount,
        contact_number: booking.contact_number,
      },
    });

    res.json({ message: "Booking deleted successfully" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.extendBooking = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      new_end_datetime,
      extra_amount,
      payment_status,
      payment_method,
      payment_splits,
      notes,
    } = req.body;

    const booking = await Booking.findById(id);

    if (!booking) {
      return res.status(404).json({ message: "Booking not found" });
    }

    if (req.user && req.user.role === "staff") {
      const hasAccess = await checkBookingAreaAccess(booking, req.user);
      if (!hasAccess) {
        return res.status(403).json({ message: "Access denied: You do not have access to this area's bookings" });
      }
    }

    // 🚨 Allow extend only if active
    if (booking.status !== "active") {
      if (booking.status === "extended" || booking.has_extension) {
        return res.status(400).json({
          message: "This booking has already been extended. Please extend the active child extension booking instead.",
        });
      }
      return res.status(400).json({
        message: "Only active bookings can be extended",
      });
    }

    const extraNum = Number(extra_amount || 0);
    if (isNaN(extraNum) || extraNum < 0) {
      return res.status(400).json({ message: "Extra amount cannot be negative" });
    }

    const newEnd = new Date(new_end_datetime);
    const oldEnd = booking.end_datetime;

    if (!new_end_datetime || isNaN(newEnd.getTime()) || newEnd <= new Date(oldEnd)) {
      return res.status(400).json({
        message: "New end date must be valid and after the current end date",
      });
    }

    // 🚨 Check bike availability conflict between [oldEnd, newEnd] (if bike is assigned)
    if (booking.bike_id) {
      const conflict = await Booking.findOne({
        bike_id: booking.bike_id,
        status: {
          $nin: ["cancelled", "completed"],
        },
        _id: { $ne: booking._id },
        start_datetime: {
          $lt: newEnd,
        },
        end_datetime: {
          $gt: oldEnd,
        },
      });

      if (conflict) {
        return res.status(400).json({
          message: "Bike already booked in extended time",
          bookedFrom: conflict.start_datetime,
          bookedTo: conflict.end_datetime,
        });
      }
    }

    // ⭐ LINKED EXTENSION (PARENT-CHILD MODEL)
    // Deposit carryover: reference root deposit holder
    const rootDepositHeldIn = booking.deposit_held_in || booking._id;
    const isPaidUpfront = payment_status === "paid";
    const paymentMethodChoice = payment_method || booking.payment_method || "cash";
    const recordedBy = req.user?.fullName || req.user?.name || req.user?.email || "Admin";

    const extensionAreaId = await resolveBookingAreaId(booking);

    // 1. Create brand-new child booking document
    const childBooking = new Booking({
      customer_id: booking.customer_id,
      bike_id: booking.bike_id,
      cluster_id: booking.cluster_id || null,
      area_id: extensionAreaId || null,
      customer_name: booking.customer_name,
      contact_number: booking.contact_number,
      customer_email: booking.customer_email,
      customer_location: booking.customer_location,
      lead_source: booking.lead_source || "other",
      source_name: booking.source_name || "direct",
      vehicle_make_model: booking.vehicle_make_model,
      rental_type: booking.rental_type || "daily",
      start_datetime: oldEnd,
      end_datetime: newEnd,
      total_amount: extraNum,
      deposit_amount: 0,
      deposit_held_in: rootDepositHeldIn,
      reference_partner_share: 0,
      provider_partner_share: 0,
      fuel_quantity: booking.fuel_quantity || 0,
      account_manager: booking.account_manager || "system",
      customer_license_files: booking.customer_license_files || [],
      customer_id_proof_files: booking.customer_id_proof_files || [],
      remarks: notes || `Extension of booking #${booking._id.toString().slice(-6)}`,
      payment_method: paymentMethodChoice,
      payment_status: isPaidUpfront ? "paid" : "pending",
      paid_amount: isPaidUpfront ? extraNum : 0,
      supports_partial_payments: true,
      payments: isPaidUpfront && extraNum > 0 ? [
        {
          amount: extraNum,
          payment_method: paymentMethodChoice,
          paid_at: new Date(),
          notes: "Extension fee paid upfront",
          recorded_by: recordedBy,
        }
      ] : [],
      fuel_out_liters: booking.fuel_out_liters,
      booking_source: "admin",
      status: "active",
      parent_booking_id: booking._id,
      is_extension: true,
      has_extension: false,
      updated_by_admin: true,
    });

    await childBooking.save();

    // 2. Freeze Parent Booking without mutating its original dates or base rental amount
    booking.has_extension = true;
    booking.extension_booking_id = childBooking._id;
    booking.status = "extended";
    booking.updated_by_admin = true;
    await booking.save();

    await logAudit({
      action: "EXTEND_BOOKING",
      severity: "info",
      performed_by: req.user?._id || req.user?.id,
      user_email: req.user?.email,
      ip_address: getClientIp(req),
      target_id: childBooking._id,
      target_name: childBooking.customer_name,
      details: {
        parent_booking_id: booking._id,
        extension_booking_id: childBooking._id,
        start_datetime: oldEnd,
        end_datetime: newEnd,
        extra_amount: extraNum,
        payment_status: childBooking.payment_status,
      },
    });

    const populatedChild = await Booking.findById(childBooking._id)
      .populate("area_id", "name city")
      .populate("customer_id", "name phone email")
      .populate({
        path: "bike_id",
        select: "bike_name model number_plate bike_owner area_id",
        populate: { path: "area_id", select: "name city" },
      })
      .populate("cluster_id")
      .populate("parent_booking_id", "_id customer_name total_amount deposit_amount start_datetime end_datetime status")
      .populate("deposit_held_in", "_id customer_name deposit_amount status");

    const fin = getBookingFinancials(populatedChild.toObject());

    res.json({
      message: "Booking extended successfully as a new linked extension",
      booking: {
        ...populatedChild.toObject(),
        totalDue: fin.totalDue,
        paid_amount: fin.paidAmount,
        pending_amount: fin.pendingAmount,
        supports_partial_payments: fin.isNew,
      },
      parentBooking: booking,
    });
  } catch (error) {
    res.status(500).json({
      message: error.message,
    });
  }
};

exports.assignBikeToBooking = async (req, res) => {
  try {
    const { bike_id } = req.body;

    const booking = await Booking.findById(req.params.id);
    if (!booking) return res.status(404).json({ message: "Booking not found" });

    if (req.user && req.user.role === "staff") {
      const hasAccess = await checkBookingAreaAccess(booking, req.user);
      if (!hasAccess) {
        return res.status(403).json({ message: "Access denied: You do not have access to this area's bookings" });
      }

      const bike = await Bike.findById(bike_id);
      if (bike) {
        const hasBikeArea = req.user.assigned_areas.some(
          (area) => (area._id?.toString() || area.toString()) === bike.area_id?.toString()
        );
        if (!hasBikeArea) {
          return res.status(403).json({ message: "Access denied: Target bike is in an unassigned area" });
        }
      }
    }

    const bike = await Bike.findById(bike_id);
    if (!bike) return res.status(404).json({ message: "Bike not found" });
    if (bike.status !== "available") {
      return res.status(400).json({ message: "Bike is not available" });
    }

    // Assign bike, confirm booking, mark bike as booked
    booking.bike_id = bike_id;
    if (!booking.area_id && bike.area_id) {
      booking.area_id = normalizeAreaId(bike.area_id);
    }
    booking.vehicle_make_model = (bike.bike_name && bike.model && bike.bike_name !== bike.model ? `${bike.bike_name} ${bike.model}` : (bike.bike_name || bike.model || "Bike")).replace(/^undefined\s*/i, "").trim();
    booking.status = "confirmed";
    booking.updated_by_admin = true;
    await booking.save();

    bike.status = "booked";
    await bike.save();

    const populated = await Booking.findById(booking._id)
      .populate("area_id", "name city")
      .populate("customer_id", "name phone email")
      .populate("bike_id", "model number_plate")
      .populate("cluster_id");

    res.json({ message: "Bike assigned successfully", booking: populated });
  } catch (err) {
    console.error("Assign Bike Error:", err);
    res.status(500).json({ message: err.message });
  }
};
/**
 * RECORD BOOKING PAYMENT (SPLIT / PARTIAL / FULL INSTALLMENT)
 * POST /api/bookings/:id/payment
 */
exports.recordBookingPayment = async (req, res) => {
  try {
    const { amount, payment_method, notes } = req.body;
    const paymentAmount = Number(amount);

    if (!paymentAmount || isNaN(paymentAmount) || paymentAmount <= 0) {
      return res.status(400).json({ message: "Payment amount must be greater than zero" });
    }

    const booking = await Booking.findById(req.params.id);
    if (!booking) {
      return res.status(404).json({ message: "Booking not found" });
    }
    if (
      booking.status === "completed" &&
      (!req.user || (req.user.role !== "admin" && req.user.role !== "super_admin"))
    ) {
      return res.status(403).json({
        message: "Access denied: Only admins can edit completed bookings",
      });
    }

    if (req.user && req.user.role === "staff") {
      const hasAccess = await checkBookingAreaAccess(booking, req.user);
      if (!hasAccess) {
        return res.status(403).json({ message: "Access denied: You do not have access to this area's bookings" });
      }
    }

    const fin = getBookingFinancials(booking);
    if (!fin.isNew) {
      return res.status(400).json({
        message: "Partial payment recording is only supported for bookings created after Nov 9, 2026. For older bookings, please update the booking directly.",
      });
    }

    const totalDue = fin.totalDue;
    const currentPaid = Number(booking.paid_amount) || 0;
    const remainingDue = Math.max(0, totalDue - currentPaid);

    if (paymentAmount > remainingDue) {
      return res.status(400).json({
        message: `Payment amount (₹${paymentAmount}) cannot exceed remaining balance (₹${remainingDue})`,
      });
    }

    const newPaidAmount = currentPaid + paymentAmount;
    const newPaymentStatus = newPaidAmount >= totalDue ? "paid" : "partial";

    if (!Array.isArray(booking.payments)) {
      booking.payments = [];
    }

    const recordedBy = req.user?.fullName || req.user?.name || req.user?.email || "Admin";

    booking.payments.push({
      amount: paymentAmount,
      payment_method: payment_method || "cash",
      notes: notes || "",
      paid_at: new Date(),
      recorded_by: recordedBy,
    });

    booking.paid_amount = newPaidAmount;
    booking.payment_status = newPaymentStatus;
    booking.supports_partial_payments = true;
    booking.updated_by_admin = true;

    await booking.save();

    try {
      await logAudit({
        action: "RECORD_BOOKING_PAYMENT",
        severity: "info",
        performed_by: req.user?._id || req.user?.id,
        user_email: req.user?.email,
        ip_address: getClientIp(req),
        target_id: booking._id,
        target_name: booking.customer_name,
        details: {
          amount: paymentAmount,
          payment_method: payment_method || "cash",
          notes: notes || "",
          new_paid_total: newPaidAmount,
          total_due: totalDue,
          remaining_due: Math.max(0, totalDue - newPaidAmount),
          payment_status: newPaymentStatus,
        },
      });
    } catch (auditErr) {
      console.warn("Audit log error in recordBookingPayment:", auditErr.message);
    }

    const populated = await Booking.findById(booking._id)
      .populate("area_id", "name city")
      .populate("customer_id", "name phone email")
      .populate({
        path: "bike_id",
        select: "bike_name model number_plate bike_owner area_id",
        populate: { path: "area_id", select: "name city" },
      })
      .populate({
        path: "cluster_id",
        select: "name area_id",
        populate: { path: "area_id", select: "name city" },
      });

    const bObj = populated.toObject();
    const finalTotalDue = Number(bObj.total_amount) || 0;
    const finalPaid = Number(bObj.paid_amount) || 0;

    res.json({
      message: "Payment recorded successfully",
      booking: {
        ...bObj,
        customers: populated.customer_id,
        bikes: populated.bike_id,
        totalDue: finalTotalDue,
        paid_amount: finalPaid,
        pending_amount: Math.max(0, finalTotalDue - finalPaid),
        supports_partial_payments: true,
      },
    });
  } catch (err) {
    console.error("Record Booking Payment Error:", err);
    res.status(500).json({ message: err.message || "Failed to record payment" });
  }
};

exports.streamBookingScreenshot = async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id)
      .populate("bike_id", "area_id")
      .populate("cluster_id", "area_id")
      .lean();
    if (!booking) {
      return res.status(404).json({ message: "Booking not found" });
    }

    if (req.user?.role === "staff" || req.user?.role === "manager") {
      const userAreaIds = getUserAreaIds(req.user) || [];
      const bookingAreaId = await resolveBookingAreaId(booking);
      if (bookingAreaId && !userAreaIds.includes(String(bookingAreaId))) {
        return res.status(403).json({ message: "Access denied for this booking" });
      }
    }

    const field = req.query.field === "payment_screenshot" ? "payment_screenshot" : "deposit_return_screenshot";
    const assetUrl =
      booking[field] || booking.deposit_return_screenshot || booking.payment_screenshot || null;
    if (!assetUrl) {
      return res.status(404).json({ message: "Booking screenshot not found" });
    }

    await logAudit({
      action: "PRIVATE_DOCUMENT_VIEWED",
      severity: "info",
      performed_by: req.user?._id || req.user?.id || null,
      user_email: req.user?.email || null,
      ip_address: getClientIp(req),
      user_agent: req.headers?.["user-agent"] || "",
      target_id: String(booking._id),
      target_name: booking.customer_name || null,
      details: { doc_type: field },
    });

    return await streamCloudinaryAsset({
      assetUrl,
      docPrefix: `booking_${String(booking._id).slice(-8)}_${field}`,
      res,
      label: "Booking screenshot",
    });
  } catch (err) {
    console.error("[Stream Booking Screenshot Error]:", err.message);
    return res.status(err.statusCode || 500).json({
      message: err.message || "Failed to load booking screenshot",
    });
  }
};

const webpush = require("web-push");
const CarRentalRequest = require("../models/CarRentalRequest");
const Subscription = require("../models/Subscription");
const SystemSettings = require("../models/SystemSettings");
const { sendBrevoEmail } = require("../utils/brevo");

const VALID_STATUSES = ["pending", "confirmed", "cancelled"];
const VALID_PREFERENCES = ["5 seater", "7 seater"];

const formatDateTime = (dateValue) => {
  try {
    return new Date(dateValue).toLocaleString("en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Asia/Kolkata",
    });
  } catch {
    return String(dateValue);
  }
};

/**
 * POST /api/car-rentals
 * Public customer submission for Car Rental Inquiry.
 */
exports.createCarRentalRequest = async (req, res) => {
  try {
    const {
      name,
      phone,
      email,
      startDate,
      endDate,
      preference,
      distance,
      startLocation,
      endLocation,
      withDriver = false,
    } = req.body;

    if (
      !name ||
      !phone ||
      !startDate ||
      !endDate ||
      !preference ||
      distance === undefined ||
      distance === null ||
      !startLocation ||
      !endLocation
    ) {
      return res.status(400).json({
        success: false,
        message: "All required fields must be filled.",
      });
    }

    if (!VALID_PREFERENCES.includes(preference)) {
      return res.status(400).json({
        success: false,
        message: "Preference must be either '5 seater' or '7 seater'.",
      });
    }

    const parsedStart = new Date(startDate);
    const parsedEnd = new Date(endDate);
    if (Number.isNaN(parsedStart.getTime()) || Number.isNaN(parsedEnd.getTime())) {
      return res.status(400).json({
        success: false,
        message: "Invalid start or end date format.",
      });
    }

    if (parsedEnd <= parsedStart) {
      return res.status(400).json({
        success: false,
        message: "End date & time must be after start date & time.",
      });
    }

    const numericDistance = Number(distance);
    if (!Number.isFinite(numericDistance) || numericDistance <= 0) {
      return res.status(400).json({
        success: false,
        message: "Estimated distance must be a positive number.",
      });
    }

    const savedRequest = await CarRentalRequest.create({
      name: String(name).trim(),
      phone: String(phone).trim(),
      email: email ? String(email).trim().toLowerCase() : undefined,
      startDate: parsedStart,
      endDate: parsedEnd,
      preference,
      distance: numericDistance,
      startLocation: String(startLocation).trim(),
      endLocation: String(endLocation).trim(),
      withDriver: Boolean(withDriver),
    });

    const drivingModeLabel = savedRequest.withDriver ? "With Chauffeur" : "Self-Drive";

    // 1. Send Brevo Email notification to Admin (awaited via allSettled so delivery always completes)
    const recipientSet = new Set();
    if (process.env.ADMIN_EMAIL) {
      process.env.ADMIN_EMAIL.split(",")
        .map((e) => e.trim())
        .filter(Boolean)
        .forEach((e) => recipientSet.add(e));
    }
    try {
      const settings = await SystemSettings.findOne().lean();
      if (settings && Array.isArray(settings.admin_emails)) {
        settings.admin_emails
          .map((e) => String(e).trim())
          .filter(Boolean)
          .forEach((e) => recipientSet.add(e));
      }
    } catch (settingsErr) {
      console.error("Failed to load SystemSettings admin_emails:", settingsErr.message);
    }

    const recipients = Array.from(recipientSet);
    if (recipients.length > 0 && process.env.BREVO_API_KEY) {
      const shortId = String(savedRequest._id).slice(-5).toUpperCase();
      const subject = `🚗 New Car Rental Inquiry: ${savedRequest.name} (${savedRequest.preference}) [#${shortId}]`;
      const textContent = [
        `New Car Rental Inquiry Received (#${shortId})`,
        `Customer: ${savedRequest.name}`,
        `Phone: ${savedRequest.phone}`,
        `Email: ${savedRequest.email || "Not provided"}`,
        `Preference: ${savedRequest.preference}`,
        `Driving Mode: ${drivingModeLabel}`,
        `Pickup: ${formatDateTime(savedRequest.startDate)}`,
        `Return: ${formatDateTime(savedRequest.endDate)}`,
        `Route: ${savedRequest.startLocation} -> ${savedRequest.endLocation}`,
        `Estimated Distance: ${savedRequest.distance} kms`,
      ].join("\n");

      const htmlContent = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden;">
          <div style="background: linear-gradient(135deg, #0f172a, #1e293b); color: #ffffff; padding: 20px 24px;">
            <h2 style="margin: 0; font-size: 18px;">🚗 New Car Rental Inquiry (#${shortId})</h2>
            <p style="margin: 4px 0 0; font-size: 13px; color: #cbd5e1;">Submitted via Pipip Car Rentals</p>
          </div>
          <div style="padding: 20px 24px; color: #0f172a; font-size: 14px; line-height: 1.6;">
            <table style="width: 100%; border-collapse: collapse;">
              <tr><td style="padding: 6px 0; color: #64748b;">Customer Name</td><td style="padding: 6px 0; font-weight: bold;">${savedRequest.name}</td></tr>
              <tr><td style="padding: 6px 0; color: #64748b;">Phone</td><td style="padding: 6px 0; font-weight: bold;">${savedRequest.phone}</td></tr>
              <tr><td style="padding: 6px 0; color: #64748b;">Email</td><td style="padding: 6px 0;">${savedRequest.email || "Not provided"}</td></tr>
              <tr><td style="padding: 6px 0; color: #64748b;">Car Preference</td><td style="padding: 6px 0; font-weight: bold; text-transform: capitalize;">${savedRequest.preference}</td></tr>
              <tr><td style="padding: 6px 0; color: #64748b;">Driving Mode</td><td style="padding: 6px 0; font-weight: bold;">${drivingModeLabel}</td></tr>
              <tr><td style="padding: 6px 0; color: #64748b;">Pickup Date &amp; Time</td><td style="padding: 6px 0;">${formatDateTime(savedRequest.startDate)}</td></tr>
              <tr><td style="padding: 6px 0; color: #64748b;">Return Date &amp; Time</td><td style="padding: 6px 0;">${formatDateTime(savedRequest.endDate)}</td></tr>
              <tr><td style="padding: 6px 0; color: #64748b;">Route</td><td style="padding: 6px 0;">${savedRequest.startLocation} → ${savedRequest.endLocation}</td></tr>
              <tr><td style="padding: 6px 0; color: #64748b;">Estimated Distance</td><td style="padding: 6px 0; font-weight: bold;">${savedRequest.distance} kms</td></tr>
            </table>
          </div>
        </div>
      `;

      const emailResults = await Promise.allSettled(
        recipients.map((email) => sendBrevoEmail(email, subject, textContent, htmlContent))
      );
      emailResults.forEach((result, idx) => {
        if (result.status === "rejected") {
          console.error(`Car rental Brevo email error (${recipients[idx]}):`, result.reason?.message || result.reason);
        }
      });
    }

    // 2. Emit real-time Socket.io event to active admin dashboards
    const io = req.app.get("io");
    if (io) {
      io.emit("carRentalRequestStream", {
        id: Date.now(),
        type: "car_rental",
        title: "🚗 New Car Rental Inquiry",
        message: `${savedRequest.name} (${savedRequest.phone}) requested a ${savedRequest.preference} (${drivingModeLabel}) from ${savedRequest.startLocation} to ${savedRequest.endLocation}.`,
        data: savedRequest,
        time: "Just Now",
        createdAt: new Date().toISOString(),
      });
    }

    // 3. Send Web Push notification to all subscribed admin devices
    if (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) {
      const pushPayload = JSON.stringify({
        title: "🚗 New Car Rental Inquiry",
        body: `${savedRequest.name} wants a ${savedRequest.preference} car (${savedRequest.withDriver ? "With Driver" : "Self-Drive"}). Click to view.`,
        icon: "/logo.jpeg",
        badge: "/logo.jpeg",
        url: "/admin/panel/notifications",
        type: "car_rental",
        timestamp: Date.now(),
      });

      Subscription.find({})
        .then((subscriptions) => {
          subscriptions.forEach((sub) => {
            webpush.sendNotification(sub, pushPayload).catch(async (err) => {
              if (err.statusCode === 410 || err.statusCode === 404) {
                await Subscription.deleteOne({ _id: sub._id }).catch(() => {});
              } else {
                console.error("Car rental web-push error:", err.message);
              }
            });
          });
        })
        .catch((err) => {
          console.error("Failed to query subscriptions for car rental push:", err.message);
        });
    }

    return res.status(201).json({
      success: true,
      message: "Car rental inquiry submitted successfully",
      data: savedRequest,
    });
  } catch (error) {
    console.error("Create car rental request error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to submit car rental inquiry.",
    });
  }
};

/**
 * GET /api/car-rentals
 * Admin list of all car rental inquiries sorted by newest first.
 */
exports.getCarRentalRequests = async (req, res) => {
  try {
    const requests = await CarRentalRequest.find().sort({ createdAt: -1 });
    return res.status(200).json({
      success: true,
      count: requests.length,
      data: requests,
    });
  } catch (error) {
    console.error("Get car rental requests error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch car rental inquiries.",
    });
  }
};

/**
 * PATCH /api/car-rentals/:id/status
 * Admin status update for a car rental inquiry.
 */
exports.updateCarRentalStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!VALID_STATUSES.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Status must be 'pending', 'confirmed', or 'cancelled'.",
      });
    }

    const updated = await CarRentalRequest.findByIdAndUpdate(
      id,
      { status },
      { new: true }
    );

    if (!updated) {
      return res.status(404).json({
        success: false,
        message: "Car rental inquiry not found.",
      });
    }

    return res.status(200).json({
      success: true,
      data: updated,
    });
  } catch (error) {
    console.error("Update car rental status error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to update car rental status.",
    });
  }
};

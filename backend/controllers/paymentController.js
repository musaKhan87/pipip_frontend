// const {
//   Cashfree,
//   CFEnvironment,
// } = require("cashfree-pg");

// const Booking =
//   require("../models/Booking");

// // Initialize Cashfree

// const cashfree =
//   new Cashfree(
//     process.env.CASHFREE_APP_ID,
//     process.env.CASHFREE_SECRET_KEY,
//     process.env.CASHFREE_ENV ===
//       "production"
//       ? CFEnvironment.PRODUCTION
//       : CFEnvironment.SANDBOX
//   );



// // CREATE ORDER
// exports.createOrder =
//   async (req, res) => {

//     try {

//       const {
//         amount,
//         customerName,
//         customerEmail,
//         customerPhone,
//         bookingId,
//       } = req.body;

//       console.log(
//         "Payment Request:",
//         req.body
//       );

//       const orderId =
//         `bike_${Date.now()}`;

//       const request = {

//         order_amount: amount,
//         order_currency: "INR",
//         order_id: orderId,

//         customer_details: {
//           customer_id: bookingId,
//           customer_name:
//             customerName,
//           customer_email:
//             customerEmail,
//           customer_phone:
//             customerPhone,
//         },

//         order_meta: {
//           return_url:
//             `${process.env.BASE_URL}/payment-success?order_id={order_id}`,
//         },

//       };


//       // ✅ CORRECT METHOD
//       const response =
//         await cashfree.orders.create(
//           request
//         );

//       console.log(
//         "Cashfree Response:",
//         response
//       );

//       // Save orderId in booking
//       await Booking.findByIdAndUpdate(
//         bookingId,
//         {
//           payment_order_id:
//             orderId,
//         }
//       );

//       res.json({
//         success: true,
//         paymentSessionId:
//           response.payment_session_id,
//         orderId,
//       });

//     } catch (error) {

//       console.error(
//         "CREATE ORDER ERROR:",
//         error
//       );

//       res.status(500).json({
//         success: false,
//         message:
//           "Payment order creation failed",
//         error:
//           error.message,
//       });

//     }
//   };

// // WEBHOOK
// exports.verifyWebhook =
//   async (req, res) => {
//     try {
//       const data = req.body.data;

//       const orderId =
//         data.order.order_id;

//       const orderStatus =
//         data.order.order_status;

//       const booking =
//         await Booking.findOne({
//           payment_order_id: orderId,
//         });

//       if (!booking) {
//         return res.status(404).json({
//           message: "Booking not found",
//         });
//       }

//       if (orderStatus === "PAID") {
//         booking.payment_status = "paid";
//         booking.status = "confirmed";
//       } else {
//         booking.payment_status = "failed";
//       }

//       await booking.save();

//       res.status(200).json({
//         success: true,
//       });

//     } catch (error) {
//       console.error(error);
//       res.status(500).json({
//         success: false,
//       });
//     }
//   };


// const {
//   Cashfree,
//   CFEnvironment,
// } = require("cashfree-pg");

// const Booking = require("../models/Booking");


// // 🔥 DEBUG LOG
// console.log(
//   "ENVIRONMENT VALUE:",
//   process.env.CASHFREE_ENV
// );


// // ✅ Correct Initialization

// const cashfree = new Cashfree({
//   XClientId: process.env.CASHFREE_APP_ID,
//   XClientSecret: process.env.CASHFREE_SECRET_KEY,

//   XEnvironment:
//     process.env.CASHFREE_ENV === "production"
//       ? CFEnvironment.PRODUCTION
//       : CFEnvironment.SANDBOX,
// });


// const {
//   Cashfree,
//   CFEnvironment,
// } = require("cashfree-pg");

// const Booking = require("../models/Booking");

// // 1. ADD THE LOGS HERE (Right after the imports)
// console.log("--- CASHFREE CONFIG CHECK ---");
// console.log("App ID exists:", !!process.env.CASHFREE_APP_ID);
// console.log("Secret exists:", !!process.env.CASHFREE_SECRET_KEY);
// // Check if you're in production or dev
// console.log("-----------------------------");

// // 🔥 FORCE PRODUCTION (temporary test)

// const cashfree = new Cashfree({
//   XClientId: process.env.CASHFREE_APP_ID,
//   XClientSecret: process.env.CASHFREE_SECRET_KEY,
//   XEnvironment: CFEnvironment.PRODUCTION,
//   XApiVersion: "2023-08-01"
// });

// console.log("🚀 FORCED PRODUCTION MODE");

// // CREATE ORDER
// exports.createOrder =
//   async (req, res) => {

//     try {

//         if (!req.body || Object.keys(req.body).length === 0) {
//       return res.status(400).json({
//         success: false,
//         message: "Request body is empty. Ensure Content-Type is application/json"
//       });
//     }

//       const {
//         amount,
//         customerName,
//         customerEmail,
//         customerPhone,
//         bookingId,
//       } = req.body;

//       console.log(
//         "Payment Request:",
//         req.body
//       );

//       const orderId =
//         `bike_${Date.now()}`;

//       const request = {

//         order_amount: amount,
//         order_currency: "INR",
//         order_id: orderId,

//         customer_details: {
//           customer_id: bookingId,
//           customer_name:
//             customerName,
//           customer_email:
//             customerEmail,
//           customer_phone:
//             customerPhone,
//         },

//         order_meta: {
//           return_url:
//             `${process.env.BASE_URL}/payment-success?order_id={order_id}`,
//         },

//       };


//       // ✅ CORRECT FUNCTION FOR v5
//       const response =
//         await cashfree.PGCreateOrder(
//           request
//         );

//       console.log(
//         "Cashfree Response:",
//         response.data
//       );


//       // Save orderId in DB
//       await Booking.findByIdAndUpdate(
//         bookingId,
//         {
//           payment_order_id:
//             orderId,
//         }
//       );


//       res.json({
//         success: true,
//         paymentSessionId:
//           response.data
//             .payment_session_id,
//         orderId,
//       });

//     } catch (error) {

//       console.error(
//         "CREATE ORDER ERROR:",
//         error
//       );

//       res.status(500).json({
//         success: false,
//         message:
//           "Payment order creation failed",
//         error:
//           error.message,
//       });

//     }
//   };



const { Cashfree, CFEnvironment } = require("cashfree-pg");
const Booking = require("../models/Booking");
const Bike = require("../models/Bike");
const { sendOrderAlerts } = require("./notificationController");

/**
 * Idempotently confirms a pre-created booking once Cashfree reports payment success
 * (invoked by both the Cashfree Webhook and /api/payment/verify/:orderId).
 */
async function confirmBookingPayment(orderId, paidAmountFromGateway, io) {
  if (!orderId) return null;

  const booking = await Booking.findOne({ payment_order_id: orderId });
  if (!booking) return null;

  const alreadyRecorded =
    (booking.status === "confirmed" || booking.status === "active" || booking.status === "completed") &&
    Array.isArray(booking.payments) &&
    booking.payments.some(
      (p) => p.transaction_id === orderId || (p.notes && p.notes.includes(orderId))
    );

  if (alreadyRecorded) {
    return booking;
  }

  const paidAmt = Number(paidAmountFromGateway) || Number(booking.paid_amount) || 0;
  const totalAmt = Number(booking.total_amount) || 0;
  const isPaidInFull = totalAmt > 0 ? paidAmt >= totalAmt : paidAmt > 0;

  booking.paid_amount = paidAmt;
  booking.payment_status = isPaidInFull ? "paid" : paidAmt > 0 ? "partial" : "paid";
  booking.status = "confirmed";
  booking.booking_source = "online";
  booking.supports_partial_payments = true;

  const hasPaymentEntry =
    Array.isArray(booking.payments) &&
    booking.payments.some((p) => p.notes && p.notes.includes(orderId));

  if (!hasPaymentEntry && paidAmt > 0) {
    booking.payments.push({
      amount: paidAmt,
      payment_method: "online",
      paid_at: new Date(),
      notes: `Online token advance payment via Cashfree (${orderId})`,
      recorded_by: "Customer (Online)",
    });
  }

  await booking.save();

  // Lock bike immediately once payment is confirmed
  if (booking.bike_id) {
    try {
      await Bike.findByIdAndUpdate(booking.bike_id, { status: "booked" });
    } catch (bikeErr) {
      console.warn("Failed to sync bike status on payment confirmation:", bikeErr.message);
    }
  }

  try {
    sendOrderAlerts(booking, io);
  } catch (alertErr) {
    console.warn("Failed to broadcast order alert:", alertErr.message);
  }

  return booking;
}

// 1. Logs to verify environment (never use PRODUCTION with TEST/sandbox credentials)
const hasSandboxKeys =
  String(process.env.CASHFREE_APP_ID || "").startsWith("TEST") ||
  String(process.env.CASHFREE_SECRET_KEY || "").startsWith("cfsk_ma_test_");

const cashfreeEnv =
  !hasSandboxKeys &&
  (process.env.CASHFREE_ENV || "").trim().toLowerCase() === "production"
    ? CFEnvironment.PRODUCTION
    : CFEnvironment.SANDBOX;

const cashfreeModeName =
  cashfreeEnv === CFEnvironment.PRODUCTION ? "production" : "sandbox";

console.log("--- CASHFREE CONFIG CHECK ---");
console.log("App ID exists:", !!process.env.CASHFREE_APP_ID);
console.log("Secret exists:", !!process.env.CASHFREE_SECRET_KEY);
console.log("Environment:", cashfreeEnv === CFEnvironment.PRODUCTION ? "PRODUCTION" : "SANDBOX");
console.log("-----------------------------");

// 2. Global Configuration (Static)
Cashfree.XClientId = process.env.CASHFREE_APP_ID;
Cashfree.XClientSecret = process.env.CASHFREE_SECRET_KEY;
Cashfree.XEnvironment = cashfreeEnv;

// CREATE ORDER
// exports.createOrder = async (req, res) => {
//   try {
//     // Safety check for empty body
//     if (!req.body || Object.keys(req.body).length === 0) {
//       return res.status(400).json({
//         success: false,
//         message: "Request body is empty.",
//       });
//     }

//     const { amount, customerName, customerEmail, customerPhone, bookingId } = req.body;

//     console.log("Payment Request for Booking ID:", bookingId);

//     const orderId = `bike_${Date.now()}`;

//     const request = {
//       order_amount: amount,
//       order_currency: "INR",
//       order_id: orderId,
//       customer_details: {
//         customer_id: bookingId,
//         customer_name: customerName,
//         customer_email: customerEmail,
//         customer_phone: customerPhone,
//       },
//       order_meta: {
//         return_url: `${process.env.BASE_URL}/payment-success?order_id={order_id}`,
//       },
//     };

//     // ✅ FIX: Use the static method PGCreateOrder directly from Cashfree class
//     // In v5.x, you must pass the API version as the first argument
//     const response = await Cashfree.PGCreateOrder("2023-08-01", request);

//     console.log("Cashfree Response:", response.data);

//     // Save orderId in DB
//     // await Booking.findByIdAndUpdate(bookingId, {
//     //   payment_order_id: orderId,
//     // });

//     await Booking.findByIdAndUpdate(bookingId, {
//   payment_order_id: orderId,
//   status: "pending",         // 👈 Ensure it stays pending here
//   payment_status: "pending"  // 👈 Ensure it stays pending here
// });

//     res.json({
//       success: true,
//       paymentSessionId: response.data.payment_session_id,
//       orderId,
//     });

//   } catch (error) {
//     // ✅ Improved logging to see exactly why it fails in production
//     console.error("CREATE ORDER ERROR:", error.response?.data || error.message);

//     res.status(500).json({
//       success: false,
//       message: "Payment order creation failed",
//       error: error.response?.data?.message || error.message,
//     });
//   }
// };

// exports.createOrder = async (req, res) => {
//   try {
//     const { amount, customerName, customerEmail, customerPhone, bookingId } = req.body;

//     const orderId = `bike_${Date.now()}`;

//     const request = {
//       order_amount: amount,
//       order_currency: "INR",
//       order_id: orderId,
//       customer_details: {
//         // ✅ FIX: Use phone number if bookingId is undefined
//         customer_id: bookingId || customerPhone.replace(/\D/g, ""), 
//         customer_name: customerName,
//         customer_email: customerEmail || "customer@pipip.com",
//         customer_phone: customerPhone,
//       },
//       order_meta: {
//         return_url: `${process.env.BASE_URL}/payment-success?order_id={order_id}`,
//       },
//     };

//     const response = await Cashfree.PGCreateOrder("2023-08-01", request);

//     // ✅ IMPORTANT: Remove the "Booking.findByIdAndUpdate" part here 
//     // because the booking does not exist yet!

//     res.json({
//       success: true,
//       paymentSessionId: response.data.payment_session_id,
//       orderId,
//     });
//   } catch (error) {
//     console.error("CREATE ORDER ERROR:", error.response?.data || error.message);
//     res.status(500).json({ success: false, error: error.message });
//   }
// };

// exports.createOrder = async (req, res) => {
//   try {
//     const { amount, customerName, customerEmail, customerPhone, bookingId } = req.body;
//     const orderId = `bike_${Date.now()}`;

//     const request = {
//       order_amount: amount,
//       order_currency: "INR",
//       order_id: orderId,
//       customer_details: {
//         // Use phone number as customer_id since booking isn't created yet
//         customer_id: bookingId || customerPhone.replace(/\D/g, ""), 
//         customer_name: customerName,
//         customer_email: customerEmail || "customer@pipip.com",
//         customer_phone: customerPhone,
//       },
//       order_meta: {
//         return_url: `${process.env.BASE_URL}/payment-success?order_id={order_id}`,
//       },
//     };

//     // ✅ v4 uses .orders.create (NOT PGCreateOrder)
//     const response = await Cashfree.orders.create(request);

//     res.json({
//       success: true,
//       paymentSessionId: response.payment_session_id, 
//       orderId,
//     });
//   } catch (error) {
//     console.error("Order Creation Error:", error.message);
//     res.status(500).json({ success: false, error: error.message });
//   }
// };

// exports.createOrder = async (req, res) => {
//   try {
//     const { amount, customerName, customerEmail, customerPhone, bookingId } = req.body;
//     const orderId = `bike_${Date.now()}`;

//     const request = {
//       order_amount: amount,
//       order_currency: "INR",
//       order_id: orderId,
//       customer_details: {
//         // Fallback to phone if bookingId is missing
//         customer_id: bookingId || customerPhone.replace(/\D/g, ""), 
//         customer_name: customerName,
//         customer_email: customerEmail || "customer@pipip.com",
//         customer_phone: customerPhone,
//       },
//       order_meta: {
//         return_url: `${process.env.BASE_URL}/payment-success?order_id={order_id}`,
//       },
//     };

//     // ✅ FIX: In some v4 sub-versions, you access it via Cashfree.PG.orders.create
//     // or just ensure the global config is set. Let's use the most stable v4 call:
   
//     const response = await Cashfree.PGCreateOrder("2023-08-01", request);

//     res.json({
//       success: true,
//       paymentSessionId: response.payment_session_id, 
//       orderId,
//     });
//   } catch (error) {
//     // This will help us see if 'orders' is still undefined
//     console.error("Order Creation Error:", error); 
//     res.status(500).json({ success: false, error: error.message });
//   }
// };

exports.createOrder = async (req, res) => {
  try {
    if (!req.body || Object.keys(req.body).length === 0) {
      return res.status(400).json({ success: false, message: "Request body empty" });
    }

    const { amount, customerName, customerEmail, customerPhone } = req.body;
    const cleanPhone = String(customerPhone || "").replace(/\D/g, "").slice(-10);
    const originUrl =
      (req.headers?.origin && String(req.headers.origin).startsWith("http")
        ? req.headers.origin
        : process.env.BASE_URL || "http://localhost:5173"
      ).replace(/\/+$/, "");

    // Create a unique order ID
    const orderId = `pipip_${Date.now()}`;

    const request = {
      order_amount: Number(amount),
      order_currency: "INR",
      order_id: orderId,
      customer_details: {
        customer_id: cleanPhone || String(customerPhone || "guest"), // Use phone as temp ID
        customer_name: customerName || "Customer",
        customer_email: customerEmail || "customer@pipip.com",
        customer_phone: cleanPhone || String(customerPhone || ""),
      },
      order_meta: {
        // This is a fallback if the modal fails
        return_url: `${originUrl}/payment-status?order_id={order_id}`,
      },
    };

    const response = await Cashfree.PGCreateOrder("2023-08-01", request);

    res.json({
      success: true,
      paymentSessionId: response.data.payment_session_id,
      orderId,
      cashfreeMode: cashfreeModeName,
    });

  } catch (error) {
    console.error("CREATE ORDER ERROR:", error.response?.data || error.message);
    res.status(500).json({
      success: false,
      message: "Order creation failed",
    });
  }
};


// ... keep your verifyWebhook as it is, it looks correct for v5



// WEBHOOK (your webhook is mostly correct)




// exports.verifyWebhook = async (req, res) => {
//   try {
//     const signature = req.headers["x-webhook-signature"];
//     const timestamp = req.headers["x-webhook-timestamp"];
//     const rawBody = req.body.toString();

//     // 1. Verify Signature
//     Cashfree.PGVerifyWebhookSignature(signature, rawBody, timestamp);

//     const webhookData = JSON.parse(rawBody);
//     const { data, type } = webhookData;

//     // Handle initial test pings
//     if (type === "WEBHOOK_TEST_RESPONSE" || !data) {
//       return res.status(200).send("OK");
//     }

//     // 2. Extract Data (Correct Nesting)
//     const orderId = data.order?.order_id;
//     const paymentStatus = data.payment?.payment_status;

//     console.log(`Received Webhook Type: ${type} for Order: ${orderId} Status: ${paymentStatus}`);

//     if (!orderId) {
//       return res.status(200).send("No order ID found in webhook");
//     }

//     const {order_status} = req.body.data;
//      if (order_status === "PAID") {
//     // 🔥 Here you can:
//     // 1. Mark booking as PAID
//     // 2. Lock bike
//     // 3. Send confirmation SMS / Email

//     const booking = await Booking.findOne({ payment_order_id: orderId });
//      if (!booking) {
//       console.error("Booking not found in DB for order_id:", orderId);
//       return res.status(200).send("OK"); // Still 200 so they stop sending
//     }
    
//      if (paymentStatus === "SUCCESS") {
//       booking.payment_status = "paid";
//       booking.status = "confirmed";
//     } else if (["FAILED", "CANCELLED", "USER_DROPPED"].includes(paymentStatus)) {
//       booking.payment_status = "failed";
//       booking.status = "cancelled";
//     }

//     await booking.save();
//     console.log(`Success: Booking ${orderId} updated to ${paymentStatus}`);

    
//   }

//     // 3. Find and Update the booking
    

   

//     // 4. Update Logic
   
    
//     res.status(200).send("OK");

//   } catch (error) {
//     console.error("Webhook Logic Failed:", error.message);
//     res.status(400).send("Verification Failed");
//   }
// };

// exports.verifyWebhook = async (req, res) => {
//   try {
//     const signature = req.headers["x-webhook-signature"];
//     const timestamp = req.headers["x-webhook-timestamp"];
//     const rawBody = req.body.toString();

//     // 1. Verify Signature
//     Cashfree.PGVerifyWebhookSignature(signature, rawBody, timestamp);

//     const webhookData = JSON.parse(rawBody);
//     const { data, type } = webhookData;

//     if (type === "WEBHOOK_TEST_RESPONSE" || !data) {
//       return res.status(200).send("OK");
//     }

//     const orderId = data.order?.order_id;
//     const paymentStatus = data.payment?.payment_status; // SUCCESS, FAILED, etc.

//     const booking = await Booking.findOne({ payment_order_id: orderId });
//     if (!booking) {
//       return res.status(200).send("OK"); 
//     }

//     // 2. Clear logic: Only "SUCCESS" confirms the booking
//     if (paymentStatus === "SUCCESS") {
//       booking.payment_status = "paid";
//       booking.status = "confirmed";
//     } else {
//       // 3. Any other status (FAILED, CANCELLED) marks it as failed
//       booking.payment_status = "failed";
//       booking.status = "cancelled";
//     }

//     await booking.save();
//     res.status(200).send("OK");

//   } catch (error) {
//     console.error("Webhook Error:", error.message);
//     res.status(400).send("Invalid Signature");
//   }
// };

// exports.verifyWebhook = async (req, res) => {
//   try {
//     const signature = req.headers["x-webhook-signature"];
//     const timestamp = req.headers["x-webhook-timestamp"];
//     const rawBody = req.body.toString();

//     // 1. Verify Signature
//     Cashfree.PGVerifyWebhookSignature(signature, rawBody, timestamp);

//     const webhookData = JSON.parse(rawBody);
//     const { data, type } = webhookData;

//     if (type === "WEBHOOK_TEST_RESPONSE" || !data) {
//       return res.status(200).send("OK");
//     }

//     const orderId = data.order?.order_id;
//     const paymentStatus = data.payment?.payment_status;

//     if (!orderId) return res.status(200).send("OK");

//     const booking = await Booking.findOne({ payment_order_id: orderId });
//     if (!booking) return res.status(200).send("OK");

//     // ✅ Match the payment status from the webhook data
//     if (paymentStatus === "SUCCESS") {
//       booking.payment_status = "paid";
//       booking.status = "confirmed";
//     } else if (["FAILED", "CANCELLED"].includes(paymentStatus)) {
//       booking.payment_status = "failed";
//       booking.status = "cancelled";
//     }

//     await booking.save();
//     res.status(200).send("OK");

//   } catch (error) {
//     console.error("Webhook Logic Failed:", error.message);
//     res.status(400).send("Verification Failed");
//   }
// };


exports.verifyWebhook = async (req, res) => {
  try {
    const signature = req.headers["x-webhook-signature"];
    const timestamp = req.headers["x-webhook-timestamp"];
    const rawBody = req.body.toString();

    // 1. Verify Signature
    Cashfree.PGVerifyWebhookSignature(signature, rawBody, timestamp);

    const webhookData = JSON.parse(rawBody);
    const { data, type } = webhookData;

    if (type === "PAYMENT_SUCCESS_WEBHOOK") {
      const orderId = data?.order?.order_id;
      const paidAmt = data?.payment?.payment_amount || data?.order?.order_amount || 0;

      const booking = await confirmBookingPayment(orderId, paidAmt, req.app.get("io"));
      if (booking) {
        console.log(`Webhook: Confirmed booking ${booking._id} for order ${orderId}`);
      } else {
        console.log(`Webhook: Payment received for ${orderId}, no pre-created booking found.`);
      }
    } else if (
      type === "PAYMENT_FAILED_WEBHOOK" ||
      type === "PAYMENT_USER_DROPPED_WEBHOOK"
    ) {
      const orderId = data?.order?.order_id;
      if (orderId) {
        await Booking.findOneAndUpdate(
          { payment_order_id: orderId, status: "pending", payment_status: "pending" },
          { payment_status: "failed", status: "cancelled" }
        );
      }
    }

    res.status(200).send("OK");
  } catch (error) {
    console.error("WEBHOOK ERROR:", error.message);
    res.status(400).send("Verification Failed");
  }
};



// exports.verifyPayment = async (req, res) => {

//   try {
//     const { orderId } = req.params;
//     const { customerId, bikeId, startDate, endDate, amount } = req.query;

//     // 1. Fetch order status from Cashfree
//     const response = await Cashfree.get(`/orders/${orderId}`);
//     const data = response.data;

//     if (data.order_status === "PAID") {
//       // 2. Check if booking already exists to prevent duplicates
//       let booking = await Booking.findOne({ payment_order_id: orderId });

//       if (!booking) {
//         // 3. Create the booking record in the database
//         booking = await Booking.create({
//           customer_id: customerId,
//           bike_id: bikeId,
//           start_datetime: startDate,
//           end_datetime: endDate,
//           total_amount: amount,
//           payment_status: "paid",
//           payment_method: "online",
//           payment_order_id: orderId,
//           status: "confirmed",
//           booking_source: "online", // <--- ADDED THIS LINE
//         });
//       }

//       return res.status(200).json({
//         success: true,
//         status: "PAID",
//         booking
//       });
//     } else {
//       return res.status(400).json({
//         success: false,
//         status: data.order_status,
//         message: "Payment not completed"
//       });
//     }
//   } catch (error) {
//     console.error("Verification error:", error.response?.data || error.message);
//     res.status(500).json({ success: false, message: "Verification failed" });
//   }
// };

// exports.verifyPayment = async (req, res) => {
//   try {
//     const { orderId } = req.params;
//     const response = await Cashfree.get(`/orders/${orderId}`);
//     const data = response.data;

//     // ONLY proceed if Cashfree confirms the order is PAID
//     if (data.order_status === "PAID") {
//       let booking = await Booking.findOne({ payment_order_id: orderId });
      
//       if (booking) {
//         booking.payment_status = "paid";
//         booking.status = "confirmed";
//         await booking.save();
//       }

//       return res.status(200).json({ success: true, status: "PAID", booking });
//     } else {
//       // If NOT paid, do not confirm anything
//       return res.status(400).json({ 
//         success: false, 
//         status: data.order_status, 
//         message: "Payment failed or pending" 
//       });
//     }
//   } catch (error) {
//     res.status(500).json({ success: false, message: "Verification failed" });
//   }
// };

// exports.verifyPayment = async (req, res) => {
//   try {
//     const { orderId } = req.params;

//     // ✅ FIX: You must use PGOrderFetch instead of Cashfree.get
//     const response = await Cashfree.PGOrderFetch("2023-08-01", orderId);
//     const data = response.data;

//     console.log(`Verifying Order: ${orderId}, Status: ${data.order_status}`);

//     // ONLY proceed if Cashfree confirms the order is PAID
//     if (data.order_status === "PAID") {
//       let booking = await Booking.findOne({ payment_order_id: orderId });
      
//       if (booking) {
//         // Update the existing pending booking to confirmed
//         booking.payment_status = "paid";
//         booking.status = "confirmed";
//         await booking.save();
        
//         return res.status(200).json({ 
//           success: true, 
//           status: "PAID", 
//           booking 
//         });
//       } else {
//         return res.status(404).json({ 
//           success: false, 
//           message: "Booking record not found" 
//         });
//       }
//     } else {
//       return res.status(400).json({ 
//         success: false, 
//         status: data.order_status, 
//         message: "Payment not completed" 
//       });
//     }
//   } catch (error) {
//     // Log the actual error from Cashfree SDK
//     console.error("Verification error:", error.response?.data || error.message);
//     res.status(500).json({ 
//       success: false, 
//       message: "Verification failed",
//       error: error.message 
//     });
//   }
// };

// exports.verifyPayment = async (req, res) => {
//   try {
//     const { orderId } = req.params;

//     // ✅ v4 uses .orders.fetch (NOT PGOrderFetch)
//     const response = await Cashfree.orders.fetch(orderId);

//     // In v4, the response is the order object itself
//     if (response && response.order_status === "PAID") {
//       return res.status(200).json({ 
//         success: true, 
//         status: "PAID" 
//       });
//     } else {
//       return res.status(400).json({ 
//         success: false, 
//         status: response ? response.order_status : "FAILED" 
//       });
//     }
//   } catch (error) {
//     console.error("Verification Error:", error.message);
//     res.status(500).json({ success: false, message: error.message });
//   }
// };

// exports.verifyPayment = async (req, res) => {
//   try {
//     const { orderId } = req.params;

//     // ✅ v4 Syntax
//     const response = await Cashfree.orders.fetch(orderId);

//     if (response && response.order_status === "PAID") {
//       return res.status(200).json({ success: true, status: "PAID" });
//     } else {
//       return res.status(400).json({ 
//         success: false, 
//         status: response ? response.order_status : "FAILED" 
//       });
//     }
//   } catch (error) {
//     console.error("Verification Error:", error.message);
//     res.status(500).json({ success: false, message: error.message });
//   }
// };


// exports.verifyPayment = async (req, res) => {
//   try {
//     const { orderId } = req.params;
//     const { customerId, bikeId, startDate, endDate, amount } = req.query;

//     // ✅ FIX: Use PGFetchOrder with the API version (matches your createOrder logic)
//     const response = await Cashfree.PGFetchOrder("2023-08-01", orderId);
//     const data = response.data;

//     if (data.order_status === "PAID") {
//       // 2. Check if booking already exists
//       let booking = await Booking.findOne({ payment_order_id: orderId });

//       if (!booking) {
//         // 3. Create the booking record
//         booking = await Booking.create({
//           customer_id: customerId,
//           bike_id: bikeId,
//           start_datetime: startDate,
//           end_datetime: endDate,
//           total_amount: amount,
//           payment_status: "paid",
//           payment_method: "online",
//           payment_order_id: orderId,
//           status: "confirmed",
//           booking_source: "online",
//         });
//       }

//       return res.status(200).json({
//         success: true,
//         status: "PAID",
//         booking
//       });
//     } else {
//       return res.status(400).json({
//         success: false,
//         status: data.order_status,
//         message: "Payment not completed"
//       });
//     }
//   } catch (error) {
//     // Improved error logging to catch SDK issues
//     console.error("Verification error:", error.response?.data || error.message);
//     res.status(500).json({ success: false, message: "Verification failed" });
//   }
// };

// exports.verifyPayment = async (req, res) => {
//   try {
//     const { orderId } = req.params;

//     // Fetch the status from Cashfree using their SDK
//     const response = await Cashfree.PGOrderFetchPayments("2023-08-01", orderId);
    
//     // Check if any of the payments for this order are successful
//     const isPaid = response.data.some(payment => payment.payment_status === "SUCCESS");

//     if (isPaid) {
      
//       return res.status(200).json({
//         success: true,
//         status: "PAID"
//       });

//     } else {
//       return res.status(200).json({
//         success: false,
//         status: "PENDING_OR_FAILED",
//         message: "Payment not confirmed yet"
//       });
//     }
//   } catch (error) {
//     console.error("VERIFICATION ERROR:", error.response?.data || error.message);
//     res.status(500).json({ success: false, message: "Internal Server Error" });
//   }
// };

// exports.verifyPayment = async (req, res) => {
//   try {
//     const { orderId } = req.params;

//     // 1. Fetch the master order object directly from Cashfree API
//     const response = await Cashfree.PGOrderFetch("2023-08-01", orderId);
//     const data = response.data;

//     if (data && data.order_status === "PAID") {
      
//       // 2. Safely find the booking using the orderId
//       let booking = await Booking.findOne({ payment_order_id: orderId });

//       if (booking) {
//         // If the webhook hasn't processed it yet, synchronize the database here instantly
//         if (booking.payment_status !== "paid") {
//           booking.payment_status = "paid";
//           booking.status = "confirmed";
//           booking.booking_source = "online";
//           await booking.save();
          
//           // 3. Trigger live WebSocket updates to the Admin panel safely
//           sendOrderAlerts(booking, req.app.get("io"));
//         }

//         return res.status(200).json({
//           success: true,
//           status: "PAID",
//           booking
//         });
//       } else {
//         // Fallback: Cashfree is paid, but database record is still being created by the client
//         return res.status(200).json({
//           success: true,
//           status: "PAID",
//           message: "Payment clear, holding booking persistence sync"
//         });
//       }

//     } else {
//       return res.status(200).json({
//         success: false,
//         status: data ? data.order_status : "PENDING_OR_FAILED",
//         message: "Payment not confirmed yet"
//       });
//     }
//   } catch (error) {
//     console.error("VERIFICATION ERROR:", error.response?.data || error.message);
//     res.status(500).json({ success: false, message: "Internal Server Error" });
//   }
// };

exports.verifyPayment = async (req, res) => {
  try {
    const { orderId } = req.params;

    // Fetch the status from Cashfree using their SDK
    const response = await Cashfree.PGOrderFetchPayments("2023-08-01", orderId);
    
    // Check if any of the payments for this order are successful
    const successPayment = Array.isArray(response.data)
      ? response.data.find((payment) => payment.payment_status === "SUCCESS")
      : null;

    if (successPayment) {
      const booking = await confirmBookingPayment(
        orderId,
        successPayment.payment_amount,
        req.app.get("io")
      );

      if (!booking) {
        console.log(`Verification: Payment SUCCESS for ${orderId}, but booking not created in DB yet.`);
      }

      return res.status(200).json({
        success: true,
        status: "PAID",
        booking: booking || null,
      });

    } else {
      return res.status(200).json({
        success: false,
        status: "PENDING_OR_FAILED",
        message: "Payment not confirmed yet"
      });
    }
  } catch (error) {
    console.error("VERIFICATION ERROR:", error.response?.data || error.message);
    res.status(500).json({ success: false, message: "Internal Server Error" });
  }
};
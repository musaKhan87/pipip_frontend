const PDFDocument = require("pdfkit");

function formatIstDateTime(dateInput) {
  if (!dateInput) return "N/A";
  const d = new Date(dateInput);
  if (isNaN(d.getTime())) return "N/A";
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(d);
}

/**
 * Generates a Pipip Two-Wheeler Rental Agreement PDF buffer for SignCare eSign.
 * Keeps Bottom-Left area of the final page clean for SignCare Electronic signature placement.
 */
function generateRentalAgreementPdf({ booking, customer, bike }) {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({
        size: "A4",
        margin: 48,
        info: {
          Title: `Pipip Rental Agreement - ${booking?._id || ""}`,
          Author: "Pipip Services",
        },
      });

      const chunks = [];
      doc.on("data", (chunk) => chunks.push(chunk));
      doc.on("end", () => resolve(Buffer.concat(chunks)));
      doc.on("error", reject);

      const bookingIdStr = String(booking?._id || "N/A");
      const customerName = customer?.name || booking?.customer_name || "Customer";
      const customerPhone = customer?.phone || booking?.contact_number || "N/A";
      const customerEmail = customer?.email || booking?.customer_email || "N/A";
      const customerAddress =
        customer?.aadhaar_kyc?.verified_address ||
        customer?.address ||
        booking?.customer_location ||
        "N/A";
      const kycStatus =
        customer?.aadhaar_kyc?.status === "verified"
          ? `Verified (${customer.aadhaar_kyc.masked_aadhaar || "DigiLocker"})`
          : "Document Verified at Hub";

      const vehicleModel =
        (bike?.bike_name && bike?.model && bike.bike_name !== bike.model
          ? `${bike.bike_name} ${bike.model}`
          : bike?.bike_name || bike?.model || booking?.vehicle_make_model || "Two-Wheeler")
          .replace(/^undefined\s*/i, "")
          .trim();
      const plate = bike?.number_plate || "Assigned at Hub";

      // Header
      doc
        .fontSize(20)
        .font("Helvetica-Bold")
        .fillColor("#0f172a")
        .text("PIPIP RENTALS", { align: "left" });
      doc
        .fontSize(10)
        .font("Helvetica")
        .fillColor("#475569")
        .text("Self-Drive Two-Wheeler Rental Agreement & Handover Form");

      doc
        .moveDown(0.5)
        .moveTo(48, doc.y)
        .lineTo(547, doc.y)
        .strokeColor("#cbd5e1")
        .lineWidth(1)
        .stroke();

      doc.moveDown(0.8);

      // Agreement Metadata
      doc
        .fontSize(9.5)
        .font("Helvetica-Bold")
        .fillColor("#0f172a")
        .text(`Booking Reference: #${bookingIdStr}`)
        .font("Helvetica")
        .fillColor("#334155")
        .text(`Generated On: ${formatIstDateTime(new Date())}`);

      doc.moveDown(0.8);

      // Section 1: Hirer / Customer Details
      doc
        .fontSize(11)
        .font("Helvetica-Bold")
        .fillColor("#0f172a")
        .text("1. RIDER / CUSTOMER DETAILS");
      doc.moveDown(0.3);
      doc.fontSize(9.5).font("Helvetica").fillColor("#1e293b");
      doc.text(`Full Name: ${customerName}`);
      doc.text(`Mobile Number: ${customerPhone}`);
      doc.text(`Email: ${customerEmail}`);
      doc.text(`Aadhaar KYC Status: ${kycStatus}`);
      doc.text(`Address: ${customerAddress}`);

      doc.moveDown(0.8);

      // Section 2: Vehicle & Rental Details
      doc
        .fontSize(11)
        .font("Helvetica-Bold")
        .fillColor("#0f172a")
        .text("2. VEHICLE & RENTAL SCHEDULE");
      doc.moveDown(0.3);
      doc.fontSize(9.5).font("Helvetica").fillColor("#1e293b");
      doc.text(`Vehicle Model: ${vehicleModel}`);
      doc.text(`Registration Number: ${plate}`);
      doc.text(`Pickup Date & Time: ${formatIstDateTime(booking?.start_datetime)}`);
      doc.text(`Scheduled Return: ${formatIstDateTime(booking?.end_datetime)}`);
      doc.text(`Rental Type: ${(booking?.rental_type || "daily").toUpperCase()}`);
      doc.text(`Rental Tariff: INR ${Number(booking?.total_amount || 0).toLocaleString("en-IN")}`);
      doc.text(`Refundable Security Deposit: INR ${Number(booking?.deposit_amount || 0).toLocaleString("en-IN")}`);
      doc.text(
        `Handover Odometer (KM In): ${
          booking?.km_in !== undefined && booking?.km_in !== null ? `${booking.km_in} km` : "Recorded at handover"
        }`
      );
      doc.text(
        `Handover Fuel Level: ${
          booking?.fuel_out_liters !== undefined && booking?.fuel_out_liters !== null
            ? `${booking.fuel_out_liters} Liters`
            : "Recorded at handover"
        }`
      );

      doc.moveDown(0.8);

      // Section 3: Terms & Conditions
      doc
        .fontSize(11)
        .font("Helvetica-Bold")
        .fillColor("#0f172a")
        .text("3. RENTAL TERMS & CONDITIONS");
      doc.moveDown(0.3);

      const terms = [
        "The Rider confirms holding a valid Indian Driving Licence and verified Aadhaar KYC at the time of vehicle handover.",
        "The Rider is solely responsible for traffic violations, e-challans, parking fines, and third-party liabilities incurred during the rental period.",
        "The vehicle must not be sub-leased, used for commercial delivery/racing, or driven under the influence of alcohol or intoxicating substances.",
        "Late returns beyond the scheduled drop-off time attract hourly/daily overtime tariffs as per Pipip's standard rate schedule.",
        "Any physical damage, missing accessories, helmet loss, or fuel shortfall upon return will be deducted from the security deposit (or recovered from the Rider if exceeding deposit).",
        "Fuel charges are borne by the Rider. The vehicle must be returned at the designated Pipip pickup hub with at least the handover fuel level.",
        "By signing below electronically, the Rider confirms inspection of the vehicle condition and agrees to all terms of this Rental Agreement.",
      ];

      doc.fontSize(9).font("Helvetica").fillColor("#334155");
      terms.forEach((term, idx) => {
        doc.text(`${idx + 1}. ${term}`, { align: "left", lineGap: 2 });
        doc.moveDown(0.2);
      });

      // Ensure clear bottom-left signature space (SignCare signAppearance: 3)
      if (doc.y > 650) {
        doc.addPage();
      } else {
        doc.moveDown(1.2);
      }

      const sigY = Math.max(doc.y, 670);
      doc
        .fontSize(9.5)
        .font("Helvetica-Bold")
        .fillColor("#0f172a")
        .text("RIDER ELECTRONIC SIGNATURE", 48, sigY);
      doc
        .fontSize(8.5)
        .font("Helvetica")
        .fillColor("#64748b")
        .text(`Signer: ${customerName} (${customerPhone})`, 48, sigY + 14);

      doc
        .fontSize(9.5)
        .font("Helvetica-Bold")
        .fillColor("#0f172a")
        .text("FOR PIPIP SERVICES", 360, sigY);
      doc
        .fontSize(8.5)
        .font("Helvetica")
        .fillColor("#64748b")
        .text("Authorised Hub Representative", 360, sigY + 14);

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}

module.exports = { generateRentalAgreementPdf };

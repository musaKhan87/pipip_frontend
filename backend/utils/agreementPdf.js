const fs = require("fs");
const path = require("path");
const { PDFDocument, StandardFonts, rgb } = require("pdf-lib");

const TEMPLATE_FILENAME = "Pipip Rental Agreement - V2 General Terms.pdf";

// SignCare eSign signature box coordinates (top-left origin in PDF points on Page 3)
// Positioned directly inside the "CUSTOMER / RIDER" cell of the signature table.
const AGREEMENT_SIGNATURE_PLACEMENT = {
  pageNumber: 3,
  pdfCoordinates: [
    {
      x1: 303,
      y1: 248,
      x2: 215,
      y2: 50,
    },
  ],
};

function resolveTemplatePath() {
  const candidates = [
    path.resolve(__dirname, "../assets", TEMPLATE_FILENAME),
    path.resolve(__dirname, "../../frontend/public", TEMPLATE_FILENAME),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error(`Rental agreement template PDF not found (${TEMPLATE_FILENAME})`);
}

function toWinAnsiSafe(value) {
  if (value === null || value === undefined) return "";
  return String(value)
    .replace(/₹/g, "INR ")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[–—]/g, "-")
    .replace(/\u00a0/g, " ")
    .replace(/[\r\n\t]+/g, " ")
    .replace(/[^\x20-\x7E\xA1-\xFF]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function formatIstDateTime(dateInput) {
  if (!dateInput) return "N/A";
  const d = new Date(dateInput);
  if (isNaN(d.getTime())) return "N/A";
  return toWinAnsiSafe(
    new Intl.DateTimeFormat("en-IN", {
      timeZone: "Asia/Kolkata",
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    }).format(d)
  );
}

function wrapText(text, font, fontSize, maxWidth, maxLines = 4) {
  const clean = toWinAnsiSafe(text) || "N/A";
  const words = clean.split(" ");
  const lines = [];
  let current = "";

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      if (font.widthOfTextAtSize(word, fontSize) <= maxWidth) {
        current = word;
      } else {
        // Hard-split oversized single token
        let part = "";
        for (const ch of word) {
          if (font.widthOfTextAtSize(part + ch, fontSize) <= maxWidth) {
            part += ch;
          } else {
            if (part) lines.push(part);
            part = ch;
          }
        }
        current = part;
      }
    }
  }
  if (current) lines.push(current);

  if (lines.length > maxLines) {
    const clipped = lines.slice(0, maxLines);
    const lastIdx = maxLines - 1;
    let lastLine = clipped[lastIdx];
    while (lastLine.length > 3 && font.widthOfTextAtSize(`${lastLine}...`, fontSize) > maxWidth) {
      lastLine = lastLine.slice(0, -1);
    }
    clipped[lastIdx] = `${lastLine}...`;
    return clipped;
  }
  return lines;
}

function drawField(page, { label, value, x, yTop, maxWidth, fontBold, fontRegular, maxLines = 2 }) {
  const COLORS = {
    label: rgb(0.39, 0.45, 0.55), // #64748b
    value: rgb(0.06, 0.09, 0.16), // #0f172a
  };
  page.drawText(toWinAnsiSafe(label).toUpperCase(), {
    x,
    y: yTop,
    size: 7,
    font: fontBold,
    color: COLORS.label,
  });
  const lines = wrapText(value, fontRegular, 8.8, maxWidth, maxLines);
  let cursorY = yTop - 10.5;
  for (const line of lines) {
    page.drawText(line, {
      x,
      y: cursorY,
      size: 8.8,
      font: fontBold,
      color: COLORS.value,
    });
    cursorY -= 10.5;
  }
  return yTop - cursorY + 4;
}

/**
 * Loads the official 3-page Pipip Rental Agreement template PDF from disk,
 * clears the placeholder inside the Customer / Rider signature box so SignCare's
 * eSign stamp lands cleanly inside it, and stamps verified customer, KYC, vehicle,
 * schedule, and handover details onto Page 3.
 */
async function generateRentalAgreementPdf({ booking, customer, bike, cluster }) {
  const templatePath = resolveTemplatePath();
  const templateBytes = fs.readFileSync(templatePath);
  const pdfDoc = await PDFDocument.load(templateBytes);

  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const pages = pdfDoc.getPages();
  const sigPageIdx = Math.min(AGREEMENT_SIGNATURE_PLACEMENT.pageNumber - 1, pages.length - 1);
  const targetPage = pages[sigPageIdx];

  // Clear the gray "[ Customer Aadhaar eSign ]" placeholder text inside the CUSTOMER / RIDER cell
  // so SignCare's electronic signature renders cleanly at the exact coordinates without overlap.
  targetPage.drawRectangle({
    x: 300,
    y: 547,
    width: 220,
    height: 22,
    color: rgb(0.9804, 0.9804, 0.9804),
  });

  const bookingIdStr = String(booking?._id || "N/A");
  const customerName =
    customer?.aadhaar_kyc?.verified_name ||
    customer?.name ||
    booking?.customer_name ||
    "Customer";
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
      : customer?.id_proof_type || customer?.id_proof_number
      ? `${customer.id_proof_type || "ID"} (${customer.id_proof_number || "Verified at Hub"})`
      : "Verified at Hub";

  const dobGenderParts = [
    customer?.aadhaar_kyc?.verified_dob ? `DOB: ${customer.aadhaar_kyc.verified_dob}` : null,
    customer?.aadhaar_kyc?.verified_gender ? `Gender: ${customer.aadhaar_kyc.verified_gender}` : null,
  ].filter(Boolean);
  const dobGenderStr = dobGenderParts.length > 0 ? dobGenderParts.join(" | ") : "As per KYC";

  const dlStatus =
    customer?.dl_kyc?.status === "verified" && customer?.dl_kyc?.dl_number
      ? `${customer.dl_kyc.dl_number}${customer.dl_kyc.valid_till ? ` (Valid: ${customer.dl_kyc.valid_till})` : ""}`
      : "Verified at Hub";

  const vehicleModel =
    (bike?.bike_name && bike?.model && bike.bike_name !== bike.model
      ? `${bike.bike_name} ${bike.model}`
      : bike?.bike_name || bike?.model || booking?.vehicle_make_model || "Two-Wheeler")
      .replace(/^undefined\s*/i, "")
      .trim();
  const plate = bike?.number_plate || "Assigned at Hub";
  const hubArea =
    bike?.area_id?.name ||
    cluster?.area_id?.name ||
    cluster?.name ||
    "Pipip Mumbai Hub";

  const kmInStr =
    booking?.km_in !== undefined && booking?.km_in !== null
      ? `${booking.km_in} km`
      : "Recorded at handover";
  const fuelOutStr =
    booking?.fuel_out_liters !== undefined && booking?.fuel_out_liters !== null
      ? `${booking.fuel_out_liters} Liters`
      : "Recorded at handover";

  const totalRent = `INR ${Number(booking?.total_amount || 0).toLocaleString("en-IN")}`;
  const depositAmt = `INR ${Number(booking?.deposit_amount || 0).toLocaleString("en-IN")}`;
  const paidAmt = `INR ${Number(booking?.paid_amount || 0).toLocaleString("en-IN")}`;

  const NAVY = rgb(0.102, 0.2275, 0.3608); // exact header navy from template
  const TEAL = rgb(0.078, 0.722, 0.651); // #14b8a6
  const GOLD = rgb(0.851, 0.467, 0.024); // #d97706
  const BORDER = rgb(0.796, 0.835, 0.882); // #cbd5e1
  const CARD_BG = rgb(0.9804, 0.9804, 0.9804); // exact cell bg from template
  const HDR_BG = rgb(0.945, 0.961, 0.976); // #f1f5f9

  const leftX = 59.95;
  const fullW = 475.3;

  // Section Banner directly under the signature table (table ends at y = 510.04)
  const bannerY = 474;
  const bannerH = 22;
  targetPage.drawRectangle({
    x: leftX,
    y: bannerY,
    width: fullW,
    height: bannerH,
    color: NAVY,
  });
  targetPage.drawText("BOOKING RECORD & VERIFIED CUSTOMER DETAILS", {
    x: leftX + 10,
    y: bannerY + 7.5,
    size: 9,
    font: fontBold,
    color: rgb(1, 1, 1),
  });
  const refLabel = toWinAnsiSafe(`Booking Ref: #${bookingIdStr}`);
  const refWidth = fontRegular.widthOfTextAtSize(refLabel, 8);
  targetPage.drawText(refLabel, {
    x: leftX + fullW - refWidth - 10,
    y: bannerY + 7.5,
    size: 8,
    font: fontRegular,
    color: rgb(0.85, 0.92, 0.96),
  });

  // Card 1: Rider / Customer & KYC Details
  const addrLinesCount = wrapText(customerAddress, fontBold, 8.8, fullW - 24, 3).length;
  const card1H = 117 + addrLinesCount * 10.5;
  const card1Bottom = bannerY - 8 - card1H;

  targetPage.drawRectangle({
    x: leftX,
    y: card1Bottom,
    width: fullW,
    height: card1H,
    color: CARD_BG,
    borderColor: BORDER,
    borderWidth: 0.75,
  });
  targetPage.drawRectangle({
    x: leftX,
    y: card1Bottom + card1H - 19,
    width: fullW,
    height: 19,
    color: HDR_BG,
    borderColor: BORDER,
    borderWidth: 0.5,
  });
  targetPage.drawRectangle({
    x: leftX,
    y: card1Bottom,
    width: 3,
    height: card1H,
    color: TEAL,
  });
  targetPage.drawText("1. RIDER / CUSTOMER & KYC DETAILS", {
    x: leftX + 10,
    y: card1Bottom + card1H - 13,
    size: 8.2,
    font: fontBold,
    color: NAVY,
  });

  const col1X = leftX + 12;
  const col2X = leftX + 245;
  const colW1 = 222;
  const colW2 = 218;
  let rowY = card1Bottom + card1H - 33;

  drawField(targetPage, {
    label: "Full Legal Name",
    value: customerName,
    x: col1X,
    yTop: rowY,
    maxWidth: colW1,
    fontBold,
    fontRegular: fontBold,
    maxLines: 1,
  });
  drawField(targetPage, {
    label: "Mobile Number",
    value: customerPhone,
    x: col2X,
    yTop: rowY,
    maxWidth: colW2,
    fontBold,
    fontRegular: fontBold,
    maxLines: 1,
  });

  rowY -= 27;
  drawField(targetPage, {
    label: "Email Address",
    value: customerEmail,
    x: col1X,
    yTop: rowY,
    maxWidth: colW1,
    fontBold,
    fontRegular: fontBold,
    maxLines: 1,
  });
  drawField(targetPage, {
    label: "Aadhaar KYC",
    value: kycStatus,
    x: col2X,
    yTop: rowY,
    maxWidth: colW2,
    fontBold,
    fontRegular: fontBold,
    maxLines: 1,
  });

  rowY -= 27;
  drawField(targetPage, {
    label: "DOB / Gender (KYC)",
    value: dobGenderStr,
    x: col1X,
    yTop: rowY,
    maxWidth: colW1,
    fontBold,
    fontRegular: fontBold,
    maxLines: 1,
  });
  drawField(targetPage, {
    label: "Driving Licence",
    value: dlStatus,
    x: col2X,
    yTop: rowY,
    maxWidth: colW2,
    fontBold,
    fontRegular: fontBold,
    maxLines: 1,
  });

  rowY -= 27;
  drawField(targetPage, {
    label: "Verified / Residential Address",
    value: customerAddress,
    x: col1X,
    yTop: rowY,
    maxWidth: fullW - 24,
    fontBold,
    fontRegular: fontBold,
    maxLines: 3,
  });

  // Card 2: Vehicle, Rental Schedule & Handover Details
  const card2H = 160;
  const card2Bottom = card1Bottom - 10 - card2H;

  targetPage.drawRectangle({
    x: leftX,
    y: card2Bottom,
    width: fullW,
    height: card2H,
    color: CARD_BG,
    borderColor: BORDER,
    borderWidth: 0.75,
  });
  targetPage.drawRectangle({
    x: leftX,
    y: card2Bottom + card2H - 19,
    width: fullW,
    height: 19,
    color: HDR_BG,
    borderColor: BORDER,
    borderWidth: 0.5,
  });
  targetPage.drawRectangle({
    x: leftX,
    y: card2Bottom,
    width: 3,
    height: card2H,
    color: GOLD,
  });
  targetPage.drawText("2. VEHICLE, SCHEDULE & HANDOVER RECORD", {
    x: leftX + 10,
    y: card2Bottom + card2H - 13,
    size: 8.2,
    font: fontBold,
    color: NAVY,
  });

  let c2RowY = card2Bottom + card2H - 33;
  drawField(targetPage, {
    label: "Vehicle Model",
    value: vehicleModel,
    x: col1X,
    yTop: c2RowY,
    maxWidth: colW1,
    fontBold,
    fontRegular: fontBold,
    maxLines: 1,
  });
  drawField(targetPage, {
    label: "Registration Number",
    value: plate,
    x: col2X,
    yTop: c2RowY,
    maxWidth: colW2,
    fontBold,
    fontRegular: fontBold,
    maxLines: 1,
  });

  c2RowY -= 27;
  drawField(targetPage, {
    label: "Pickup Date & Time (IST)",
    value: formatIstDateTime(booking?.start_datetime),
    x: col1X,
    yTop: c2RowY,
    maxWidth: colW1,
    fontBold,
    fontRegular: fontBold,
    maxLines: 1,
  });
  drawField(targetPage, {
    label: "Scheduled Return (IST)",
    value: formatIstDateTime(booking?.end_datetime),
    x: col2X,
    yTop: c2RowY,
    maxWidth: colW2,
    fontBold,
    fontRegular: fontBold,
    maxLines: 1,
  });

  c2RowY -= 27;
  drawField(targetPage, {
    label: "Hub / Branch & Tariff Plan",
    value: `${hubArea} (${(booking?.rental_type || "daily").toUpperCase()})`,
    x: col1X,
    yTop: c2RowY,
    maxWidth: colW1,
    fontBold,
    fontRegular: fontBold,
    maxLines: 1,
  });
  drawField(targetPage, {
    label: "Agreement Generated (IST)",
    value: formatIstDateTime(new Date()),
    x: col2X,
    yTop: c2RowY,
    maxWidth: colW2,
    fontBold,
    fontRegular: fontBold,
    maxLines: 1,
  });

  c2RowY -= 27;
  drawField(targetPage, {
    label: "Handover Odometer (KM In)",
    value: kmInStr,
    x: col1X,
    yTop: c2RowY,
    maxWidth: colW1,
    fontBold,
    fontRegular: fontBold,
    maxLines: 1,
  });
  drawField(targetPage, {
    label: "Handover Fuel Level",
    value: fuelOutStr,
    x: col2X,
    yTop: c2RowY,
    maxWidth: colW2,
    fontBold,
    fontRegular: fontBold,
    maxLines: 1,
  });

  c2RowY -= 27;
  drawField(targetPage, {
    label: "Rental Tariff",
    value: totalRent,
    x: col1X,
    yTop: c2RowY,
    maxWidth: colW1,
    fontBold,
    fontRegular: fontBold,
    maxLines: 1,
  });
  drawField(targetPage, {
    label: "Security Deposit / Paid",
    value: `Deposit: ${depositAmt} | Paid: ${paidAmt}`,
    x: col2X,
    yTop: c2RowY,
    maxWidth: colW2,
    fontBold,
    fontRegular: fontBold,
    maxLines: 1,
  });

  const outBytes = await pdfDoc.save();
  return Buffer.from(outBytes);
}

module.exports = {
  generateRentalAgreementPdf,
  AGREEMENT_SIGNATURE_PLACEMENT,
};

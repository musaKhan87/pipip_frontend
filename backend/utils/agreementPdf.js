const fs = require("fs");
const path = require("path");
const { PDFDocument, StandardFonts, rgb } = require("pdf-lib");

const TEMPLATE_FILENAME = "Pipip Rental Agreement - V1 Booking Specific.pdf";

// SignCare eSign signature box coordinates (top-left origin in PDF points on Page 3)
// Positioned directly inside the "CUSTOMER / RIDER" cell above Name / Mobile / Date & Time.
const AGREEMENT_SIGNATURE_PLACEMENT = {
  pageNumber: 3,
  pdfCoordinates: [
    {
      x1: 303,
      y1: 330,
      x2: 215,
      y2: 48,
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

function formatIstDate(dateInput) {
  if (!dateInput) return "N/A";
  const d = new Date(dateInput);
  if (isNaN(d.getTime())) return "N/A";
  return toWinAnsiSafe(
    new Intl.DateTimeFormat("en-IN", {
      timeZone: "Asia/Kolkata",
      day: "2-digit",
      month: "short",
      year: "numeric",
    }).format(d)
  );
}

function wrapText(text, font, fontSize, maxWidth, maxLines = 2) {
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

/**
 * Masks the template placeholder inside a Page 1 table value cell and draws
 * the formatted runtime value cleanly inside the cell bounds.
 */
function fillTableCell(
  page,
  {
    maskX,
    maskY,
    maskW,
    maskH,
    textX,
    baselineY,
    value,
    font,
    preferredSize = 9,
    minSize = 7.4,
    allowTwoLines = false,
    color = rgb(0.15, 0.17, 0.2),
  }
) {
  page.drawRectangle({
    x: maskX,
    y: maskY,
    width: maskW,
    height: maskH,
    color: rgb(1, 1, 1),
  });

  const clean = toWinAnsiSafe(value) || "N/A";
  const maxWidth = maskX + maskW - textX - 2;

  let size = preferredSize;
  while (size > minSize && font.widthOfTextAtSize(clean, size) > maxWidth) {
    size -= 0.4;
  }

  if (font.widthOfTextAtSize(clean, size) <= maxWidth || !allowTwoLines) {
    const clipped = allowTwoLines ? clean : wrapText(clean, font, size, maxWidth, 1)[0];
    page.drawText(clipped, {
      x: textX,
      y: baselineY,
      size,
      font,
      color,
    });
    return;
  }

  const lines = wrapText(clean, font, minSize, maxWidth, 2);
  if (lines.length === 1) {
    page.drawText(lines[0], {
      x: textX,
      y: baselineY,
      size: minSize,
      font,
      color,
    });
  } else {
    page.drawText(lines[0], {
      x: textX,
      y: maskY + maskH - 8.2,
      size: minSize,
      font,
      color,
    });
    page.drawText(lines[1], {
      x: textX,
      y: maskY + 2.6,
      size: minSize,
      font,
      color,
    });
  }
}

/**
 * Loads the official 3-page "Pipip Rental Agreement - V1 Booking Specific.pdf" template,
 * populates every placeholder in Page 1's BOOKING DETAILS table and Page 3's CUSTOMER / RIDER block,
 * and clears the "[ Customer Aadhaar eSign ]" placeholder so SignCare places the eSign cleanly.
 */
async function generateRentalAgreementPdf({ booking, customer, bike, cluster }) {
  const templatePath = resolveTemplatePath();
  const templateBytes = fs.readFileSync(templatePath);
  const pdfDoc = await PDFDocument.load(templateBytes);

  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);

  const pages = pdfDoc.getPages();
  const page1 = pages[0];
  const sigPageIdx = Math.min(AGREEMENT_SIGNATURE_PLACEMENT.pageNumber - 1, pages.length - 1);
  const page3 = pages[sigPageIdx];

  const bookingIdStr = String(booking?._id || "N/A");
  const agreementDateStr = formatIstDate(new Date());

  const customerName =
    customer?.aadhaar_kyc?.verified_name ||
    customer?.name ||
    booking?.customer_name ||
    "Customer";
  const customerPhone = customer?.phone || booking?.contact_number || "N/A";

  const addrParts = customer?.aadhaar_kyc?.address_parts;
  const compactVerifiedCity = addrParts
    ? [
        addrParts.locality || addrParts.vtc || addrParts.subdist,
        addrParts.district || addrParts.state,
        addrParts.pincode,
      ]
        .filter(Boolean)
        .join(", ")
    : "";
  const customerCityOrAddress =
    compactVerifiedCity ||
    customer?.address ||
    customer?.aadhaar_kyc?.verified_address ||
    booking?.customer_location ||
    "Mumbai, Maharashtra";

  const dlNumber =
    customer?.dl_kyc?.status === "verified" && customer?.dl_kyc?.dl_number
      ? customer.dl_kyc.dl_number
      : customer?.id_proof_type && String(customer.id_proof_type).toLowerCase().includes("licen") && customer?.id_proof_number
      ? customer.id_proof_number
      : "Verified at Hub";

  const vehicleModel =
    (bike?.bike_name && bike?.model && bike.bike_name !== bike.model
      ? `${bike.bike_name} ${bike.model}`
      : bike?.bike_name || bike?.model || booking?.vehicle_make_model || "Two-Wheeler")
      .replace(/^undefined\s*/i, "")
      .trim();
  const plate = bike?.number_plate || "Assigned at Hub";

  const pickupHub =
    booking?.area_id?.name ||
    bike?.area_id?.name ||
    cluster?.area_id?.name ||
    cluster?.name ||
    "Pipip Mumbai Hub";

  const pickupFuel =
    booking?.fuel_out_liters !== undefined && booking?.fuel_out_liters !== null
      ? `${booking.fuel_out_liters} L`
      : "Recorded";
  const pickupKm =
    booking?.km_in !== undefined && booking?.km_in !== null
      ? `${booking.km_in} km`
      : "Recorded";

  const startDt = formatIstDateTime(booking?.start_datetime);
  const endDt = formatIstDateTime(booking?.end_datetime);

  const rentAmount = Number(booking?.total_amount || 0).toLocaleString("en-IN");
  const depositAmount = Number(booking?.deposit_amount || 0).toLocaleString("en-IN");
  const hourlyLateFee =
    Number(bike?.price_per_hour) > 0
      ? Number(bike.price_per_hour).toLocaleString("en-IN")
      : Number(bike?.price_per_day) > 0
      ? Math.max(50, Math.round(Number(bike.price_per_day) / 8)).toLocaleString("en-IN")
      : "100";

  // Page 1 Table Column Geometry:
  // Col 1 Value box: x = 156..296, Col 2 Value box: x = 394..534
  const C1_MASK_X = 156.5;
  const C1_MASK_W = 139.5;
  const C1_TEXT_X = 160.1;

  const C2_MASK_X = 394.0;
  const C2_MASK_W = 139.5;
  const C2_TEXT_X = 397.75;

  // Row 1 (y: 519.54..538.19): Booking ID | Agreement Date
  fillTableCell(page1, {
    maskX: C1_MASK_X,
    maskY: 520.5,
    maskW: C1_MASK_W,
    maskH: 16.5,
    textX: C1_TEXT_X,
    baselineY: 525.19,
    value: bookingIdStr,
    font: fontRegular,
    preferredSize: 8.6,
  });
  fillTableCell(page1, {
    maskX: C2_MASK_X,
    maskY: 520.5,
    maskW: C2_MASK_W,
    maskH: 16.5,
    textX: C2_TEXT_X,
    baselineY: 525.19,
    value: agreementDateStr,
    font: fontRegular,
  });

  // Row 2 (y: 500.84..519.49): Customer Name | Mobile Number
  fillTableCell(page1, {
    maskX: C1_MASK_X,
    maskY: 501.8,
    maskW: C1_MASK_W,
    maskH: 16.5,
    textX: C1_TEXT_X,
    baselineY: 506.49,
    value: customerName,
    font: fontRegular,
    allowTwoLines: true,
  });
  fillTableCell(page1, {
    maskX: C2_MASK_X,
    maskY: 501.8,
    maskW: C2_MASK_W,
    maskH: 16.5,
    textX: C2_TEXT_X,
    baselineY: 506.49,
    value: customerPhone,
    font: fontRegular,
  });

  // Row 3 (y: 482.14..500.79): Address / City | Driving Licence No.
  fillTableCell(page1, {
    maskX: C1_MASK_X,
    maskY: 483.1,
    maskW: C1_MASK_W,
    maskH: 16.5,
    textX: C1_TEXT_X,
    baselineY: 487.79,
    value: customerCityOrAddress,
    font: fontRegular,
    preferredSize: 8.5,
    minSize: 7.0,
    allowTwoLines: true,
  });
  fillTableCell(page1, {
    maskX: C2_MASK_X,
    maskY: 483.1,
    maskW: C2_MASK_W,
    maskH: 16.5,
    textX: C2_TEXT_X,
    baselineY: 487.79,
    value: dlNumber,
    font: fontRegular,
  });

  // Row 4 (y: 463.44..482.09): Vehicle | Vehicle Reg. No.
  fillTableCell(page1, {
    maskX: C1_MASK_X,
    maskY: 464.4,
    maskW: C1_MASK_W,
    maskH: 16.5,
    textX: C1_TEXT_X,
    baselineY: 469.09,
    value: vehicleModel,
    font: fontRegular,
    allowTwoLines: true,
  });
  fillTableCell(page1, {
    maskX: C2_MASK_X,
    maskY: 464.4,
    maskW: C2_MASK_W,
    maskH: 16.5,
    textX: C2_TEXT_X,
    baselineY: 469.09,
    value: plate,
    font: fontRegular,
  });

  // Row 5 (y: 444.74..463.39): Pickup Hub | Pickup Fuel / Km
  fillTableCell(page1, {
    maskX: C1_MASK_X,
    maskY: 445.7,
    maskW: C1_MASK_W,
    maskH: 16.5,
    textX: C1_TEXT_X,
    baselineY: 450.39,
    value: pickupHub,
    font: fontRegular,
    allowTwoLines: true,
  });
  fillTableCell(page1, {
    maskX: C2_MASK_X,
    maskY: 445.7,
    maskW: C2_MASK_W,
    maskH: 16.5,
    textX: C2_TEXT_X,
    baselineY: 450.39,
    value: `${pickupFuel} / ${pickupKm}`,
    font: fontRegular,
  });

  // Row 6 (y: 426.04..444.69): Rental Start | Rental End
  fillTableCell(page1, {
    maskX: C1_MASK_X,
    maskY: 427.0,
    maskW: C1_MASK_W,
    maskH: 16.5,
    textX: C1_TEXT_X,
    baselineY: 431.69,
    value: startDt,
    font: fontRegular,
    preferredSize: 8.8,
  });
  fillTableCell(page1, {
    maskX: C2_MASK_X,
    maskY: 427.0,
    maskW: C2_MASK_W,
    maskH: 16.5,
    textX: C2_TEXT_X,
    baselineY: 431.69,
    value: endDt,
    font: fontRegular,
    preferredSize: 8.8,
  });

  // Row 7 (y: 407.34..425.99): Rent ₹{{rent_amount}} | Security Deposit ₹{{deposit_amount}}
  // Preserve the template's pre-printed vector "₹" at x=160.1 / 397.75 and mask only after x=165.8 / 403.5
  fillTableCell(page1, {
    maskX: 165.8,
    maskY: 408.3,
    maskW: 130.0,
    maskH: 16.5,
    textX: 166.8,
    baselineY: 412.99,
    value: rentAmount,
    font: fontRegular,
    preferredSize: 9.5,
  });
  fillTableCell(page1, {
    maskX: 403.5,
    maskY: 408.3,
    maskW: 130.0,
    maskH: 16.5,
    textX: 404.5,
    baselineY: 412.99,
    value: depositAmount,
    font: fontRegular,
    preferredSize: 9.5,
  });

  // Row 8 (y: 387.44..407.29): Late Fee ₹{{late_fee_per_hour}} per hour
  fillTableCell(page1, {
    maskX: 165.8,
    maskY: 389.0,
    maskW: 130.0,
    maskH: 17.0,
    textX: 166.8,
    baselineY: 394.29,
    value: `${hourlyLateFee} per hour`,
    font: fontRegular,
    preferredSize: 9.2,
  });

  // Page 3: CUSTOMER / RIDER signature cell (exact background rgb(0.9804, 0.9804, 0.9804))
  const CELL_GRAY = rgb(0.9804, 0.9804, 0.9804);
  const TEXT_DARK = rgb(0.2667, 0.2667, 0.2667);

  // Clear "[ Customer Aadhaar eSign ]" placeholder cleanly
  page3.drawRectangle({
    x: 300,
    y: 465,
    width: 225,
    height: 22,
    color: CELL_GRAY,
  });

  // Replace {{customer_name}} beside "Name:" (x = 332.45, y = 451.09)
  page3.drawRectangle({
    x: 331.5,
    y: 447.8,
    width: 200,
    height: 12.5,
    color: CELL_GRAY,
  });
  page3.drawText(wrapText(customerName, fontRegular, 9.5, 195, 1)[0], {
    x: 332.8,
    y: 451.09,
    size: 9.5,
    font: fontRegular,
    color: TEXT_DARK,
  });

  // Replace {{customer_mobile}} beside "Mobile:" (x = 337.2, y = 438.89)
  page3.drawRectangle({
    x: 336.5,
    y: 435.5,
    width: 195,
    height: 12.5,
    color: CELL_GRAY,
  });
  page3.drawText(wrapText(customerPhone, fontRegular, 9.5, 190, 1)[0], {
    x: 337.6,
    y: 438.89,
    size: 9.5,
    font: fontRegular,
    color: TEXT_DARK,
  });

  const outBytes = await pdfDoc.save();
  return Buffer.from(outBytes);
}

module.exports = {
  generateRentalAgreementPdf,
  AGREEMENT_SIGNATURE_PLACEMENT,
};

export const statusColors = {
  pending:
    "bg-yellow-500/15 text-yellow-700 border-yellow-300 dark:text-yellow-400",
  confirmed: "bg-blue-500/15 text-blue-700 border-blue-300 dark:text-blue-400",
  active: "bg-green-500/15 text-green-700 border-green-300 dark:text-green-400",
  completed: "bg-muted text-muted-foreground border-border",
  cancelled: "bg-red-500/15 text-red-700 border-red-300 dark:text-red-400",
  extended: "bg-blue-500/15 text-blue-700 border-blue-300 dark:text-blue-400",
};

export const sourceColors = {
  online: "bg-blue-500/10 text-blue-700 border-blue-200 dark:text-blue-400",
  admin:
    "bg-orange-500/10 text-orange-700 border-orange-200 dark:text-orange-400",
  partner:
    "bg-purple-500/10 text-purple-700 border-purple-200 dark:text-purple-400",
};

export const paymentStatusColors = {
  paid: "bg-green-500/10 text-green-700 border-green-200 dark:text-green-400",
  pending:
    "bg-yellow-500/10 text-yellow-700 border-yellow-200 dark:text-yellow-400",
  failed: "bg-red-500/10 text-red-700 border-red-200 dark:text-red-400",
};

export const statusActions = {
  pending: [
    { next: "confirmed", label: "Confirm" },
    { next: "cancelled", label: "Cancel" },
  ],
  confirmed: [
    { next: "active", label: "Start Rental" },
    { next: "cancelled", label: "Cancel" },
  ],
  active: [{ next: "completed", label: "Complete" }],
  completed: [],
  cancelled: [],
  extended: [],
};

export const getSourceLabel = (source) => {
  if (source === "online") return "Website";
  if (source === "admin") return "Offline";
  if (source === "partner") return "Partner";
  return source;
};

export const emptyFormData = {
  bike_id: "",
  customer_id: "",
  start_datetime: "",
  end_datetime: "",
  notes: "",
  customer_name: "",
  customer_phone: "",
  customer_email: "",
  customer_location: "",
  is_new_customer: false,
  aadhaar_file: null,
  license_file: null,
  partner_name: "",
  lead_source: "other",
  source_name: "",
  rental_type: "daily",
  total_amount: "",
  paid_amount: "",
  deposit_amount: "",
  pickup_drop_charges: "",
  reference_partner_share: "",
  provider_partner_share: "",
  fuel_quantity: "",
  fuel_out_liters: "",
  fuel_in_liters: "",
  km_in: "",
  km_out: "",
  fuel_amount: "",
  extra_hours: "",
  penalty_amount: "",
  challan_amount: "",
  damage_cost: "",
  deposit_return_method: "",
  deposit_refund_amount: "",
  account_manager: "",
  remarks: "",
  payment_method: "cash",
  payment_splits: [],
};

export const emptyCompletionData = {
  fuel_in_liters: "",
  km_out: "",
  fuel_amount: "",
  extra_hours: "",
  challan_amount: "",
  damage_cost: "",
  deposit_return_method: "cash",
  remarks: "",
  deposit_return_screenshot: null,
};

const istIsoFormatter = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

export const toLocalISO = (dateStr) => {
  if (!dateStr) return "";
  const date = new Date(dateStr);
  if (isNaN(date.getTime())) return "";
  const parts = istIsoFormatter.formatToParts(date);
  const f = (type) => parts.find((p) => p.type === type)?.value || "00";
  return `${f("year")}-${f("month")}-${f("day")}T${f("hour")}:${f("minute")}`;
};

export const calculateLegFinancials = (legBooking) => {
  if (!legBooking) return { fee: 0, paid: 0, due: 0, isPaid: false };
  const baseFee = Number(legBooking.total_amount) || 0;
  const fee =
    !legBooking.is_extension &&
    !legBooking.has_extension &&
    Number(legBooking.extended_amount) > 0
      ? baseFee + Number(legBooking.extended_amount)
      : baseFee;

  let paymentsTotal = 0;
  if (Array.isArray(legBooking.payments) && legBooking.payments.length > 0) {
    paymentsTotal = legBooking.payments.reduce(
      (acc, p) => acc + (Number(p.amount) || 0),
      0
    );
  }

  let paid = 0;
  if (legBooking.payment_status === "paid") {
    paid = fee;
  } else {
    const directPaid = Number(legBooking.paid_amount) || 0;
    paid = Math.max(directPaid, paymentsTotal);
    if (fee > 0 && paid > fee) paid = fee;
  }

  const due = legBooking.payment_status === "paid" ? 0 : Math.max(0, fee - paid);
  const isPaid = legBooking.payment_status === "paid" || due === 0;

  return { fee, paid, due, isPaid };
};

export async function compressImageFile(file, maxWidth = 1600, quality = 0.82) {
  if (!file || !file.type?.startsWith("image/") || file.size <= 250 * 1024) {
    return file;
  }
  try {
    const bitmap = await createImageBitmap(file);
    const scale = bitmap.width > maxWidth ? maxWidth / bitmap.width : 1;
    const width = Math.round(bitmap.width * scale);
    const height = Math.round(bitmap.height * scale);

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      bitmap.close?.();
      return file;
    }
    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close?.();

    const blob = await new Promise((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", quality)
    );
    if (!blob || blob.size >= file.size) return file;

    const baseName = file.name.replace(/\.[^.]+$/, "") || "upload";
    return new File([blob], `${baseName}.jpg`, {
      type: "image/jpeg",
      lastModified: Date.now(),
    });
  } catch {
    return file;
  }
}

export function fileToDataUrl(file) {
  return new Promise((resolve) => {
    if (!file) return resolve(null);
    const reader = new FileReader();
    reader.onload = () =>
      resolve(typeof reader.result === "string" ? reader.result : null);
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(file);
  });
}

export function dataUrlToFile(dataUrl, filename = "document.jpg") {
  if (!dataUrl || typeof dataUrl !== "string" || !dataUrl.startsWith("data:")) {
    return null;
  }
  const [header, base64] = dataUrl.split(",");
  if (!base64) return null;
  const mimeMatch = header.match(/data:([^;]+);base64/i);
  const mime = mimeMatch ? mimeMatch[1] : "image/jpeg";
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new File([bytes], filename, { type: mime });
}

/**
 * Centralized Booking Financials & Old/New Flow Classification Engine
 *
 * Linked Extension System (Parent-Child Model):
 *   - For child extension bookings (is_extension: true):
 *       total_amount represents solely the extension rental fee.
 *       totalDue = Number(booking.total_amount) || 0.
 *   - For parent bookings with extensions (has_extension: true):
 *       total_amount remains frozen at original rental fee.
 *       totalDue = Number(booking.total_amount) || 0.
 *
 * Transitional/New booking system (between Nov 9, 2026, 13:00 UTC and Linked Model):
 *   - total_amount stores original rental amount.
 *   - extended_amount stores extensions separately.
 *   - totalDue = total_amount + extended_amount.
 *
 * Old booking system (before Nov 9, 2026, 13:00:00 UTC / 6:30 PM IST):
 *   - total_amount already includes extension amounts.
 *   - totalDue = Number(booking.total_amount) || 0.
 */

const NEW_FLOW_CUTOFF = new Date("2026-11-09T13:00:00.000Z");

/**
 * Authoritative classification rule based on creation timestamp and extension model.
 */
const isNewFlowBooking = (booking) => {
  if (!booking) return false;
  if (booking.is_extension || booking.has_extension) return true;
  if (!booking.createdAt) return false;
  return new Date(booking.createdAt) >= NEW_FLOW_CUTOFF;
};

/**
 * Unified calculation of totalDue, paidAmount, and pendingAmount
 */
const getBookingFinancials = (booking) => {
  if (!booking) {
    return { totalDue: 0, paidAmount: 0, pendingAmount: 0, isNew: false, isExtension: false };
  }

  // 1. Linked child extension booking (Parent-Child Model)
  if (booking.is_extension) {
    const totalDue = Number(booking.total_amount) || 0;
    let paidAmount = Number(booking.paid_amount) || 0;
    if (booking.payment_status === "paid") {
      paidAmount = totalDue;
    }
    const pendingAmount = Math.max(0, totalDue - paidAmount);
    return {
      totalDue,
      paidAmount,
      pendingAmount,
      isNew: true,
      isExtension: true,
    };
  }

  // 2. Parent booking with linked extension (total_amount is frozen)
  if (booking.has_extension) {
    const totalDue = (Number(booking.total_amount) || 0) + (Number(booking.extended_amount) || 0);
    let paidAmount = Number(booking.paid_amount) || 0;
    if (booking.payment_status === "paid") {
      paidAmount = totalDue;
    }
    const pendingAmount = Math.max(0, totalDue - paidAmount);
    return {
      totalDue,
      paidAmount,
      pendingAmount,
      isNew: true,
      hasExtension: true,
    };
  }

  // 3. Fallback: Standard classification rule based on createdAt cutoff
  const isNew = isNewFlowBooking(booking);
  const totalDue = isNew
    ? (Number(booking.total_amount) || 0) + (Number(booking.extended_amount) || 0)
    : (Number(booking.total_amount) || 0);

  let paidAmount = 0;
  let pendingAmount = 0;

  if (!isNew) {
    // Old bookings: If marked paid, entire totalDue is paid; no false pending badges
    paidAmount = booking.payment_status === "paid" ? totalDue : (Number(booking.paid_amount) || 0);
    pendingAmount = booking.payment_status === "paid" ? 0 : Math.max(0, totalDue - (Number(booking.paid_amount) || 0));
  } else {
    // New bookings: Read paid_amount; if paid_amount is 0 but marked paid, safely handle
    paidAmount = Number(booking.paid_amount) || 0;
    if (paidAmount === 0 && booking.payment_status === "paid" && totalDue > 0) {
      paidAmount = totalDue;
    }
    pendingAmount = Math.max(0, totalDue - paidAmount);
  }

  return { totalDue, paidAmount, pendingAmount, isNew, isExtension: false };
};

module.exports = {
  NEW_FLOW_CUTOFF,
  isNewFlowBooking,
  getBookingFinancials,
};

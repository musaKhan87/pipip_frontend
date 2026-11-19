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

/**
 * Returns the net rental fee for a booking (excluding refundable security deposit).
 * Handles parent bookings, child extension bookings, transitional, and legacy models.
 */
const getBookingNetRent = (booking) => {
  if (!booking) return 0;
  // Child extension booking: total_amount is strictly the extension rent
  if (booking.is_extension) {
    return Number(booking.total_amount) || 0;
  }
  // Parent booking with linked extensions: total_amount is strictly the original booking rent
  if (booking.has_extension) {
    return Number(booking.total_amount) || 0;
  }
  // Transitional booking (has extended_amount but no linked child/parent documents)
  if (booking.createdAt && new Date(booking.createdAt) >= NEW_FLOW_CUTOFF && (Number(booking.extended_amount) || 0) > 0) {
    return (Number(booking.total_amount) || 0) + (Number(booking.extended_amount) || 0);
  }
  // Standard or legacy booking
  return Number(booking.total_amount) || 0;
};

/**
 * Pro-Rated (Accrual-Based) Revenue Calculation
 * Calculates revenue earned strictly within [periodStart, periodEnd] based on active time on rent.
 *
 * Mathematical Invariance:
 * For any set of non-overlapping contiguous periods covering the booking,
 * sum(calculateProratedRevenue) === getBookingNetRent(booking) with zero leakage.
 */
const calculateProratedRevenue = (booking, periodStart, periodEnd) => {
  if (!booking) return 0;

  // Status check: Exclude pending and cancelled bookings from recognized revenue
  const status = booking.status;
  if (!["confirmed", "active", "completed", "extended"].includes(status)) {
    return 0;
  }

  const netRent = getBookingNetRent(booking);
  if (netRent <= 0) return 0;

  const bookingStart = booking.start_datetime ? new Date(booking.start_datetime).getTime() : NaN;
  const bookingEnd = booking.end_datetime ? new Date(booking.end_datetime).getTime() : NaN;

  // If no date range filter is provided (e.g. period === "all"), full net rent is recognized
  if (!periodStart && !periodEnd) {
    return netRent;
  }

  const pStart = periodStart ? new Date(periodStart).getTime() : -Infinity;
  const pEnd = periodEnd ? new Date(periodEnd).getTime() : Infinity;

  // Handle missing, invalid, or degenerate dates in a filtered period
  if (isNaN(bookingStart) || isNaN(bookingEnd) || bookingEnd <= bookingStart) {
    const cTime = booking.createdAt ? new Date(booking.createdAt).getTime() : NaN;
    if (!isNaN(cTime) && cTime >= pStart && cTime <= pEnd) {
      return netRent;
    }
    return 0;
  }

  // Overlap window
  const overlapStart = Math.max(bookingStart, pStart);
  const overlapEnd = Math.min(bookingEnd, pEnd);

  if (overlapEnd <= overlapStart) {
    return 0;
  }

  const overlapDurationMs = overlapEnd - overlapStart;
  const totalDurationMs = bookingEnd - bookingStart;

  const ratio = Math.min(1, Math.max(0, overlapDurationMs / totalDurationMs));
  return netRent * ratio;
};

/**
 * Cash Inflow Calculation
 * Calculates actual cash or online payments received within [periodStart, periodEnd].
 * Used for bank reconciliation alongside accrual-based earned revenue.
 */
const calculateCashInflow = (booking, periodStart, periodEnd) => {
  if (!booking || booking.status === "cancelled") return 0;

  const pStart = periodStart ? new Date(periodStart).getTime() : -Infinity;
  const pEnd = periodEnd ? new Date(periodEnd).getTime() : Infinity;

  // 1. If explicit payments ledger exists on booking, sum payments inside period
  if (Array.isArray(booking.payments) && booking.payments.length > 0) {
    return booking.payments.reduce((sum, p) => {
      if (!p) return sum;
      const amt = Number(p.amount);
      if (isNaN(amt) || amt <= 0) return sum;

      const pTime = p.paid_at
        ? new Date(p.paid_at).getTime()
        : (booking.createdAt ? new Date(booking.createdAt).getTime() : 0);

      if (pTime >= pStart && pTime <= pEnd) {
        return sum + amt;
      }
      return sum;
    }, 0);
  }

  // 2. Legacy / upfront payment fallback when payments array was not recorded
  const cTime = booking.createdAt
    ? new Date(booking.createdAt).getTime()
    : (booking.start_datetime ? new Date(booking.start_datetime).getTime() : 0);

  if (cTime >= pStart && cTime <= pEnd) {
    const fin = getBookingFinancials(booking);
    return fin.paidAmount;
  }

  return 0;
};

module.exports = {
  NEW_FLOW_CUTOFF,
  isNewFlowBooking,
  getBookingFinancials,
  getBookingNetRent,
  calculateProratedRevenue,
  calculateCashInflow,
};

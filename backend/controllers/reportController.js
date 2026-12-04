const {
  NEW_FLOW_CUTOFF,
  calculateProratedRevenue,
  calculateCashInflow,
} = require("../utils/bookingFinancials");
const Booking = require("../models/Booking");
const Bike = require("../models/Bike");
const Cluster = require("../models/Cluster");
const Expense = require("../models/Expense");
const User = require("../models/User");
const mongoose = require("mongoose");
const { getUserAreaIds, getAreaScope } = require("../middleware/auth");
const {
  format,
  startOfDay,
  endOfDay,
  startOfWeek,
  endOfWeek,
  startOfMonth,
  endOfMonth,
  subDays,
} = require("date-fns");

exports.getBookingStats = async (req, res) => {
  try {
    const { period = "all", startDate, endDate } = req.query;

    // 1. Role Check: Reject Staff from accessing dashboard stats
    if (req.user && req.user.role === "staff") {
      return res.status(403).json({ message: "Access denied: Staff cannot access dashboard stats" });
    }

    // 2. Date filtering boundaries
    const now = new Date();
    let start = null;
    let end = null;

    if (startDate && endDate) {
      start = new Date(startDate);
      start.setHours(0, 0, 0, 0);

      end = new Date(endDate);
      end.setHours(23, 59, 59, 999);
    } else if (period !== "all") {
      if (period === "today") {
        start = startOfDay(now);
        end = endOfDay(now);
      } else if (period === "week") {
        start = startOfWeek(now);
        end = endOfWeek(now);
      } else if (period === "month") {
        start = startOfMonth(now);
        end = endOfMonth(now);
      }
    }

    // Cap accrual revenue cutoff to end of today so future days in the month/week are not counted upfront
    const todayEnd = endOfDay(now);
    const accrualEnd = end ? new Date(Math.min(end.getTime(), todayEnd.getTime())) : null;

    // 3. Construct unified query filters
    const conditions = [];

    if (start && end) {
      conditions.push({
        $or: [
          // Overlapping rentals (for pro-rated revenue and active on-road counts)
          { start_datetime: { $lte: end }, end_datetime: { $gte: start } },
          // Bookings created in period
          { createdAt: { $gte: start, $lte: end } },
          // Bookings with payment recorded in period
          { "payments.paid_at": { $gte: start, $lte: end } }
        ]
      });
    }

    // 4. Unified Area Scope (Super Admin Selector & Manager/Staff Access Control)
    const scope = getAreaScope(req);
    let bikeFilter = {};
    let expenseFilter = {};

    if (scope && scope.length > 0) {
      const areaBikes = await Bike.find({ area_id: { $in: scope } }).select("_id").lean();
      const areaBikeIds = areaBikes.map((b) => b._id);

      const areaClusters = await Cluster.find({ area_id: { $in: scope } }).select("_id").lean();
      const areaClusterIds = areaClusters.map((c) => c._id);

      conditions.push({
        $or: [
          { bike_id: { $in: areaBikeIds } },
          { cluster_id: { $in: areaClusterIds } }
        ]
      });

      bikeFilter.area_id = { $in: scope };

      const areaUsers = await User.find({
        $or: [
          { areaId: { $in: scope } },
          { assigned_areas: { $in: scope } }
        ]
      }).select("_id").lean();
      const userIdsInArea = areaUsers.map((u) => u._id);

      expenseFilter.$or = [
        { area_id: { $in: scope } },
        { created_by: { $in: [...userIdsInArea, req.user._id] } }
      ];
    }

    let query = {};
    if (conditions.length === 1) {
      query = conditions[0];
    } else if (conditions.length > 1) {
      query.$and = conditions;
    }

    const bookings = await Booking.find(query)
      .select("status total_amount extended_amount is_extension has_extension deposit_amount payments paid_amount payment_status start_datetime end_datetime createdAt bike_id cluster_id")
      .lean();

    const totalBikesCount = await Bike.countDocuments(bikeFilter);
    const availableBikesCount = await Bike.countDocuments({ ...bikeFilter, status: "available" });

    const expenses = await Expense.find(expenseFilter).select("expense_amount").lean();
    const totalExpensesAmount = expenses.reduce((sum, e) => sum + (e.expense_amount || 0), 0);

    // 5. Pro-Rated Earned Revenue (capped at accrualEnd) & Cash Inflow
    const earnedRevenue = bookings.reduce((sum, b) => {
      return sum + calculateProratedRevenue(b, start, accrualEnd);
    }, 0);

    const projectedRevenue = bookings.reduce((sum, b) => {
      return sum + calculateProratedRevenue(b, start, end);
    }, 0);

    const cashInflow = bookings.reduce((sum, b) => {
      return sum + calculateCashInflow(b, start, end);
    }, 0);

    // Active rentals actively on the road during the period
    const activeBookingsCount = bookings.filter((b) => {
      if (!["active", "confirmed", "extended"].includes(b.status)) return false;
      if (!start || !end) return true;
      const bStart = b.start_datetime ? new Date(b.start_datetime).getTime() : 0;
      const bEnd = b.end_datetime ? new Date(b.end_datetime).getTime() : 0;
      return bStart <= end.getTime() && bEnd >= start.getTime();
    }).length;

    // Bookings completed within the period
    const completedBookingsCount = bookings.filter((b) => {
      if (b.status !== "completed") return false;
      if (!start || !end) return true;
      const bEnd = b.end_datetime ? new Date(b.end_datetime).getTime() : 0;
      return bEnd >= start.getTime() && bEnd <= end.getTime();
    }).length;

    const pendingBookingsCount = bookings.filter((b) => b.status === "pending").length;
    const cancelledBookingsCount = bookings.filter((b) => b.status === "cancelled").length;

    // Total bookings initiated (created or started) in the period, excluding cancelled
    const totalBookingsCount = bookings.filter((b) => {
      if (b.status === "cancelled") return false;
      if (!start || !end) return true;
      const bStart = b.start_datetime ? new Date(b.start_datetime).getTime() : 0;
      const cTime = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return (bStart >= start.getTime() && bStart <= end.getTime()) ||
             (cTime >= start.getTime() && cTime <= end.getTime());
    }).length;

    const roundedRevenue = Math.round(earnedRevenue);
    const roundedProjectedRevenue = Math.round(projectedRevenue);
    const roundedInflow = Math.round(cashInflow);

    const stats = {
      total_bookings: totalBookingsCount,
      pending_bookings: pendingBookingsCount,
      active_bookings: activeBookingsCount,
      completed_bookings: completedBookingsCount,
      cancelled_bookings: cancelledBookingsCount,
      total_revenue: roundedRevenue, // Preserved for backwards compatibility with existing UI
      earned_revenue: roundedRevenue,
      projected_month_revenue: roundedProjectedRevenue,
      cash_inflow: roundedInflow,
      total_bikes: totalBikesCount,
      available_bikes: availableBikesCount,
      total_expenses: totalExpensesAmount,
    };

    res.json(stats);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// 2. Revenue per Bike (Top Performers)
exports.getBikeRevenueReport = async (req, res) => {
  try {
    const { fromDate, toDate } = req.query;

    let periodStart = null;
    let periodEnd = null;

    if (fromDate) {
      periodStart = new Date(fromDate);
      periodStart.setHours(0, 0, 0, 0);
    }
    if (toDate) {
      periodEnd = new Date(toDate);
      periodEnd.setHours(23, 59, 59, 999);
    }

    const conditions = [
      { status: { $in: ["confirmed", "active", "completed", "extended"] } }
    ];

    if (periodStart && periodEnd) {
      conditions.push({
        start_datetime: { $lte: periodEnd },
        end_datetime: { $gte: periodStart }
      });
    } else if (periodStart) {
      conditions.push({ end_datetime: { $gte: periodStart } });
    } else if (periodEnd) {
      conditions.push({ start_datetime: { $lte: periodEnd } });
    }

    const scope = getAreaScope(req);
    if (scope && scope.length > 0) {
      const areaBikes = await Bike.find({ area_id: { $in: scope } }).select("_id").lean();
      const areaBikeIds = areaBikes.map((b) => b._id);
      conditions.push({ bike_id: { $in: areaBikeIds } });
    }

    const matchQuery = conditions.length === 1 ? conditions[0] : { $and: conditions };

    const bookings = await Booking.find(matchQuery)
      .populate("bike_id", "model number_plate bike_owner")
      .select("bike_id status total_amount extended_amount is_extension has_extension start_datetime end_datetime createdAt")
      .lean();

    const bikeStatsMap = new Map();

    for (const b of bookings) {
      if (!b.bike_id) continue;
      const bikeObj = b.bike_id;
      const bikeIdStr = (bikeObj._id || bikeObj).toString();

      if (!bikeStatsMap.has(bikeIdStr)) {
        bikeStatsMap.set(bikeIdStr, {
          _id: bikeObj._id || bikeObj,
          model: bikeObj.model || "Unknown",
          number_plate: bikeObj.number_plate || "N/A",
          bike_owner: bikeObj.bike_owner || "",
          total_bookings: 0,
          total_revenue: 0,
          total_hours: 0,
        });
      }

      const stat = bikeStatsMap.get(bikeIdStr);
      const rev = calculateProratedRevenue(b, periodStart, periodEnd);

      const bStart = b.start_datetime ? new Date(b.start_datetime).getTime() : NaN;
      const bEnd = b.end_datetime ? new Date(b.end_datetime).getTime() : NaN;
      let oHours = 0;

      if (!isNaN(bStart) && !isNaN(bEnd) && bEnd > bStart) {
        const pStart = periodStart ? periodStart.getTime() : bStart;
        const pEnd = periodEnd ? periodEnd.getTime() : bEnd;
        const oStart = Math.max(bStart, pStart);
        const oEnd = Math.min(bEnd, pEnd);
        if (oEnd > oStart) {
          oHours = (oEnd - oStart) / 3600000;
        }
      }

      stat.total_bookings += 1;
      stat.total_revenue += rev;
      stat.total_hours += oHours;
    }

    const report = Array.from(bikeStatsMap.values())
      .map((stat) => ({
        ...stat,
        total_revenue: Math.round(stat.total_revenue),
        total_hours: Number(stat.total_hours.toFixed(1)),
      }))
      .sort((a, b) => b.total_revenue - a.total_revenue);

    res.json(report);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// 3. Idle Bikes (No bookings in 30 days)
exports.getIdleBikesReport = async (req, res) => {
  try {
    const thirtyDaysAgo = subDays(new Date(), 30);

    const activeBookingBikeIds = await Booking.distinct("bike_id", {
      start_datetime: { $gte: thirtyDaysAgo },
      status: { $in: ["confirmed", "active", "completed"] },
    });

    const filter = { _id: { $nin: activeBookingBikeIds } };
    const scope = getAreaScope(req);
    if (scope && scope.length > 0) {
      filter.area_id = { $in: scope };
    }

    const idleBikes = await Bike.find(filter);

    res.json(idleBikes);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// 4. Daily Revenue Trend (for Recharts)
exports.getDailyRevenueReport = async (req, res) => {
  try {
    const parsedDays = parseInt(req.query.days, 10);
    const days = Number.isInteger(parsedDays) && parsedDays > 0 ? Math.min(parsedDays, 365) : 30;
    const now = new Date();

    const dayBuckets = [];
    for (let i = days - 1; i >= 0; i--) {
      const d = subDays(now, i);
      dayBuckets.push({
        dateStr: format(d, "yyyy-MM-dd"),
        dayStart: startOfDay(d),
        dayEnd: endOfDay(d),
      });
    }

    const overallStart = dayBuckets[0].dayStart;
    const overallEnd = dayBuckets[dayBuckets.length - 1].dayEnd;

    const conditions = [
      { status: { $in: ["confirmed", "active", "completed", "extended"] } },
      { start_datetime: { $lte: overallEnd } },
      { end_datetime: { $gte: overallStart } }
    ];

    const scope = getAreaScope(req);
    if (scope && scope.length > 0) {
      const areaBikes = await Bike.find({ area_id: { $in: scope } }).select("_id").lean();
      const areaBikeIds = areaBikes.map((b) => b._id);

      const areaClusters = await Cluster.find({ area_id: { $in: scope } }).select("_id").lean();
      const areaClusterIds = areaClusters.map((c) => c._id);

      conditions.push({
        $or: [
          { bike_id: { $in: areaBikeIds } },
          { cluster_id: { $in: areaClusterIds } }
        ]
      });
    }

    const matchQuery = { $and: conditions };

    const overlappingBookings = await Booking.find(matchQuery)
      .select("status total_amount extended_amount is_extension has_extension start_datetime end_datetime createdAt")
      .lean();

    const parsedBookings = overlappingBookings.map((b) => ({
      booking: b,
      startMs: b.start_datetime ? new Date(b.start_datetime).getTime() : 0,
      endMs: b.end_datetime ? new Date(b.end_datetime).getTime() : 0,
    }));

    const report = dayBuckets.map((bucket) => {
      let dayRevenue = 0;
      let activeCount = 0;
      const bucketStartMs = bucket.dayStart.getTime();
      const bucketEndMs = bucket.dayEnd.getTime();

      for (const item of parsedBookings) {
        const isOverlapping = item.startMs <= bucketEndMs && item.endMs >= bucketStartMs;
        if (isOverlapping) {
          activeCount += 1;
        }
        const rev = calculateProratedRevenue(item.booking, bucket.dayStart, bucket.dayEnd);
        if (rev > 0) {
          dayRevenue += rev;
        }
      }

      return {
        date: bucket.dateStr,
        revenue: Math.round(dayRevenue),
        bookings_count: activeCount,
      };
    });

    res.json(report);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};


// Get bookings ending in the next 60 minutes
// exports.getEndingSoon = async (req, res) => {
//   try {
//     const now = new Date();
//     const oneHourLater = new Date(now.getTime() + 60 * 60 * 1000);

//     // Find active bookings where end time is between NOW and 1 HOUR from now
//     const bookings = await Booking.find({
//       status: 'active',
//       end_datetime: { 
//         $gte: now, 
//         $lte: oneHourLater 
//       }
//     })
//     .populate('bike_id', 'model number_plate image_url')
//     .populate('customer_id', 'name phone')
//     .sort({ end_datetime: 1 });

//     // Calculate minutes remaining on the server for accuracy
//     const results = bookings.map(booking => {
//       const remaining = Math.round(
//         (new Date(booking.end_datetime).getTime() - now.getTime()) / (60 * 1000)
//       );
      
//       return {
//         ...booking._doc,
//         minutesRemaining: remaining > 0 ? remaining : 0
//       };
//     });

//     res.json(results);
//   } catch (error) {
//     res.status(500).json({ error: error.message });
//   }
// };

exports.getEndingSoon = async (req, res) => {
  try {
    const now = new Date();

    // 1-3 days window for active ending-soon bookings
    const threeDaysLater = new Date(
      now.getTime() + 3 * 24 * 60 * 60 * 1000
    );

    let query = {
      status: "active",
      end_datetime: {
        $gte: now,
        $lte: threeDaysLater,
      },
    };

    // Unified Area Scope Isolation (Super Admin Area Switcher + Manager/Staff Access)
    const scope = getAreaScope(req);
    if (scope && scope.length > 0) {
      const scopeObjectIds = scope
        .filter((id) => mongoose.Types.ObjectId.isValid(id))
        .map((id) => new mongoose.Types.ObjectId(id));
      const scopeFilter = { $in: [...scope, ...scopeObjectIds] };

      const areaBikes = await Bike.find({ area_id: scopeFilter }).select("_id").lean();
      const areaBikeIds = areaBikes.map((b) => b._id);

      const areaClusters = await Cluster.find({ area_id: scopeFilter }).select("_id").lean();
      const areaClusterIds = areaClusters.map((c) => c._id);

      query.$or = [
        { bike_id: { $in: areaBikeIds } },
        { cluster_id: { $in: areaClusterIds } }
      ];
    }

    // Find active bookings ending soon with populated area details
    const bookings = await Booking.find(query)
      .populate({
        path: "bike_id",
        select: "model number_plate image_url area_id",
        populate: {
          path: "area_id",
          select: "name city",
        },
      })
      .populate("customer_id", "name phone")
      .populate({
        path: "cluster_id",
        select: "name area_id",
        populate: {
          path: "area_id",
          select: "name city",
        },
      })
      .sort({ end_datetime: 1 });

    // Calculate remaining time and attach area name
    const results = bookings.map((booking) => {
      const remainingMinutes = Math.round(
        (new Date(booking.end_datetime).getTime() - now.getTime()) / (60 * 1000)
      );

      const remainingDays = Math.ceil(remainingMinutes / (60 * 24));

      const areaObj =
        booking.bike_id?.area_id ||
        booking.cluster_id?.area_id ||
        null;

      const areaName = areaObj?.name
        ? `${areaObj.name}${areaObj.city ? ` (${areaObj.city})` : ""}`
        : null;

      return {
        ...booking._doc,
        areaName,
        minutesRemaining: remainingMinutes > 0 ? remainingMinutes : 0,
        daysRemaining: remainingDays > 0 ? remainingDays : 0,
      };
    });

    res.json(results);
  } catch (error) {
    res.status(500).json({
      error: error.message,
    });
  }
};

// Get a history of bookings that expired in the last 24 hours
exports.getRecentlyExpired = async (req, res) => {
  try {
    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);

    const query = {
      end_datetime: { $gte: yesterday, $lt: new Date() },
      status: { $in: ['completed', 'active'] } // Showing recently ended or overdue
    };

    const scope = getAreaScope(req);
    if (scope && scope.length > 0) {
      const areaBikes = await Bike.find({ area_id: { $in: scope } }).select("_id").lean();
      const areaBikeIds = areaBikes.map((b) => b._id);
      query.bike_id = { $in: areaBikeIds };
    }

    const expired = await Booking.find(query)
    .populate('bike_id', 'model number_plate')
    .populate('customer_id', 'name phone')
    .sort({ end_datetime: -1 });

    res.json(expired);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};
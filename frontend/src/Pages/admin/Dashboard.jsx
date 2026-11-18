import { motion, AnimatePresence } from "framer-motion";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "../../components/ui/card";
import {
  useBookingStats,
  useDailyRevenueReport,
  useIdleBikesReport,
  useActiveBookingsEndingSoon,
} from "../../hooks/useReports";
import { useBookings } from "../../hooks/useBooking";
import { useBikes } from "../../hooks/useBikes";
import {
  Bike,
  Calendar,
  DollarSign,
  Clock,
  AlertTriangle,
  TrendingUp,
  Bell,
  Timer,
  MapPin,
  Phone,
  ChevronDown,
  ChevronUp,
  Repeat,
  ArrowRight,
  ArrowLeft,
  Search,
  ExternalLink,
  CalendarDays,
  CreditCard,
  IndianRupee,
} from "lucide-react";
import { format } from "date-fns";
import { Badge } from "../../components/ui/badge";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { useNavigate } from "react-router-dom";
import { Dialog, DialogContent, DialogTitle } from "../../components/ui/dialog";
import { useState, useMemo } from "react";
import { useAuth } from "../../lib/AuthProvider";
import { getBookingFinancials } from "../../lib/bookingFinancials";

const statusColors = {
  pending: "bg-yellow-100 dark:bg-yellow-950/40 text-yellow-800 dark:text-yellow-400 border border-yellow-300 dark:border-yellow-700/40",
  confirmed: "bg-blue-100 dark:bg-blue-950/40 text-blue-800 dark:text-blue-400 border border-blue-300 dark:border-blue-700/40",
  active: "bg-green-100 dark:bg-green-950/40 text-green-800 dark:text-green-400 border border-green-300 dark:border-green-700/40",
  completed: "bg-gray-100 dark:bg-gray-800 text-gray-800 dark:text-gray-300 border border-gray-300 dark:border-gray-700/40",
  cancelled: "bg-red-100 dark:bg-red-950/40 text-red-800 dark:text-red-400 border border-red-300 dark:border-red-700/40",
  extended: "bg-indigo-100 dark:bg-indigo-950/40 text-indigo-800 dark:text-indigo-400 border border-indigo-300 dark:border-indigo-700/40",
};

export default function Dashboard() {
  const navigate = useNavigate();
  const { user, role } = useAuth();

  const [selectedFleet, setSelectedFleet] = useState(null);
  const [fleetSearch, setFleetSearch] = useState("");

  // 🎯 State for Monthly Parent & Extensions Tracker
  const [selectedMonth, setSelectedMonth] = useState(new Date());
  const [monthlySearch, setMonthlySearch] = useState("");
  const [monthlyFilter, setMonthlyFilter] = useState("all"); // "all" | "extended_only" | "active"
  const [expandedParents, setExpandedParents] = useState(new Set());
  const [monthlyPage, setMonthlyPage] = useState(1);
  const MONTHLY_PAGE_SIZE = 8;

  const toggleParentExpand = (parentId) => {
    setExpandedParents((prev) => {
      const next = new Set(prev);
      if (next.has(parentId)) {
        next.delete(parentId);
      } else {
        next.add(parentId);
      }
      return next;
    });
  };

  const isStaff = role === "staff";

  // Data fetching (disabled for staff to prevent 403 errors & unwanted requests)
  const { data: stats } = useBookingStats("month", null, null, { enabled: !isStaff });
  const { data: todayStats } = useBookingStats("today", null, null, { enabled: !isStaff });
  const { data: recentBookings } = useBookings("all", { enabled: !isStaff });
  const { data: bikes } = useBikes({}, { enabled: !isStaff });
  const { data: idleBikes } = useIdleBikesReport({ enabled: !isStaff });
  const { data: dailyRevenue } = useDailyRevenueReport(14, { enabled: !isStaff });
  const { data: expiringBookings } = useActiveBookingsEndingSoon();

  // Group all bookings of the selected month into Parents and their linked Child Extensions
  const monthlyData = useMemo(() => {
    if (!recentBookings || !Array.isArray(recentBookings)) {
      return {
        parents: [],
        childrenByParentId: new Map(),
        stats: { totalParents: 0, totalExtensions: 0, totalRevenue: 0, activeCount: 0 },
      };
    }

    const selYear = selectedMonth.getFullYear();
    const selMonth = selectedMonth.getMonth();

    // Group child extensions by parent ID
    const childrenByParentId = new Map();
    recentBookings.forEach((b) => {
      if (b.is_extension || b.parent_booking_id) {
        const parentId = String(b.parent_booking_id?._id || b.parent_booking_id);
        if (parentId) {
          if (!childrenByParentId.has(parentId)) {
            childrenByParentId.set(parentId, []);
          }
          childrenByParentId.get(parentId).push(b);
        }
      }
    });

    // Sort child extensions chronologically
    childrenByParentId.forEach((children) => {
      children.sort((a, b) => new Date(a.start_datetime) - new Date(b.start_datetime));
    });

    // Parent bookings for the selected month
    const parents = recentBookings.filter((b) => {
      if (b.is_extension) return false;

      const bDate = b.createdAt ? new Date(b.createdAt) : new Date(b.start_datetime);
      const isCreatedThisMonth = bDate.getFullYear() === selYear && bDate.getMonth() === selMonth;

      const children = childrenByParentId.get(String(b._id)) || [];
      const hasChildThisMonth = children.some((c) => {
        const cDate = c.createdAt ? new Date(c.createdAt) : new Date(c.start_datetime);
        return cDate.getFullYear() === selYear && cDate.getMonth() === selMonth;
      });

      return isCreatedThisMonth || hasChildThisMonth;
    });

    // Sort parents newest first
    parents.sort((a, b) => {
      const dateA = a.createdAt ? new Date(a.createdAt) : new Date(a.start_datetime);
      const dateB = b.createdAt ? new Date(b.createdAt) : new Date(b.start_datetime);
      return dateB - dateA;
    });

    // Calculate monthly KPIs
    let totalExtensions = 0;
    let totalRevenue = 0;
    let activeCount = 0;

    parents.forEach((p) => {
      totalRevenue += Number(p.total_amount || 0);
      if (p.status === "active" || p.status === "extended") activeCount++;

      const children = childrenByParentId.get(String(p._id)) || [];
      totalExtensions += children.length;
      children.forEach((c) => {
        totalRevenue += Number(c.total_amount || 0);
        if (c.status === "active") activeCount++;
      });
    });

    return {
      parents,
      childrenByParentId,
      stats: {
        totalParents: parents.length,
        totalExtensions,
        totalRevenue,
        activeCount,
      },
    };
  }, [recentBookings, selectedMonth]);

  const filteredParents = useMemo(() => {
    return monthlyData.parents.filter((p) => {
      const children = monthlyData.childrenByParentId.get(String(p._id)) || [];

      // Filter tabs: "all" | "extended_only" | "active"
      if (monthlyFilter === "extended_only" && children.length === 0 && !p.has_extension) {
        return false;
      }
      if (monthlyFilter === "active" && p.status !== "active" && p.status !== "extended") {
        return false;
      }

      // Search query
      if (!monthlySearch.trim()) return true;
      const q = monthlySearch.toLowerCase().trim();
      const cName = (p.customer_name || p.customers?.name || "").toLowerCase();
      const cPhone = (p.contact_number || p.customers?.phone || "").toLowerCase();
      const bModel = (p.vehicle_make_model || p.bikes?.model || "").toLowerCase();
      const bPlate = (p.bikes?.number_plate || "").toLowerCase();
      const idMatch = p._id?.toLowerCase().includes(q);

      return cName.includes(q) || cPhone.includes(q) || bModel.includes(q) || bPlate.includes(q) || idMatch;
    });
  }, [monthlyData, monthlyFilter, monthlySearch]);

  // Special Staff Dashboard View: Only show "Bookings Ending Soon" for staff's assigned area
  if (isStaff) {
    const staffAreaName = user?.areaId?.name || user?.assigned_areas?.[0]?.name;

    return (
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-3xl font-display text-gradient-sunset">
                Dashboard
              </h1>
              {staffAreaName && (
                <Badge className="bg-amber-500/20 text-amber-400 border border-amber-500/30 text-xs py-1 px-2.5 rounded-full font-medium">
                  📍 {staffAreaName} Area
                </Badge>
              )}
            </div>
            <p className="text-muted-foreground mt-1">
              Showing active bookings ending soon for {staffAreaName || "assigned area"}.
            </p>
          </div>
          <p className="text-sm text-muted-foreground">
            {format(new Date(), "EEEE, MMMM d, yyyy")}
          </p>
        </div>

        {/* Bookings Ending Soon Card for Staff */}
        <Card className="bg-orange-950/20 border-orange-500/30 shadow-lg">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-orange-700 dark:text-orange-400">
              <motion.div
                animate={{ rotate: [0, 10, -10, 0] }}
                transition={{
                  duration: 0.5,
                  repeat: Infinity,
                  repeatDelay: 2,
                }}
              >
                <Bell className="w-5 h-5" />
              </motion.div>
              Bookings Ending Soon {staffAreaName ? `(${staffAreaName})` : ""}
              <Badge className="bg-orange-500 text-white ml-2">
                {expiringBookings?.length || 0}
              </Badge>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {expiringBookings && expiringBookings.length > 0 ? (
              <div className="space-y-2 max-h-[600px] overflow-y-auto pr-2 custom-scrollbar">
                {expiringBookings.map((booking, index) => {
                  const hours = Math.floor(booking.minutesRemaining / 60);
                  const mins = booking.minutesRemaining % 60;
                  const timeDisplay =
                    hours > 0 ? `${hours}h ${mins}m` : `${mins}m`;

                  return (
                    <motion.div
                      key={booking._id}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: index * 0.05 }}
                      className={`flex items-center justify-between p-3.5 rounded-lg border shadow-sm ${
                        booking.minutesRemaining <= 30
                          ? "bg-red-900/20 border-red-200"
                          : "bg-gray-800 border-orange-100"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className={`p-2.5 rounded-lg ${
                            booking.minutesRemaining <= 30
                              ? "bg-red-200"
                              : "bg-orange-200"
                          }`}
                        >
                          <Timer
                            className={`w-5 h-5 ${
                              booking.minutesRemaining <= 30
                                ? "text-red-600"
                                : "text-orange-600"
                            }`}
                          />
                        </div>
                        <div>
                          <p className="font-semibold text-foreground">
                            {booking.bike_id?.model} — {booking.bike_id?.number_plate}
                          </p>
                          <p className="text-sm text-muted-foreground">
                            Customer: {booking.customer_id?.name || "N/A"}
                          </p>
                          {(booking.areaName || booking.bike_id?.area_id?.name || booking.cluster_id?.area_id?.name) && (
                            <p className="text-xs text-primary font-medium flex items-center gap-1 mt-0.5">
                              <MapPin className="w-3 h-3 text-primary inline" />
                              Area: {booking.areaName || booking.bike_id?.area_id?.name || booking.cluster_id?.area_id?.name}
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="text-right">
                          <p
                            className={`font-bold ${
                              booking.minutesRemaining <= 30
                                ? "text-red-600"
                                : "text-orange-600"
                            }`}
                          >
                            {timeDisplay} left
                          </p>
                          <p className="text-xs text-muted-foreground">
                            Ends: {format(new Date(booking.end_datetime), "h:mm a")}
                          </p>
                        </div>
                        {booking.customer_id?.phone && (
                          <a
                            href={`tel:${booking.customer_id.phone}`}
                            className="p-2 bg-green-500 text-white rounded-full hover:bg-green-600 transition-colors shadow-md"
                            title={`Call ${booking.customer_id?.name}`}
                          >
                            <Phone className="w-4 h-4" />
                          </a>
                        )}
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <Timer className="w-12 h-12 text-muted-foreground mb-3 opacity-40" />
                <p className="text-lg font-medium text-foreground">
                  No Bookings Ending Soon
                </p>
                <p className="text-sm text-muted-foreground max-w-sm mt-1">
                  All active rentals in {staffAreaName || "your area"} are running on schedule.
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  // Fleet logic
  // const availableBikes = bikes?.filter(b => b.status === 'available').length || 0;
  // const bookedBikes = bikes?.filter(b => b.status === 'booked').length || 0;
  // const maintenanceBikes = bikes?.filter(b => b.status === 'maintenance').length || 0;

  // ===============================
  // CLEAN PROFESSIONAL FLEET LOGIC
  // ===============================

  // // Current time
  // const currentTime = new Date();

  // // Active rentals (rename to avoid conflicts)
  // const activeRentals =
  //   recentBookings?.filter((booking) => {
  //     if (booking.status !== "active") return false;

  //     const start = new Date(booking.start_datetime);

  //     const end = new Date(booking.end_datetime);

  //     return start <= currentTime && end >= currentTime;
  //   }) || [];

  // // Get rented bike IDs
  // const rentedBikeIds = new Set(
  //   activeRentals.map((booking) => booking.bike_id?._id || booking.bike_id),
  // );

  // // Maintenance bikes
  // const maintenanceBikeList =
  //   bikes?.filter((bike) => bike.status === "maintenance") || [];

  // // Available bikes
  // const availableBikeList =
  //   bikes?.filter(
  //     (bike) => !rentedBikeIds.has(bike._id) && bike.status !== "maintenance",
  //   ) || [];

  // // Rented bikes list
  // const rentedBikeList = activeRentals;

  // // Counts
  // const availableBikes = availableBikeList.length;

  // const bookedBikes = rentedBikeList.length;

  // const maintenanceBikes = maintenanceBikeList.length;

  // ===============================
  // CLEAN PROFESSIONAL FLEET LOGIC
  // ===============================

  const currentTime = new Date();

  // Active rentals
  // const activeRentals =
  //   recentBookings?.filter((booking) => {
  //     if (booking.status !== "active") return false;

  //     const start = new Date(booking.start_datetime);

  //     const end = new Date(booking.end_datetime);

  //     return start <= currentTime && end >= currentTime;
  //   }) || [];


  // Active rentals (status-based)

  // const activeRentals =
  //   bookings?.filter(
  //     (booking) =>
  //       booking.status === "active"
  //   ) || [];


  //   // Rented Bike IDs
  //   const rentedBikeIds = new Set(
  //     activeRentals.map((booking) => booking.bike_id?._id || booking.bike_id),
  //   );

  //   // Maintenance Bikes
  //   const maintenanceBikeList =
  //     bikes?.filter((bike) => bike.status === "maintenance") || [];

  //   // Available Bikes
  //   const availableBikeList =
  //     bikes?.filter(
  //       (bike) => !rentedBikeIds.has(bike._id) && bike.status !== "maintenance",
  //     ) || [];

  //   // ✅ THIS FIXES YOUR ERROR
  //   const bookedBikeList = activeRentals;

  //   // Counts
  //   const availableBikes = availableBikeList.length;

  //   const bookedBikes = bookedBikeList.length;

  //   const maintenanceBikes = maintenanceBikeList.length;



  // ===============================
  // PROFESSIONAL FLEET LOGIC
  // ===============================

  // Active rentals (status-based)

  // ✅ STATUS-BASED ACTIVE RENTALS

  // const activeRentals =
  //   bookings?.filter(
  //     (booking) =>
  //       booking.status === "active"
  //   ) || [];

  // // Get rented bike IDs

  // const rentedBikeIds = new Set(
  //   activeRentals.map(
  //     (booking) =>
  //       booking.bike_id?._id ||
  //       booking.bike_id
  //   )
  // );

  // // Maintenance bikes

  // const maintenanceBikeList =
  //   (bikes || []).filter(
  //     (bike) =>
  //       bike.status === "maintenance"
  //   );

  // // Available bikes

  // const availableBikeList =
  //   (bikes || []).filter(
  //     (bike) =>
  //       !rentedBikeIds.has(bike._id) &&
  //       bike.status !== "maintenance"
  //   );

  // // Booked bikes

  // const bookedBikeList =
  //   activeRentals;

  // // Counts

  // const availableBikes =
  //   availableBikeList.length;

  // const bookedBikes =
  //   bookedBikeList.length;

  // const maintenanceBikes =
  //   maintenanceBikeList.length;



  // ===============================
  // FINAL PROFESSIONAL FLEET LOGIC
  // ===============================

  // Active rentals (STATUS ONLY)

  const activeRentals =
    (recentBookings || []).filter(
      (booking) =>
        booking.status === "active"
    );

  // Rented bike IDs

  const rentedBikeIds = new Set(
    activeRentals
      .map(
        (booking) =>
          booking.bike_id?._id ||
          booking.bike_id
      )
      .filter(Boolean)
      .flatMap((id) => [String(id), id])
  );

  // Maintenance bikes

  const maintenanceBikeList =
    (bikes || []).filter(
      (bike) =>
        bike.status === "maintenance"
    );

  // Available bikes

  const availableBikeList =
    (bikes || []).filter(
      (bike) =>
        !rentedBikeIds.has(String(bike._id)) &&
        !rentedBikeIds.has(bike._id) &&
        bike.status !== "maintenance"
    );

  // Booked bikes from the fleet
  const bookedBikeListInFleet =
    (bikes || []).filter(
      (bike) =>
        (rentedBikeIds.has(String(bike._id)) || rentedBikeIds.has(bike._id)) &&
        bike.status !== "maintenance"
    );

  const bookedBikeList = activeRentals.filter((booking) => {
    const bId = booking.bike_id?._id || booking.bike_id;
    return (
      bId &&
      (bikes || []).some(
        (b) =>
          (String(b._id) === String(bId) || b._id === bId) &&
          b.status !== "maintenance"
      )
    );
  });

  // Counts

  const availableBikes =
    availableBikeList.length;

  const bookedBikes =
    bookedBikeListInFleet.length;

  const maintenanceBikes =
    maintenanceBikeList.length;


  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-3xl font-display text-gradient-sunset">
              Dashboard
            </h1>
            {user?.areaId?.name && (
              <Badge className="bg-amber-500/20 text-amber-400 border border-amber-500/30 text-xs py-1 px-2.5 rounded-full font-medium">
                📍 {user.areaId.name} Area
              </Badge>
            )}
          </div>
          <p className="text-muted-foreground">
            {role === "manager"
              ? `Showing real-time rental overview for ${user?.areaId?.name || "assigned area"}`
              : "Welcome back! Here's your rental overview."}
          </p>
        </div>
        <p className="text-sm text-muted-foreground">
          {format(new Date(), "EEEE, MMMM d, yyyy")}
        </p>
      </div>

      {/* Expiring Bookings Alert - Live Notification Logic */}
      {/* <AnimatePresence>
        {expiringBookings && expiringBookings.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: -20, height: 0 }}
            animate={{ opacity: 1, y: 0, height: "auto" }}
            exit={{ opacity: 0, y: -20, height: 0 }}
            className="overflow-hidden"
          >
            <Card className="border-orange-300 bg-orange-50 dark:bg-orange-950/20 shadow-lg">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-orange-700 dark:text-orange-400">
                  <motion.div
                    animate={{ rotate: [0, 10, -10, 0] }}
                    transition={{
                      duration: 0.5,
                      repeat: Infinity,
                      repeatDelay: 2,
                    }}
                  >
                    <Bell className="w-5 h-5" />
                  </motion.div>
                  Bookings Ending Soon
                  <Badge className="bg-orange-500 text-white ml-2">
                    {expiringBookings.length}
                  </Badge>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {expiringBookings.slice(0, 5).map((booking, index) => (
                    <motion.div
                      key={booking._id}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: index * 0.1 }}
                      className={`flex items-center justify-between p-3 rounded-lg border shadow-sm ${
                        booking.minutesRemaining <= 30
                          ? "bg-red-50 dark:bg-red-900/20 border-red-200"
                          : "bg-white dark:bg-gray-800 border-orange-100"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className={`p-2 rounded-lg ${
                            booking.minutesRemaining <= 30
                              ? "bg-red-200"
                              : "bg-orange-200"
                          }`}
                        >
                          <Timer
                            className={`w-4 h-4 ${
                              booking.minutesRemaining <= 30
                                ? "text-red-600"
                                : "text-orange-600"
                            }`}
                          />
                        </div>
                        <div>
                          <p className="font-medium text-foreground">
                            {booking.bike_id?.model} —{" "}
                            {booking.bike_id?.number_plate}
                          </p>
                          <p className="text-sm text-muted-foreground">
                            Customer: {booking.customer_id?.name}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="text-right">
                          <p
                            className={`font-bold ${
                              booking.minutesRemaining <= 30
                                ? "text-red-600"
                                : "text-orange-600"
                            }`}
                          >
                            {booking.minutesRemaining} min left
                          </p>
                          <p className="text-xs text-muted-foreground">
                            Ends:{" "}
                            {format(new Date(booking.end_datetime), "h:mm a")}
                          </p>
                        </div>
                        <a
                          href={`tel:${booking.customer_id?.phone}`}
                          className="p-2 bg-green-500 text-white rounded-full hover:bg-green-600 transition-colors shadow-md"
                        >
                          <Phone className="w-4 h-4" />
                        </a>
                      </div>
                    </motion.div>
                  ))}
                </div>
                {expiringBookings.length > 5 && (
                  <Button
                    variant="ghost"
                    className="w-full mt-2 text-orange-600 hover:bg-orange-100"
                    onClick={() =>
                      navigate("/admin/panel/bookings?status=active")
                    }
                  >
                    View all {expiringBookings.length} expiring bookings
                  </Button>
                )}
              </CardContent>
            </Card>
          </motion.div>
        )}
      </AnimatePresence> */}

      {/* Expiring Bookings Alert - Live Notification Logic */}
      <AnimatePresence>
        {expiringBookings && expiringBookings.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: -20, height: 0 }}
            animate={{ opacity: 1, y: 0, height: "auto" }}
            exit={{ opacity: 0, y: -20, height: 0 }}
            className="overflow-hidden"
          >
            <Card className=" bg-orange-950/20 shadow-lg">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-orange-700 dark:text-orange-400">
                  <motion.div
                    animate={{ rotate: [0, 10, -10, 0] }}
                    transition={{
                      duration: 0.5,
                      repeat: Infinity,
                      repeatDelay: 2,
                    }}
                  >
                    <Bell className="w-5 h-5" />
                  </motion.div>
                  Bookings Ending Soon
                  <Badge className="bg-orange-500 text-white ml-2">
                    {expiringBookings.length}
                  </Badge>
                </CardTitle>
              </CardHeader>
              <CardContent>
                {/* Added max-height and overflow to handle "all" bikes without breaking layout */}
                <div className="space-y-2 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
                  {expiringBookings.map((booking, index) => {
                    // Helper to format large minute values
                    const hours = Math.floor(booking.minutesRemaining / 60);
                    const mins = booking.minutesRemaining % 60;
                    const timeDisplay =
                      hours > 0 ? `${hours}h ${mins}m` : `${mins}m`;

                    return (
                      <motion.div
                        key={booking._id}
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: index * 0.05 }}
                        className={`flex items-center justify-between p-3 rounded-lg border shadow-sm ${booking.minutesRemaining <= 30
                            ? " bg-red-900/20 border-red-200"
                            : "bg-gray-800 border-orange-100"
                          }`}
                      >
                        <div className="flex items-center gap-3">
                          <div
                            className={`p-2 rounded-lg ${booking.minutesRemaining <= 30
                                ? "bg-red-200"
                                : "bg-orange-200"
                              }`}
                          >
                            <Timer
                              className={`w-4 h-4 ${booking.minutesRemaining <= 30
                                  ? "text-red-600"
                                  : "text-orange-600"
                                }`}
                            />
                          </div>
                          <div>
                            <p className="font-medium text-foreground">
                              {booking.bike_id?.model} —{" "}
                              {booking.bike_id?.number_plate}
                            </p>
                            <p className="text-sm text-muted-foreground">
                              Customer: {booking.customer_id?.name || "N/A"}
                            </p>
                            {(booking.areaName || booking.bike_id?.area_id?.name || booking.cluster_id?.area_id?.name) && (
                              <p className="text-xs text-primary font-medium flex items-center gap-1 mt-0.5">
                                <MapPin className="w-3 h-3 text-primary inline" />
                                Area: {booking.areaName || booking.bike_id?.area_id?.name || booking.cluster_id?.area_id?.name}
                              </p>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <div className="text-right">
                            <p
                              className={`font-bold ${booking.minutesRemaining <= 30
                                  ? "text-red-600"
                                  : "text-orange-600"
                                }`}
                            >
                              {timeDisplay} left
                            </p>
                            <p className="text-xs text-muted-foreground">
                              Ends:{" "}
                              {format(new Date(booking.end_datetime), "h:mm a")}
                            </p>
                          </div>
                          <a
                            href={`tel:${booking.customer_id?.phone}`}
                            className="p-2 bg-green-500 text-white rounded-full hover:bg-green-600 transition-colors shadow-md"
                          >
                            <Phone className="w-4 h-4" />
                          </a>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Statistics Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            title: "Total Bookings (Month)",
            val: stats?.total_bookings,
            icon: Calendar,
            gradient: "from-blue-500 to-blue-600",
          },
          {
            title: "Revenue (Month)",
            val: `₹${stats?.total_revenue?.toLocaleString()}`,
            icon: DollarSign,
            gradient: "from-green-500 to-green-600",
            hideForStaff: true,
          },
          {
            title: "Active Bookings",
            val: stats?.active_bookings,
            icon: TrendingUp,
            gradient: "from-orange-500 to-orange-600",
          },
          {
            title: "Pending Approval",
            val: stats?.pending_bookings,
            icon: Clock,
            gradient: "from-purple-500 to-purple-600",
          },
          // ].map((item, i) => (
        ]
          .filter((item) => !(role === "staff" && item.hideForStaff))
          .map((item, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.1 }}
            >
              <Card
                className={`bg-gradient-to-br ${item.gradient} text-white border-0 shadow-lg`}
              >
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm opacity-80">{item.title}</p>
                      <p className="text-3xl font-bold">{item.val || 0}</p>
                    </div>
                    <item.icon className="w-10 h-10 opacity-30" />
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
      </div>

      {/* Fleet and Revenue Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* <Card className="bg-card border-border"> */}

        <Card className={`bg-card border-border ${role === "staff" ? "lg:col-span-3" : ""}`}>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-foreground">
              <Bike className="w-5 h-5 text-primary" />
              Fleet Status
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {[
                {
                  label: "Available",
                  count: availableBikes,
                  color: "bg-green-500",
                  bg: "bg-green-500/10",
                  text: "text-green-600",
                },
                {
                  label: "On Rent",
                  count: bookedBikes,
                  color: "bg-red-500",
                  bg: "bg-red-500/10",
                  text: "text-red-600",
                },
                {
                  label: "Maintenance",
                  count: maintenanceBikes,
                  color: "bg-yellow-500",
                  bg: "bg-yellow-500/10",
                  text: "text-yellow-600",
                },
              ].map((status, idx) => (
                <div
                  key={idx}
                  onClick={() => setSelectedFleet(status.label)}
                  className={`flex items-center justify-between p-3 ${status.bg} rounded-lg cursor-pointer hover:scale-[1.02] transition`}
                >
                  <div className="flex items-center gap-3">
                    <div className={`w-3 h-3 rounded-full ${status.color}`} />
                    <span className="text-foreground">{status.label}</span>
                  </div>
                  <span className={`font-bold ${status.text}`}>
                    {status.count}
                  </span>
                </div>
              ))}
            </div>

            {idleBikes?.length > 0 && (
              <div className="mt-4 p-3 bg-orange-500/10 rounded-lg border border-orange-500/30">
                <div className="flex items-center gap-2 text-orange-500">
                  <AlertTriangle className="w-4 h-4" />
                  <span className="text-sm font-medium">
                    {idleBikes.length} bike(s) idle for 30+ days
                  </span>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Dialog
          open={!!selectedFleet}
          onOpenChange={() => {
            setSelectedFleet(null);
            setFleetSearch("");
          }}
        >
          <DialogContent className="max-w-xl">
            <DialogTitle>{selectedFleet} Bikes</DialogTitle>

            {/* 🔍 SEARCH BOX */}

            <input
              type="text"
              placeholder="Search bike model, number or customer..."
              value={fleetSearch}
              onChange={(e) => setFleetSearch(e.target.value)}
              className="
    w-full
    p-2
    border
    rounded-lg
    mb-3
    bg-background
    text-foreground
  "
            />

            <div className="space-y-3 max-h-96 overflow-y-auto">
              {/* AVAILABLE */}

              {selectedFleet === "Available" &&
                availableBikeList
                  .filter(
                    (bike) =>
                      bike.model
                        ?.toLowerCase()
                        .includes(fleetSearch.toLowerCase()) ||
                      bike.number_plate
                        ?.toLowerCase()
                        .includes(fleetSearch.toLowerCase()),
                  )
                  .map((bike) => (
                    <div key={bike._id} className="p-3 border rounded-lg">
                      <p className="font-medium">{bike.model}</p>

                      <p className="text-sm text-muted-foreground">
                        {bike.number_plate}
                      </p>
                    </div>
                  ))}

              {/* ON RENT */}

              {selectedFleet === "On Rent" &&
                bookedBikeList
                  .filter(
                    (booking) =>
                      booking.bike_id?.model
                        ?.toLowerCase()
                        .includes(fleetSearch.toLowerCase()) ||
                      booking.bike_id?.number_plate
                        ?.toLowerCase()
                        .includes(fleetSearch.toLowerCase()) ||
                      booking.customer_id?.name
                        ?.toLowerCase()
                        .includes(fleetSearch.toLowerCase()),
                  )
                  .map((booking) => (
                    <div key={booking._id} className="p-3 border rounded-lg">
                      <p className="font-medium">{booking.bike_id?.model}</p>

                      <p className="text-sm">
                        Customer: {booking.customer_id?.name}
                      </p>

                      <p className="text-xs text-muted-foreground">
                        Return:{" "}
                        {format(
                          new Date(booking.end_datetime),
                          "MMM d, h:mm a",
                        )}
                      </p>

                      <Badge className="mt-2 bg-red-500 text-white">
                        On Rent
                      </Badge>
                    </div>
                  ))}

              {/* MAINTENANCE */}

              {selectedFleet === "Maintenance" &&
                maintenanceBikeList
                  .filter(
                    (bike) =>
                      bike.model
                        ?.toLowerCase()
                        .includes(fleetSearch.toLowerCase()) ||
                      bike.number_plate
                        ?.toLowerCase()
                        .includes(fleetSearch.toLowerCase()),
                  )
                  .map((bike) => (
                    <div key={bike._id} className="p-3 border rounded-lg">
                      <p className="font-medium">{bike.model}</p>

                      <p className="text-sm text-muted-foreground">
                        {bike.number_plate}
                      </p>

                      <Badge className="mt-2 bg-yellow-500 text-white">
                        Maintenance
                      </Badge>
                    </div>
                  ))}
            </div>
          </DialogContent>
        </Dialog>

        {/* Revenue Trend Chart */}
        {/* <Card className="lg:col-span-2 bg-card border-border">
          <CardHeader>
            <CardTitle className="text-foreground">
              Revenue Trend (Last 14 Days)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={200}>
              <LineChart data={dailyRevenue || []}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="hsl(var(--border))"
                  vertical={false}
                />
                <XAxis
                  dataKey="date"
                  tickFormatter={(val) => format(new Date(val), "MMM d")}
                  fontSize={12}
                  stroke="hsl(var(--muted-foreground))"
                />
                <YAxis fontSize={12} stroke="hsl(var(--muted-foreground))" />
                <Tooltip
                  formatter={(value) => [`₹${value}`, "Revenue"]}
                  labelFormatter={(label) =>
                    format(new Date(label), "MMM d, yyyy")
                  }
                  contentStyle={{
                    backgroundColor: "hsl(var(--card))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: "8px",
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="revenue"
                  stroke="hsl(var(--primary))"
                  strokeWidth={3}
                  dot={{ fill: "hsl(var(--primary))", r: 4 }}
                  activeDot={{ r: 6 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card> */}

        {role !== "staff" && (
          <Card className="lg:col-span-2 bg-card border-border">
            <CardHeader>
              <CardTitle className="text-foreground">
                Revenue Trend (Last 14 Days)
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={200}>
                <LineChart data={dailyRevenue || []}>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="hsl(var(--border))"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="date"
                    tickFormatter={(val) => format(new Date(val), "MMM d")}
                    fontSize={12}
                    stroke="hsl(var(--muted-foreground))"
                  />
                  <YAxis fontSize={12} stroke="hsl(var(--muted-foreground))" />
                  <Tooltip
                    formatter={(value) => [`₹${value}`, "Revenue"]}
                    labelFormatter={(label) =>
                      format(new Date(label), "MMM d, yyyy")
                    }
                    contentStyle={{
                      backgroundColor: "hsl(var(--card))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: "8px",
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="revenue"
                    stroke="hsl(var(--primary))"
                    strokeWidth={3}
                    dot={{ fill: "hsl(var(--primary))", r: 4 }}
                    activeDot={{ r: 6 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Activity and Recent Bookings */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="bg-card border-border">
          <CardHeader>
            <CardTitle className="text-foreground">Today's Activity</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {[
                {
                  label: "New Bookings",
                  val: todayStats?.total_bookings,
                  color: "text-foreground",
                },
                {
                  label: "Completed",
                  val: todayStats?.completed_bookings,
                  color: "text-green-500",
                },
                {
                  label: "Pending",
                  val: todayStats?.pending_bookings,
                  color: "text-yellow-500",
                },
                {
                  label: "Revenue",
                  val: `₹${todayStats?.total_revenue || 0}`,
                  color: "text-green-600",
                  hideForStaff: true,
                },
                // ].map((activity, idx) => (
              ]
                .filter((item) => !(role === "staff" && item.hideForStaff))
                .map((activity, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between border-b border-border pb-2 last:border-0"
                  >
                    <span className="text-muted-foreground">
                      {activity.label}
                    </span>
                    <span className={`font-bold ${activity.color}`}>
                      {activity.val || 0}
                    </span>
                  </div>
                ))}
            </div>
          </CardContent>
        </Card>

        {/* Recent Bookings List */}
        <Card className="lg:col-span-2 bg-card border-border">
          <CardHeader>
            <CardTitle className="text-foreground">Recent Bookings</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3 max-h-64 overflow-y-auto pr-2 custom-scrollbar">
              {recentBookings?.slice(0, 5).map((booking) => (
                <div
                  key={booking._id}
                  className="flex items-center justify-between p-3 bg-muted/40 rounded-lg border border-border/50"
                >
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-primary/10 rounded-lg">
                      <Bike className="w-4 h-4 text-primary" />
                    </div>
                    <div>
                      <p className="font-medium text-foreground">
                        {booking.customer_id?.name || "Walk-in"}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {booking.bike_id?.model}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <Badge
                      className={`${statusColors[booking.status] || "bg-gray-100"} border-none`}
                    >
                      {booking.status}
                    </Badge>
                    <p className="text-xs text-muted-foreground mt-1">
                      {booking.start_datetime
                        ? format(
                          new Date(booking.start_datetime),
                          "MMM d, h:mm a",
                        )
                        : "N/A"}
                    </p>
                  </div>
                </div>
              ))}
              {(!recentBookings || recentBookings.length === 0) && (
                <div className="flex flex-col items-center justify-center py-8 opacity-50">
                  <Calendar className="w-8 h-8 mb-2" />
                  <p className="text-sm">No bookings recorded yet</p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* 🎯 Monthly Parent Bookings & Extension Chain Tracker */}
      {role !== "staff" && (
        <Card className="bg-card border-border shadow-lg">
          <CardHeader className="pb-3 border-b border-border/50">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <CardTitle className="flex items-center gap-2.5 text-foreground text-lg sm:text-xl font-bold">
                  <div className="p-2 rounded-xl bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                    <Repeat className="w-5 h-5 text-indigo-400" />
                  </div>
                  <span>Monthly Rentals & Linked Extensions</span>
                </CardTitle>
                <p className="text-xs sm:text-sm text-muted-foreground mt-1">
                  Hierarchical overview of all parent bookings and their linked extension legs for the month.
                </p>
              </div>

              {/* Month Navigator */}
              <div className="flex items-center gap-2 self-start sm:self-auto bg-muted/60 p-1.5 rounded-xl border border-border/70">
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setSelectedMonth(new Date(selectedMonth.getFullYear(), selectedMonth.getMonth() - 1, 1));
                    setMonthlyPage(1);
                  }}
                  className="h-8 w-8 p-0 rounded-lg hover:bg-background cursor-pointer"
                  title="Previous Month"
                >
                  <ArrowLeft className="w-4 h-4 text-foreground" />
                </Button>
                <div className="px-2.5 py-1 text-xs font-bold text-foreground min-w-[130px] text-center flex items-center justify-center gap-1.5">
                  <CalendarDays className="w-3.5 h-3.5 text-primary" />
                  <span>{format(selectedMonth, "MMMM yyyy")}</span>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setSelectedMonth(new Date(selectedMonth.getFullYear(), selectedMonth.getMonth() + 1, 1));
                    setMonthlyPage(1);
                  }}
                  className="h-8 w-8 p-0 rounded-lg hover:bg-background cursor-pointer"
                  title="Next Month"
                >
                  <ArrowRight className="w-4 h-4 text-foreground" />
                </Button>
              </div>
            </div>

            {/* Monthly KPI Stats Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3">
              <div className="p-3 rounded-xl bg-blue-500/5 border border-blue-500/20">
                <span className="text-[11px] font-medium text-blue-400/80 uppercase tracking-wider">
                  Parent Bookings
                </span>
                <p className="text-xl sm:text-2xl font-bold text-foreground mt-0.5">
                  {monthlyData.stats.totalParents}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-indigo-500/5 border border-indigo-500/20">
                <span className="text-[11px] font-medium text-indigo-400/80 uppercase tracking-wider">
                  Child Extensions
                </span>
                <p className="text-xl sm:text-2xl font-bold text-indigo-400 mt-0.5">
                  {monthlyData.stats.totalExtensions}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-amber-500/5 border border-amber-500/20">
                <span className="text-[11px] font-medium text-amber-400/80 uppercase tracking-wider">
                  Active Rentals
                </span>
                <p className="text-xl sm:text-2xl font-bold text-amber-400 mt-0.5">
                  {monthlyData.stats.activeCount}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-emerald-500/5 border border-emerald-500/20">
                <span className="text-[11px] font-medium text-emerald-400/80 uppercase tracking-wider">
                  Combined Revenue
                </span>
                <p className="text-xl sm:text-2xl font-bold text-emerald-400 mt-0.5">
                  ₹{monthlyData.stats.totalRevenue.toLocaleString()}
                </p>
              </div>
            </div>
          </CardHeader>

          <CardContent className="pt-4 space-y-4">
            {/* Filter and Search Bar */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              <div className="relative w-full max-w-sm">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
                <Input
                  placeholder="Search customer, phone, bike, plate..."
                  value={monthlySearch}
                  onChange={(e) => {
                    setMonthlySearch(e.target.value);
                    setMonthlyPage(1);
                  }}
                  className="pl-9 text-xs"
                />
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
                <Button
                  size="sm"
                  variant={monthlyFilter === "all" ? "default" : "outline"}
                  onClick={() => {
                    setMonthlyFilter("all");
                    setMonthlyPage(1);
                  }}
                  className="h-8 text-xs rounded-xl cursor-pointer shrink-0"
                >
                  All ({monthlyData.parents.length})
                </Button>
                <Button
                  size="sm"
                  variant={monthlyFilter === "extended_only" ? "default" : "outline"}
                  onClick={() => {
                    setMonthlyFilter("extended_only");
                    setMonthlyPage(1);
                  }}
                  className={`h-8 text-xs rounded-xl cursor-pointer shrink-0 ${
                    monthlyFilter === "extended_only"
                      ? "bg-indigo-600 hover:bg-indigo-700 text-white"
                      : "border-indigo-500/30 text-indigo-400 hover:bg-indigo-500/10"
                  }`}
                >
                  <Repeat className="w-3 h-3 mr-1" />
                  With Extensions (
                  {
                    monthlyData.parents.filter(
                      (p) => (monthlyData.childrenByParentId.get(String(p._id)) || []).length > 0
                    ).length
                  }
                  )
                </Button>
                <Button
                  size="sm"
                  variant={monthlyFilter === "active" ? "default" : "outline"}
                  onClick={() => {
                    setMonthlyFilter("active");
                    setMonthlyPage(1);
                  }}
                  className="h-8 text-xs rounded-xl cursor-pointer shrink-0"
                >
                  Active Rentals
                </Button>
              </div>
            </div>

            {/* Parents & Extensions List */}
            {filteredParents.length > 0 ? (
              <div className="space-y-3">
                {filteredParents
                  .slice((monthlyPage - 1) * MONTHLY_PAGE_SIZE, monthlyPage * MONTHLY_PAGE_SIZE)
                  .map((parent) => {
                    const children = monthlyData.childrenByParentId.get(String(parent._id)) || [];
                    const hasExtensions = children.length > 0 || parent.has_extension;
                    const isExpanded = expandedParents.has(String(parent._id));
                    const parentFinancials = getBookingFinancials(parent);

                    const totalTripRevenue =
                      (Number(parent.total_amount) || 0) +
                      children.reduce((sum, c) => sum + (Number(c.total_amount) || 0), 0);

                    return (
                      <div
                        key={parent._id}
                        className={`rounded-2xl border transition-all duration-200 overflow-hidden ${
                          hasExtensions
                            ? "border-indigo-500/30 bg-card hover:border-indigo-500/60 shadow-sm"
                            : "border-border/70 bg-card hover:border-border"
                        }`}
                      >
                        {/* Parent Row */}
                        <div className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                          <div className="flex items-start sm:items-center gap-3">
                            <div className="p-2.5 rounded-xl bg-primary/10 text-primary shrink-0">
                              <Bike className="w-5 h-5 text-primary" />
                            </div>
                            <div className="space-y-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-bold text-foreground text-sm sm:text-base">
                                  {parent.customer_name || parent.customers?.name || "Customer"}
                                </span>
                                <span className="font-mono text-xs text-muted-foreground">
                                  #{parent._id?.slice(-6).toUpperCase()}
                                </span>
                                <Badge className={`${statusColors[parent.status] || "bg-muted"} text-[10px] py-0.5`}>
                                  {parent.status}
                                </Badge>
                                <Badge
                                  className={`text-[10px] py-0.5 ${
                                    parent.payment_status === "paid"
                                      ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                                      : "bg-amber-500/15 text-amber-400 border border-amber-500/30"
                                  }`}
                                >
                                  {parent.payment_status === "paid"
                                    ? "Paid"
                                    : `Due: ₹${parentFinancials.pendingAmount.toLocaleString()}`}
                                </Badge>
                              </div>

                              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                                <span className="text-foreground font-medium">
                                  {parent.vehicle_make_model || parent.bikes?.model || "Vehicle"}
                                  {parent.bikes?.number_plate ? ` (${parent.bikes.number_plate})` : ""}
                                </span>
                                <span className="flex items-center gap-1">
                                  <Calendar className="w-3 h-3 text-muted-foreground" />
                                  {parent.start_datetime ? format(new Date(parent.start_datetime), "dd MMM, h:mm a") : "—"}{" "}
                                  →{" "}
                                  {parent.end_datetime ? format(new Date(parent.end_datetime), "dd MMM, h:mm a") : "—"}
                                </span>
                                {parent.contact_number && (
                                  <span className="flex items-center gap-1">
                                    <Phone className="w-3 h-3 text-muted-foreground" />
                                    {parent.contact_number}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center justify-between lg:justify-end gap-3 pt-2 lg:pt-0 border-t lg:border-t-0 border-border/50">
                            <div className="text-left lg:text-right">
                              <p className="text-sm sm:text-base font-bold text-foreground">
                                ₹{Number(parent.total_amount || 0).toLocaleString()}
                              </p>
                              {children.length > 0 && (
                                <p className="text-[11px] text-indigo-400 font-medium">
                                  Trip Total: ₹{totalTripRevenue.toLocaleString()}
                                </p>
                              )}
                            </div>

                            {/* Extension Toggle Button */}
                            {children.length > 0 ? (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => toggleParentExpand(String(parent._id))}
                                className="h-8 px-3 rounded-xl text-xs font-semibold border-indigo-500/40 text-indigo-400 bg-indigo-500/10 hover:bg-indigo-500/20 gap-1.5 cursor-pointer"
                              >
                                <Repeat className="w-3.5 h-3.5 text-indigo-400" />
                                <span>
                                  {children.length} Extension{children.length > 1 ? "s" : ""}
                                </span>
                                {isExpanded ? (
                                  <ChevronUp className="w-3.5 h-3.5 ml-0.5 text-indigo-400" />
                                ) : (
                                  <ChevronDown className="w-3.5 h-3.5 ml-0.5 text-indigo-400" />
                                )}
                              </Button>
                            ) : (
                              <span className="text-[11px] text-muted-foreground px-2 py-1 bg-muted/30 rounded-lg">
                                No Extensions
                              </span>
                            )}

                            {/* Jump to Bookings Page Button */}
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => {
                                navigate(`/admin/panel/bookings?search=${parent._id?.slice(-6)}`);
                              }}
                              className="h-8 w-8 p-0 rounded-lg text-muted-foreground hover:text-foreground cursor-pointer"
                              title="Inspect in Bookings Manager"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </Button>
                          </div>
                        </div>

                        {/* Indented Child Extensions Sub-panel */}
                        {hasExtensions && isExpanded && (
                          <div className="bg-indigo-500/[0.03] border-t border-indigo-500/20 p-3 sm:p-4 space-y-2.5 animate-in fade-in slide-in-from-top-1">
                            <div className="flex items-center justify-between text-xs font-semibold text-indigo-400 px-1">
                              <span className="flex items-center gap-1.5">
                                <Repeat className="w-3.5 h-3.5" />
                                Linked Extension Leg(s)
                              </span>
                              <span>Combined Trip: ₹{totalTripRevenue.toLocaleString()}</span>
                            </div>

                            <div className="space-y-2">
                              {children.map((child, cIdx) => {
                                const cFin = getBookingFinancials(child);
                                const isChildPaid = child.payment_status === "paid" || cFin.pendingAmount === 0;

                                return (
                                  <div
                                    key={child._id}
                                    className="p-3 rounded-xl bg-card border border-indigo-500/20 flex flex-col sm:flex-row sm:items-center justify-between gap-2 shadow-sm"
                                  >
                                    <div className="flex items-center gap-2.5">
                                      <div className="w-6 h-6 rounded-full bg-indigo-500/10 text-indigo-400 flex items-center justify-center text-xs font-bold shrink-0">
                                        {cIdx + 1}
                                      </div>
                                      <div className="space-y-0.5">
                                        <div className="flex items-center gap-2 flex-wrap">
                                          <span className="text-xs font-bold text-foreground">
                                            Extension Leg #{cIdx + 1}
                                          </span>
                                          <span className="font-mono text-[10px] text-muted-foreground">
                                            #{child._id?.slice(-6).toUpperCase()}
                                          </span>
                                          <Badge className={`${statusColors[child.status] || "bg-muted"} text-[9px] py-0`}>
                                            {child.status}
                                          </Badge>
                                          <Badge
                                            className={`text-[9px] py-0 ${
                                              isChildPaid
                                                ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                                                : "bg-amber-500/15 text-amber-400 border border-amber-500/30"
                                            }`}
                                          >
                                            {isChildPaid ? "Paid" : `Due: ₹${cFin.pendingAmount.toLocaleString()}`}
                                          </Badge>
                                        </div>
                                        <p className="text-[11px] text-muted-foreground flex items-center gap-1">
                                          <Calendar className="w-3 h-3 text-muted-foreground" />
                                          {child.start_datetime ? format(new Date(child.start_datetime), "dd MMM, h:mm a") : "—"}{" "}
                                          →{" "}
                                          {child.end_datetime ? format(new Date(child.end_datetime), "dd MMM, h:mm a") : "—"}
                                        </p>
                                      </div>
                                    </div>

                                    <div className="flex items-center gap-3 self-end sm:self-auto">
                                      <div className="text-right">
                                        <p className="text-xs font-bold text-foreground">
                                          +₹{Number(child.total_amount || 0).toLocaleString()}
                                        </p>
                                        <p className="text-[10px] text-muted-foreground">Extension Fee</p>
                                      </div>
                                      <Button
                                        size="sm"
                                        variant="ghost"
                                        onClick={() => {
                                          navigate(`/admin/panel/bookings?search=${child._id?.slice(-6)}`);
                                        }}
                                        className="h-7 px-2 text-[11px] text-primary hover:bg-primary/10 rounded-lg cursor-pointer"
                                        title="View extension in bookings"
                                      >
                                        View
                                      </Button>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}

                {/* Pagination Controls */}
                {filteredParents.length > MONTHLY_PAGE_SIZE && (
                  <div className="flex items-center justify-between pt-2 px-1 text-xs text-muted-foreground">
                    <span>
                      Showing {(monthlyPage - 1) * MONTHLY_PAGE_SIZE + 1} to{" "}
                      {Math.min(monthlyPage * MONTHLY_PAGE_SIZE, filteredParents.length)} of {filteredParents.length} bookings
                    </span>
                    <div className="flex items-center gap-1.5">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={monthlyPage === 1}
                        onClick={() => setMonthlyPage((p) => Math.max(1, p - 1))}
                        className="h-7 px-2.5 text-xs rounded-lg cursor-pointer"
                      >
                        Previous
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={monthlyPage * MONTHLY_PAGE_SIZE >= filteredParents.length}
                        onClick={() => setMonthlyPage((p) => p + 1)}
                        className="h-7 px-2.5 text-xs rounded-lg cursor-pointer"
                      >
                        Next
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-12 text-center border border-dashed border-border/80 rounded-2xl bg-muted/20">
                <CalendarDays className="w-10 h-10 text-muted-foreground/40 mb-2.5" />
                <p className="text-sm font-semibold text-foreground">No Bookings Found</p>
                <p className="text-xs text-muted-foreground mt-0.5 max-w-sm">
                  No rentals recorded for {format(selectedMonth, "MMMM yyyy")} matching the selected filters.
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

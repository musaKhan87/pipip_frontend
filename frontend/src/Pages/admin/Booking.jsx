import { useState, useRef, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Card, CardContent } from "../../components/ui/card";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import { Textarea } from "../../components/ui/textarea";
import { ScrollArea } from "../../components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
  DialogDescription
} from "../../components/ui/dialog";
import { Tabs, TabsList, TabsTrigger } from "../../components/ui/tabs";
import {
  useBookings,
  useUpdateBookingStatus,
  useCreateBooking,
  useUpdateBooking,
  useAdminCreateBooking,
  useAssignBike,
  useRecordPayment,
} from "../../hooks/useBooking";
import { useBikes } from "../../hooks/useBikes";
import {
  useCustomers,
  useCreateCustomer,
  useUpdateCustomer,
} from "../../hooks/useCustomer";
import {
  Plus,
  Search,
  Phone,
  Calendar,
  Clock,
  CheckCircle,
  XCircle,
  Play,
  Edit,
  Upload,
  Fuel,
  Globe,
  Store,
  User,
  MapPin,
  CreditCard,
  IndianRupee,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  Shield,
  Wrench,
  CheckCircle2,
  AlertCircle,
  Bike,
  Repeat,
  ArrowRight,
  ArrowLeft,
  X,
} from "lucide-react";
import { Badge } from "../../components/ui/badge";

import { format } from "date-fns";
import { toast } from "sonner";
import { useAuth } from "../../lib/AuthProvider";
import { useAdminArea } from "../../lib/AreaContext";
import { useEffect } from "react";
import { useBikeAvailability } from "../../hooks/useBikeAvailability";
import { Download } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import { API_BASE_URL } from "../../config/api";


const statusColors = {
  pending:
    "bg-yellow-500/15 text-yellow-700 border-yellow-300 dark:text-yellow-400",
  confirmed: "bg-blue-500/15 text-blue-700 border-blue-300 dark:text-blue-400",
  active: "bg-green-500/15 text-green-700 border-green-300 dark:text-green-400",
  completed: "bg-muted text-muted-foreground border-border",
  cancelled: "bg-red-500/15 text-red-700 border-red-300 dark:text-red-400",
  extended: "bg-blue-500/15 text-blue-700 border-blue-300 dark:text-blue-400",
};

const sourceColors = {
  online: "bg-blue-500/10 text-blue-700 border-blue-200 dark:text-blue-400",
  admin:
    "bg-orange-500/10 text-orange-700 border-orange-200 dark:text-orange-400",
  partner:
    "bg-purple-500/10 text-purple-700 border-purple-200 dark:text-purple-400",
};

const sourceIcons = {
  online: <Globe className="w-3 h-3" />,
  admin: <Store className="w-3 h-3" />,
  partner: <User className="w-3 h-3" />,
};

const paymentStatusColors = {
  paid: "bg-green-500/10 text-green-700 border-green-200 dark:text-green-400",
  pending:
    "bg-yellow-500/10 text-yellow-700 border-yellow-200 dark:text-yellow-400",
  failed: "bg-red-500/10 text-red-700 border-red-200 dark:text-red-400",
};

const statusActions = {
  pending: [
    {
      next: "confirmed",
      label: "Confirm",
      icon: <CheckCircle className="w-4 h-4" />,
    },
    {
      next: "cancelled",
      label: "Cancel",
      icon: <XCircle className="w-4 h-4" />,
    },
  ],
  confirmed: [
    {
      next: "active",
      label: "Start Rental",
      icon: <Play className="w-4 h-4" />,
    },
    {
      next: "cancelled",
      label: "Cancel",
      icon: <XCircle className="w-4 h-4" />,
    },
  ],
  active: [
    {
      next: "completed",
      label: "Complete",
      icon: <CheckCircle className="w-4 h-4" />,
    },
  ],
  completed: [],
  cancelled: [],
  extended: [],
};

const getSourceLabel = (source) => {
  if (source === "online") return "Website";
  if (source === "admin") return "Offline";
  if (source === "partner") return "Partner";
  return source;
};

const emptyFormData = {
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
  account_manager: "",
  remarks: "",
  payment_method: "cash",
  payment_splits: [],
};

const emptyCompletionData = {
  fuel_in_liters: "",
  km_out: "",
  fuel_amount: "",
  extra_hours: "",
  challan_amount: "",
  damage_cost: "",
  payment_method: "cash",
  remarks: "",
};

// const roundToHour = (dateTimeStr) => {
//   if (!dateTimeStr) return "";
//   const date = new Date(dateTimeStr);
//   const minutes = date.getMinutes();

//   // If there are any minutes, round up to the next full hour
//   if (minutes > 0) {
//     date.setMinutes(0);
//     date.setHours(date.getHours() + 1);
//   }

//   const year = date.getFullYear();
//   const month = String(date.getMonth() + 1).padStart(2, "0");
//   const day = String(date.getDate()).padStart(2, "0");
//   const hours = String(date.getHours()).padStart(2, "0");

//   return `${year}-${month}-${day}T${hours}:00`;
// };

// const roundToHour = (dateTimeStr) => {
//   if (!dateTimeStr) return "";
//   const date = new Date(dateTimeStr);

//   // Convert to IST context if necessary before rounding
//   const minutes = date.getMinutes();
//   if (minutes > 0) {
//     date.setMinutes(0);
//     date.setHours(date.getHours() + 1);
//   }

//   // Format specifically for the datetime-local input which expects YYYY-MM-DDTHH:mm
//   const options = {
//     timeZone: "Asia/Kolkata",
//     year: "numeric",
//     month: "2-digit",
//     day: "2-digit",
//     hour: "2-digit",
//     minute: "2-digit",
//     hour12: false,
//   };

//   const formatter = new Intl.DateTimeFormat("en-IN", options);
//   const parts = formatter.formatToParts(date);
//   const f = (type) => parts.find((p) => p.type === type).value;

//   return `${f("year")}-${f("month")}-${f("day")}T${f("hour")}:00`;
// };

const roundToHour = (dateTimeStr) => {
  if (!dateTimeStr) return "";
  const date = new Date(dateTimeStr);

  const minutes = date.getMinutes();
  const seconds = date.getSeconds();

  // Only run rounding logic if it's NOT exactly :00 or :30
  if (minutes !== 0 && minutes !== 30) {
    if (minutes < 30) {
      // If 10:01 - 10:29 -> 10:30
      date.setMinutes(30);
    } else {
      // If 10:31 - 10:59 -> 11:00
      date.setMinutes(0);
      date.setHours(date.getHours() + 1);
    }
  }

  // Always reset seconds/ms to ensure 10:30:05 becomes 10:30:00
  date.setSeconds(0);
  date.setMilliseconds(0);

  const options = {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  };

  const formatter = new Intl.DateTimeFormat("en-IN", options);
  const parts = formatter.formatToParts(date);
  const f = (type) => parts.find((p) => p.type === type).value;

  return `${f("year")}-${f("month")}-${f("day")}T${f("hour")}:${f("minute")}`;
};


// 🎯 Centralized unified financial calculations from lib
export {
  NEW_FLOW_CUTOFF,
  isBookingNewFlow,
  isNewFlowBooking,
  getBookingFinancials,
} from "../../lib/bookingFinancials";
import {
  NEW_FLOW_CUTOFF,
  isBookingNewFlow,
  getBookingFinancials,
} from "../../lib/bookingFinancials";

export default function Bookings() {
  const { areas, selectedAreaIds } = useAdminArea();

  const getBookingAreaName = (booking) => {
    if (!booking) return null;
    if (booking.bike_id?.area_id?.name) return booking.bike_id.area_id.name;
    if (booking.cluster_id?.area_id?.name) return booking.cluster_id.area_id.name;
    const bId = booking.bike_id?._id || booking.bike_id;
    if (bId && bikes && bikes.length > 0) {
      const matchBike = bikes.find((b) => b._id === bId || String(b._id) === String(bId));
      if (matchBike?.area_id?.name) return matchBike.area_id.name;
      const aId = matchBike?.area_id?._id || matchBike?.area_id;
      if (aId && areas && areas.length > 0) {
        const matchArea = areas.find((a) => a._id === aId || String(a._id) === String(aId));
        if (matchArea?.name) return matchArea.name;
      }
    }
    if (booking.customer_location && booking.customer_location.trim() !== "") {
      return booking.customer_location;
    }
    return null;
  };
  const [isOpen, setIsOpen] = useState(false);
  const [editingBooking, setEditingBooking] = useState(null);
  const [activeTab, setActiveTab] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [aadhaarPreview, setAadhaarPreview] = useState(null);
  const [licensePreview, setLicensePreview] = useState(null);
  const aadhaarInputRef = useRef(null);
  const licenseInputRef = useRef(null);
  const [expandedBookingId, setExpandedBookingId] = useState(null);
  const [customerSearch, setCustomerSearch] = useState("");
  const [bikeSearch, setBikeSearch] = useState("");
  const [paymentPreview, setPaymentPreview] = useState(null);
  const [previewImage, setPreviewImage] = useState(null);
  const [extraDocFiles, setExtraDocFiles] = useState([]); // Binary files
  const [extraDocPreviews, setExtraDocPreviews] = useState([]); // UI previews

  const [searchParams] = useSearchParams();

  const [extendDialog, setExtendDialog] = useState(null);

  const [extendData, setExtendData] = useState({
    new_end_datetime: "",
    extra_amount: "",
    payment_status: "pending",
    payment_method: "cash",
    notes: "",
  });

  const [extendMessage, setExtendMessage] = useState("");
  const [isExtendAvailable, setIsExtendAvailable] = useState(null);

  // 🎯 State for Unified Extensions List Modal
  const [selectedExtensionChain, setSelectedExtensionChain] = useState(null);

  const { data: bookings, isLoading } = useBookings(activeTab, {
    staleTime: 1000 * 60 * 2,
  });

  // 🎯 Calculate exact financials for any booking leg
  const calculateLegFinancials = (legBooking) => {
    if (!legBooking) return { fee: 0, paid: 0, due: 0, isPaid: false };
    const baseFee = Number(legBooking.total_amount) || 0;
    const fee = (!legBooking.is_extension && !legBooking.has_extension && Number(legBooking.extended_amount) > 0)
      ? baseFee + Number(legBooking.extended_amount)
      : baseFee;

    // Check recorded payments in ledger
    let paymentsTotal = 0;
    if (Array.isArray(legBooking.payments) && legBooking.payments.length > 0) {
      paymentsTotal = legBooking.payments.reduce((acc, p) => acc + (Number(p.amount) || 0), 0);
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

  // 🎯 Resolve full sequential extension chain for any booking in the hierarchy
  const getExtensionChain = (targetBooking) => {
    if (!targetBooking) return [];
    const allBookingsList = bookings || [];

    const chainMap = new Map();
    chainMap.set(String(targetBooking._id), targetBooking);

    // 1. Resolve Root ID: In our model, every child extension stores the original booking ID in deposit_held_in
    let rootId = null;
    if (targetBooking.deposit_held_in) {
      rootId = String(targetBooking.deposit_held_in?._id || targetBooking.deposit_held_in);
      if (typeof targetBooking.deposit_held_in === "object" && targetBooking.deposit_held_in?._id) {
        chainMap.set(rootId, targetBooking.deposit_held_in);
      }
    }

    // Traverse upwards via parent_booking_id
    let currUp = targetBooking;
    const visitedUp = new Set([String(currUp._id)]);

    while (currUp && (currUp.is_extension || currUp.parent_booking_id)) {
      const parentId = String(currUp.parent_booking_id?._id || currUp.parent_booking_id || "");
      if (!parentId || visitedUp.has(parentId)) break;
      visitedUp.add(parentId);

      const parentDoc = allBookingsList.find((b) => String(b._id) === parentId) ||
        (typeof currUp.parent_booking_id === "object" && currUp.parent_booking_id?._id ? currUp.parent_booking_id : null);

      if (parentDoc) {
        chainMap.set(parentId, parentDoc);
        if (!rootId && parentDoc.deposit_held_in) {
          rootId = String(parentDoc.deposit_held_in?._id || parentDoc.deposit_held_in);
        }
        if (typeof parentDoc.deposit_held_in === "object" && parentDoc.deposit_held_in?._id) {
          chainMap.set(String(parentDoc.deposit_held_in._id), parentDoc.deposit_held_in);
        }
        currUp = parentDoc;
      } else {
        if (!rootId) rootId = parentId;
        break;
      }
    }

    if (currUp && (!currUp.is_extension && !currUp.parent_booking_id)) {
      rootId = String(currUp._id);
    }
    if (!rootId && currUp?._id) {
      rootId = String(currUp._id);
    }

    // 2. Add full root from allBookingsList if available
    if (rootId) {
      const fullRoot = allBookingsList.find((b) => String(b._id) === rootId);
      if (fullRoot) chainMap.set(rootId, fullRoot);
    }

    // Collect any siblings/children in allBookingsList that reference the root
    allBookingsList.forEach((b) => {
      const bDepositRoot = String(b.deposit_held_in?._id || b.deposit_held_in || "");
      const bParent = String(b.parent_booking_id?._id || b.parent_booking_id || "");
      if ((rootId && bDepositRoot === rootId) || (rootId && bParent === rootId) || String(b._id) === rootId) {
        chainMap.set(String(b._id), b);
      }
    });

    // Traverse downwards via extension_booking_id
    let current = (rootId ? chainMap.get(rootId) : null) || currUp || targetBooking;
    const visitedDown = new Set();
    while (current && (current.has_extension || current.extension_booking_id)) {
      const childId = String(current.extension_booking_id?._id || current.extension_booking_id || "");
      if (!childId || visitedDown.has(childId)) break;
      visitedDown.add(childId);
      const childDoc = allBookingsList.find((b) => String(b._id) === childId) ||
        (typeof current.extension_booking_id === "object" && current.extension_booking_id?._id ? current.extension_booking_id : null);
      if (childDoc) {
        chainMap.set(childId, childDoc);
        current = childDoc;
      } else {
        break;
      }
    }

    chainMap.set(String(targetBooking._id), targetBooking);

    // Convert to array and deduplicate by _id
    const chain = Array.from(chainMap.values()).filter((item, idx, arr) =>
      arr.findIndex((x) => String(x._id) === String(item._id)) === idx
    );

    // Sort chronologically by start_datetime
    chain.sort((a, b) => new Date(a.start_datetime || 0) - new Date(b.start_datetime || 0));

    // Ensure the very first item is strictly the true root parent (!is_extension || _id === rootId)
    const trueRootIndex = chain.findIndex((b) => String(b._id) === rootId || (!b.is_extension && !b.parent_booking_id));
    if (trueRootIndex > 0) {
      const [trueRoot] = chain.splice(trueRootIndex, 1);
      chain.unshift(trueRoot);
    }

    return chain;
  };

  const queryClient = useQueryClient();
  // Completion dialog
  const [completionDialog, setCompletionDialog] = useState(null);
  const [completionData, setCompletionData] = useState(emptyCompletionData);

  // Start ride dialog
  const [startRideDialog, setStartRideDialog] = useState(null);
  const [startRideData, setStartRideData] = useState({ fuel_out_liters: "", km_in: "" });

  // const handleExport = () => {
  //   if (!bookings || bookings.length === 0) {
  //     toast.error("No data to export");
  //     return;
  //   }

  //   const exportData = bookings.map((b) => ({
  //     Booking_ID: b._id,
  //     Customer_Name: b.customer_name || b.customers?.name,
  //     Phone: b.contact_number || b.customers?.phone,
  //     Email: b.customer_email || b.customers?.email,
  //     Bike: b.bikes?.model,
  //     Number_Plate: b.bikes?.number_plate,
  //     Start_Date: format(new Date(b.start_datetime), "dd-MM-yyyy HH:mm"),
  //     End_Date: format(new Date(b.end_datetime), "dd-MM-yyyy HH:mm"),
  //     Status: b.status,
  //     Payment_Status: b.payment_status,
  //     Rental_Type: b.rental_type,
  //     Total_Amount: b.total_amount,
  //     Deposit: b.deposit_amount,
  //     Fuel_Quantity: b.fuel_quantity,
  //     Fuel_Out: b.fuel_out_liters,
  //     Fuel_In: b.fuel_in_liters,
  //     Penalty: b.penalty_amount,
  //     Challan: b.challan_amount,
  //     Damage: b.damage_cost,
  //     Payment_Method: b.payment_method,
  //     Source: b.booking_source,
  //     Lead_Source: b.lead_source,
  //     Source_Name: b.source_name,
  //     Account_Manager: b.account_manager,
  //     Notes: b.notes,
  //     Remarks: b.remarks,
  //   }));

  //   const worksheet = XLSX.utils.json_to_sheet(exportData);
  //   const workbook = XLSX.utils.book_new();

  //   XLSX.utils.book_append_sheet(workbook, worksheet, "Bookings");

  //   const excelBuffer = XLSX.write(workbook, {
  //     bookType: "xlsx",
  //     type: "array",
  //   });

  //   const fileData = new Blob([excelBuffer], {
  //     type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  //   });

  //   saveAs(fileData, `Bookings_${Date.now()}.xlsx`);
  // };

  const handleExport = async () => {
    if (!bookings || bookings.length === 0) {
      toast.error("No data to export");
      return;
    }

    const XLSX = await import("xlsx");
    const { saveAs } = await import("file-saver");

    const exportData = bookings.map((b) => {
      const targetBikeId = b.bike_id?._id || b.bike_id;
      const matchingBike = bikes?.find((bike) => bike._id === targetBikeId);

      // 2️⃣ EXTRACT THE OWNER AND BACKUPS Safely
      const bikeOwner = matchingBike?.bike_owner || b.bikes?.bike_owner || "";

      return {
        Booking_ID: b._id,
        Customer_Name: b.customer_name || b.customers?.name,
        Phone: b.contact_number || b.customers?.phone,
        Email: b.customer_email || b.customers?.email,
        Bike: b.bikes?.model,
        Number_Plate: b.bikes?.number_plate,

        Owner: bikeOwner,
        // Start_Date: format(new Date(b.start_datetime), "dd-MM-yyyy HH:mm"),
        Start_Date: new Date(b.start_datetime).toLocaleString("en-IN", {
          timeZone: "Asia/Kolkata",
        }),
        // End_Date: format(new Date(b.end_datetime), "dd-MM-yyyy HH:mm"),
        End_Date: new Date(b.end_datetime).toLocaleString("en-IN", {
          timeZone: "Asia/Kolkata",
        }),

        Status: b.status,
        Payment_Status: b.payment_status,
        Rental_Type: b.rental_type,
        Total_Amount: b.total_amount,
        Paid_Amount: b._financials?.paidAmount ?? b.paid_amount ?? 0,
        Deposit: b.deposit_amount,
        Pickup_Drop_Charges: b.pickup_drop_charges || 0,
        Fuel_Quantity: b.fuel_quantity,
        Fuel_Out: b.fuel_out_liters,
        Fuel_In: b.fuel_in_liters,
        KM_In: b.km_in ?? "",
        KM_Out: b.km_out ?? "",
        KM_Driven:
          b.km_in !== undefined && b.km_in !== null && b.km_out !== undefined && b.km_out !== null && b.km_out >= b.km_in
            ? b.km_out - b.km_in
            : "",
        Fuel_Amount: b.fuel_amount || 0,
        Extra_Hours: b.extra_hours || 0,
        Penalty: b.penalty_amount,
        Challan: b.challan_amount,
        Damage: b.damage_cost,
        Payment_Method:
          Array.isArray(b.payments) && b.payments.length > 1
            ? b.payments.map((p) => `${p.payment_method}: ₹${p.amount}`).join(" + ")
            : (b.payment_method || ""),
        Payment_Breakdown:
          Array.isArray(b.payments) && b.payments.length > 0
            ? b.payments.map((p) => `${p.payment_method} ₹${p.amount}`).join(", ")
            : (b.payment_method ? `${b.payment_method} ₹${b._financials?.paidAmount ?? b.paid_amount ?? 0}` : ""),
        Source: b.booking_source,
        Lead_Source: b.lead_source,
        Source_Name: b.source_name,
        Account_Manager: b.account_manager,
        Notes: b.notes,
        Remarks: b.remarks,
      };
    });


    const worksheet = XLSX.utils.json_to_sheet(exportData);
    const workbook = XLSX.utils.book_new();

    XLSX.utils.book_append_sheet(workbook, worksheet, "Bookings");

    const excelBuffer = XLSX.write(workbook, {
      bookType: "xlsx",
      type: "array",
    });

    const fileData = new Blob([excelBuffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });

    saveAs(fileData, `Bookings_${Date.now()}.xlsx`);
  };

  const { data: bikes } = useBikes();

  const [assignDialog, setAssignDialog] = useState(null);
  const [assignBikeId, setAssignBikeId] = useState("");
  const assignBikeMutation = useAssignBike();
  const handleAssignBike = async () => {
    if (!assignDialog || !assignBikeId) return;
    try {
      await assignBikeMutation.mutateAsync({
        id: assignDialog._id,
        bike_id: assignBikeId,
      });
      setAssignDialog(null);
      setAssignBikeId("");
    } catch (err) {
      console.error(err);
    }
  };
  const assignableBikes = useMemo(() => {
    if (!assignDialog || !assignDialog.cluster_id || !bikes) return [];
    const clusterBikeIds = assignDialog.cluster_id.bikes?.map(b => String(b._id || b)) || [];
    return bikes.filter(
      (b) => clusterBikeIds.includes(String(b._id)) && b.status === "available"
    );
  }, [assignDialog, bikes]);


  // 🚀 HIGH PERFORMANCE: Lazy-load customer directory only when Add/Edit booking modal is open
  const { data: customers } = useCustomers("", { enabled: isOpen });
  const updateStatus = useUpdateBookingStatus();
  const createBooking = useCreateBooking();
  const updateBooking = useUpdateBooking();
  const createCustomer = useCreateCustomer();
  const updateCustomer = useUpdateCustomer();
  // Inside Booking.jsx
  const adminCreateMutation = useAdminCreateBooking();
  // Then call: adminCreateMutation.mutateAsync(dataToSend);
  const { user, role } = useAuth();
  const isAdminOnly =
    (user?.role === "admin" || user?.role === "super_admin" || role === "admin" || role === "super_admin") &&
    user?.role !== "staff" &&
    user?.role !== "manager";

  // Add this line below your other useState/useMemo hooks
  const [uploading, setUploading] = useState(false);
  const isEdit = !!editingBooking;
  const [isAvailable, setIsAvailable] = useState(null);
  const [availabilityMessage, setAvailabilityMessage] = useState(null);
  const { checkAvailability, checking } = useBikeAvailability(); // Assuming you use the same hook

  const [formData, setFormData] = useState(emptyFormData);

  const createCustomerMutation = useCreateCustomer();
  const adminCreateBookingMutation = useAdminCreateBooking();
  const updateCustomerMutation = useUpdateCustomer();
  const recordPaymentMutation = useRecordPayment();

  // 🎯 Payment Filter State: all | pending_due | partial | paid
  const [paymentFilter, setPaymentFilter] = useState("all");

  // 🎯 Collect Payment Modal State
  const [collectPaymentBooking, setCollectPaymentBooking] = useState(null);
  const [paymentAmountInput, setPaymentAmountInput] = useState("");
  const [paymentMethodInput, setPaymentMethodInput] = useState("cash");
  const [paymentNotesInput, setPaymentNotesInput] = useState("");
  const [isSubmittingPayment, setIsSubmittingPayment] = useState(false);


  const [downloadingBooking, setDownloadingBooking] = useState(null);
  const [isGeneratingBill, setIsGeneratingBill] = useState(false); // 👈 NEW LOADING STATE

  const [fetchingBillId, setFetchingBillId] = useState(null);

  // ====== NEW INVOICE STATES & HANDLER ======
  const [showInvoice, setShowInvoice] = useState(false);
  const [generatedInvoice, setGeneratedInvoice] = useState(null);

  const handleDownloadDirectInvoice = (booking, isConsolidated = false) => {
    const targetBikeId = booking.bike_id?._id || booking.bike_id;
    const matchingBike = bikes?.find((bike) => bike._id === targetBikeId);

    let totalAmt = getBookingFinancials(booking).totalDue;
    let startDate = booking.start_datetime;
    let endDate = booking.end_datetime;
    let deposit = booking.deposit_amount || 0;

    if (isConsolidated) {
      const parentId = booking.parent_booking_id?._id || booking.parent_booking_id;
      const childId = booking.extension_booking_id?._id || booking.extension_booking_id;
      const parent = parentId ? bookings?.find((b) => b._id === parentId) : null;
      const child = childId ? bookings?.find((b) => b._id === childId) : null;

      if (parent) {
        startDate = parent.start_datetime;
        totalAmt = (Number(parent.total_amount) || 0) + (Number(booking.total_amount) || 0);
        deposit = parent.deposit_amount || 0;
      } else if (child) {
        endDate = child.end_datetime;
        totalAmt = (Number(booking.total_amount) || 0) + (Number(child.total_amount) || 0);
        deposit = booking.deposit_amount || 0;
      }
    }

    setGeneratedInvoice({
      bookingId: booking._id,
      customerName: booking.customer_name || booking.customers?.name || "Customer",
      phone: booking.contact_number || booking.customers?.phone || "-",
      bike: {
        model: (matchingBike?.bike_name || matchingBike?.model || booking.bikes?.bike_name || booking.bikes?.model || booking.vehicle_make_model || "Bike").replace(/^undefined\s*/i, "").trim(),
        number_plate: matchingBike?.number_plate || booking.bikes?.number_plate || ""
      },
      startDate,
      endDate,
      amount: totalAmt,
      deposit,
      paymentMethod: booking.payment_method || "cash",
      status: booking.status
    });

    setShowInvoice(true);
    toast.success(isConsolidated ? "Consolidated Trip Statement loaded!" : "Invoice view loaded successfully!");
  };

  // Background canvas processing effect for immediate receipt layout downloading
  // useEffect(() => {
  //   if (!downloadingBooking) return;

  //   const generateDirectImage = async () => {
  //     setIsGeneratingBill(true); // 👈 1. START LOADING SPINNER NOW
  //     const element = document.getElementById("direct-bill-hidden-node");
  //     if (!element) {
  //       setDownloadingBooking(null);
  //       return;
  //     }

  //     try {
  //       const { default: html2canvas } = await import("html2canvas");

  //       const canvas = await html2canvas(element, {
  //         scale: 3, // Premium quality print multiplier
  //         useCORS: true,
  //         logging: false,
  //         backgroundColor: "#ffffff",
  //         onclone: (clonedDoc) => {
  //           const receipt = clonedDoc.getElementById("direct-bill-hidden-node");
  //           if (!receipt) return;

  //           // Force paper print guidelines 
  //           receipt.style.backgroundColor = "white";
  //           receipt.style.color = "black";
  //           receipt.style.borderRadius = "0px";
  //           receipt.style.border = "none";
  //           receipt.style.boxShadow = "none";

  //           // Hide decorative web components
  //           const webHeader = clonedDoc.querySelector(".gradient-sunset-direct");
  //           if (webHeader) webHeader.style.display = "none";

  //           // Enforce layout parameters for the Tax Invoice header block
  //           const printHeader = clonedDoc.querySelector(".print-header-direct");
  //           if (printHeader) {
  //             printHeader.style.setProperty("display", "flex", "important");
  //             printHeader.style.flexDirection = "row";
  //             printHeader.style.justifyContent = "space-between";
  //             printHeader.style.padding = "2rem";
  //             printHeader.style.borderBottom = "4px solid black";
  //             printHeader.querySelectorAll("h1, h2, p").forEach((el) => (el.style.color = "black"));
  //           }

  //           const content = clonedDoc.querySelector(".content-area-direct");
  //           if (content) {
  //             content.style.backgroundColor = "white";
  //             content.style.padding = "2rem";
  //           }

  //           // Standardize copy presentation to pure black ink
  //           const allText = clonedDoc.querySelectorAll("p, span, h1, h2, h4, div");
  //           allText.forEach((text) => {
  //             text.style.color = "black";
  //             text.style.borderColor = "black";
  //           });

  //           // Outline wrapper styling configuration
  //           const amountBox = clonedDoc.querySelector(".amount-box-direct");
  //           if (amountBox) {
  //             amountBox.style.backgroundColor = "white";
  //             amountBox.style.border = "2px solid black";
  //             amountBox.style.borderRadius = "0px";
  //             amountBox.style.padding = "2rem";
  //           }

  //           const instructions = clonedDoc.querySelector(".instructions-direct");
  //           if (instructions) {
  //             instructions.style.backgroundColor = "white";
  //             instructions.style.border = "1px solid black";
  //             instructions.style.color = "black";
  //           }

  //           const badge = clonedDoc.querySelector(".badge-direct");
  //           if (badge) {
  //             badge.style.setProperty("background-color", "white", "important");
  //             badge.style.setProperty("background-image", "none", "important");
  //             badge.style.setProperty("color", "black", "important");
  //             badge.style.setProperty("border", "1px solid black", "important");
  //           }
  //         },
  //       });

  //       // Generate download action
  //       const image = canvas.toDataURL("image/png", 1.0);
  //       const link = document.createElement("a");
  //       link.href = image;
  //       link.download = `Receipt-${downloadingBooking._id}.png`;
  //       link.click();
  //       toast.success("Bill downloaded successfully!");
  //     } catch (err) {
  //       console.error("Direct download execution failed:", err);
  //       toast.error("Could not export receipt image file.");
  //     } finally {
  //       // Reset state tracker to safely cleanly unmount background DOM context structure
  //       setDownloadingBooking(null);
  //       setIsGeneratingBill(false); // 👈 1. STOP LOADING SPINNER NOW
  //     }
  //   };

  //   // Give React sufficient cycle overhead layout tick timing to render element nodes cleanly
  //   const latencyTimeout = setTimeout(() => {
  //     generateDirectImage();
  //   }, 150);

  //   return () => clearTimeout(latencyTimeout);
  // }, [downloadingBooking, bikes]);

  // Background canvas processing effect for immediate receipt layout downloading
  useEffect(() => {
    if (!downloadingBooking) return;

    const generateDirectImage = async () => {
      setIsGeneratingBill(true); // START LOADING SPINNER NOW
      const element = document.getElementById("direct-bill-hidden-node");
      if (!element) {
        setDownloadingBooking(null);
        return;
      }

      let iframe = null;
      try {
        const { default: html2canvas } = await import("html2canvas");

        // 1. Create a hidden isolated iframe to render ONLY the bill element.
        // This prevents html2canvas from traversing the main page's massive DOM.
        iframe = document.createElement("iframe");
        iframe.style.position = "absolute";
        iframe.style.top = "-9999px";
        iframe.style.left = "-9999px";
        iframe.style.width = "500px";
        iframe.style.visibility = "hidden";
        document.body.appendChild(iframe);

        const doc = iframe.contentDocument || iframe.contentWindow.document;

        // 2. Copy all stylesheets and Tailwind styles from parent document to the iframe
        const styles = document.querySelectorAll("style, link[rel='stylesheet']");
        styles.forEach((style) => {
          doc.head.appendChild(style.cloneNode(true));
        });

        // 3. Clone and insert the bill element inside the iframe body
        const clonedElement = element.cloneNode(true);
        clonedElement.style.position = "static";
        clonedElement.style.margin = "0";
        doc.body.appendChild(clonedElement);

        // 4. Wait for any images (e.g. logo) inside the iframe to load
        const images = Array.from(doc.querySelectorAll("img"));
        await Promise.all(
          images.map((img) => {
            if (img.complete) return Promise.resolve();
            return new Promise((resolve) => {
              img.onload = resolve;
              img.onerror = resolve;
            });
          })
        );

        // 5. Run html2canvas on the isolated element inside the iframe context
        const canvas = await html2canvas(clonedElement, {
          scale: 2, // Optimized resolution multiplier (faster than scale 3)
          useCORS: true,
          logging: false,
          backgroundColor: "#ffffff",
          onclone: (clonedDoc) => {
            const receipt = clonedDoc.getElementById("direct-bill-hidden-node");
            if (!receipt) return;

            // Force paper print guidelines
            receipt.style.backgroundColor = "white";
            receipt.style.color = "black";
            receipt.style.borderRadius = "0px";
            receipt.style.border = "none";
            receipt.style.boxShadow = "none";

            // Hide decorative web components
            const webHeader = clonedDoc.querySelector(
              ".gradient-sunset-direct",
            );
            if (webHeader) webHeader.style.display = "none";

            // Enforce layout parameters for the Tax Invoice header block
            const printHeader = clonedDoc.querySelector(".print-header-direct");
            if (printHeader) {
              printHeader.style.setProperty("display", "flex", "important");
              printHeader.style.flexDirection = "row";
              printHeader.style.justifyContent = "space-between";
              printHeader.style.padding = "2rem";
              printHeader.style.borderBottom = "4px solid black";
              printHeader
                .querySelectorAll("h1, h2, p")
                .forEach((el) => (el.style.color = "black"));
            }

            const content = clonedDoc.querySelector(".content-area-direct");
            if (content) {
              content.style.backgroundColor = "white";
              content.style.padding = "2rem";
            }

            // Standardize copy presentation to pure black ink
            const allText = clonedDoc.querySelectorAll(
              "p, span, h1, h2, h4, div",
            );
            allText.forEach((text) => {
              text.style.color = "black";
              text.style.borderColor = "black";
            });

            // Outline wrapper styling configuration
            const amountBox = clonedDoc.querySelector(".amount-box-direct");
            if (amountBox) {
              amountBox.style.backgroundColor = "white";
              amountBox.style.border = "2px solid black";
              amountBox.style.borderRadius = "0px";
              amountBox.style.padding = "2rem";
            }

            const instructions = clonedDoc.querySelector(
              ".instructions-direct",
            );
            if (instructions) {
              instructions.style.backgroundColor = "white";
              instructions.style.border = "1px solid black";
              instructions.style.color = "black";
            }

            const badge = clonedDoc.querySelector(".badge-direct");
            if (badge) {
              badge.style.setProperty("background-color", "white", "important");
              badge.style.setProperty("background-image", "none", "important");
              badge.style.setProperty("color", "black", "important");
              badge.style.setProperty("border", "1px solid black", "important");
            }
          },
        });

        // Generate download action
        const image = canvas.toDataURL("image/png", 1.0);
        const link = document.createElement("a");
        link.href = image;
        link.download = `Receipt-${downloadingBooking._id}.png`;
        link.click();
        toast.success("Bill downloaded successfully!");
      } catch (err) {
        console.error("Direct download execution failed:", err);
        toast.error("Could not export receipt image file.");
      } finally {
        // Cleanup temporary iframe
        if (iframe && iframe.parentNode) {
          iframe.parentNode.removeChild(iframe);
        }
        setDownloadingBooking(null);
        setIsGeneratingBill(false);
      }
    };

    // Give React sufficient cycle overhead layout tick timing to render element nodes cleanly
    const latencyTimeout = setTimeout(() => {
      generateDirectImage();
    }, 150);

    return () => clearTimeout(latencyTimeout);
  }, [downloadingBooking, bikes]);

  const handleBillClick = (booking) => {
    setFetchingBillId(booking._id);
    setIsGeneratingBill(true);
    setDownloadingBooking(booking);
  };

  const handleTripBillClick = (booking) => {
    const parentId = booking.parent_booking_id?._id || booking.parent_booking_id;
    const childId = booking.extension_booking_id?._id || booking.extension_booking_id;
    const parent = (typeof booking.parent_booking_id === "object" && booking.parent_booking_id?.start_datetime)
      ? booking.parent_booking_id
      : (parentId ? bookings?.find((b) => b._id === parentId) : null);
    const child = (typeof booking.extension_booking_id === "object" && booking.extension_booking_id?.end_datetime)
      ? booking.extension_booking_id
      : (childId ? bookings?.find((b) => b._id === childId) : null);

    let consolidated = { ...booking };
    if (parent) {
      consolidated = {
        ...booking,
        start_datetime: parent.start_datetime,
        total_amount: (Number(parent.total_amount) || 0) + (Number(booking.total_amount) || 0),
        deposit_amount: parent.deposit_amount || 0,
      };
    } else if (child) {
      consolidated = {
        ...booking,
        end_datetime: child.end_datetime,
        total_amount: (Number(booking.total_amount) || 0) + (Number(child.total_amount) || 0),
      };
    }
    handleBillClick(consolidated);
  };


  // Add this inside your Bookings component
  useEffect(() => {
    if (!isOpen) {
      setBikeSearch(""); // Reset bike search when the dialog closes
    }
  }, [isOpen]);

  useEffect(() => {
    if (!editingBooking) {
      setBikeSearch("");
    }
  }, [editingBooking]);

  // useEffect(() => {
  //   const checkDates = async () => {
  //     // Determine which data to use (Edit form or Create form)
  //     const activeData = editingBooking ? editFormData : formData;

  //     if (
  //       !activeData.bike_id ||
  //       !activeData.start_datetime ||
  //       !activeData.end_datetime
  //     ) {
  //       setAvailabilityMessage(null);
  //       setIsAvailable(null);
  //       return;
  //     }

  //     const start = new Date(activeData.start_datetime);
  //     const end = new Date(activeData.end_datetime);

  //     if (end <= start) {
  //       setAvailabilityMessage("⚠️ Return date must be after pickup date");
  //       setIsAvailable(false);
  //       return;
  //     }

  //     // Call API
  //     const result = await checkAvailability(activeData.bike_id, start, end);

  //     // If we are editing, we should ignore the "overlap" if it's the current booking itself
  //     if (!result.isAvailable && result.bookingId === editingBooking) {
  //       setAvailabilityMessage("✅ This is your current slot");
  //       setIsAvailable(true);
  //       return;
  //     }

  //     if (!result.isAvailable && result.bookedFrom) {
  //       const fromDate = format(
  //         new Date(result.bookedFrom),
  //         "dd/MM/yyyy hh:mm a",
  //       );
  //       const toDate = format(new Date(result.bookedTo), "dd/MM/yyyy hh:mm a");
  //       setAvailabilityMessage(`❌ Already booked: ${fromDate} to ${toDate}`);
  //       setIsAvailable(false);
  //     } else {
  //       setAvailabilityMessage(
  //         result.isAvailable ? "✅ Bike is available" : result.message,
  //       );
  //       setIsAvailable(result.isAvailable);
  //     }
  //   };

  //   checkDates();
  // }, [
  //   formData.bike_id,
  //   formData.start_datetime,
  //   formData.end_datetime,
  //   editingBooking,
  //   checkAvailability,
  // ]);

  const handleCreateCustomer = async (e) => {
    e.preventDefault();

    // 1. Prepare Customer FormData
    const customerData = new FormData();
    customerData.append("name", newCustomer.name);
    customerData.append("phone", newCustomer.phone);
    customerData.append("email", newCustomer.email);
    // Add your files
    if (newCustomer.aadhaar_image)
      customerData.append("aadhaar_image", newCustomer.aadhaar_image);
    if (newCustomer.license_image)
      customerData.append("license_image", newCustomer.license_image);

    try {
      setUploading(true);

      // 2. CREATE CUSTOMER AND WAIT
      // mutateAsync returns the 'customer' object from your backend res.json(customer)
      const savedCustomer =
        await createCustomerMutation.mutateAsync(customerData);

      // 3. UPDATE BOOKING FORM STATE IMMEDIATELY
      // We put the new ID and details directly into the booking formData
      setFormData((prev) => ({
        ...prev,
        customer_id: savedCustomer._id,
        customer_name: savedCustomer.name,
        contact_number: savedCustomer.phone,
      }));

      toast.success(`Customer ${savedCustomer.name} created and selected!`);

      // 4. EXIT CUSTOMER FORM
      setShowCustomerForm(false);

      // Optional: If you want to finish the booking AUTOMATICALLY right now:
      // await handleCreateBooking();
    } catch (error) {
      // Error is handled by the hook's onError, but you can add extra logic here
      console.error("Sequence Error:", error);
    } finally {
      setUploading(false);
    }
  };

  // useEffect(() => {
  //   const checkDates = async () => {
  //     // 🚀 DO NOT CHECK when edit form first opens
  //     if (editingBooking && !hasEditedFields) {
  //       setAvailabilityMessage(null);
  //       setIsAvailable(null);
  //       return;
  //     }

  //     if (
  //       !formData.bike_id ||
  //       !formData.start_datetime ||
  //       !formData.end_datetime
  //     ) {
  //       setAvailabilityMessage(null);
  //       setIsAvailable(null);
  //       return;
  //     }

  //     const start = new Date(formData.start_datetime);
  //     const end = new Date(formData.end_datetime);

  //     if (end <= start) {
  //       setAvailabilityMessage("⚠️ Return date must be after pickup date");
  //       setIsAvailable(false);
  //       return;
  //     }

  //     // Note: Ensure your hook is named 'checkAvailability' or 'checkBikeAvailability'
  //     const result = await checkAvailability(formData.bike_id, start, end);
  //     setIsAvailable(result.isAvailable);
  //     setAvailabilityMessage(
  //       result.isAvailable ? "✅ Bike is available" : result.message,
  //     );
  //   };

  //   checkDates();
  // }, [formData.bike_id, formData.start_datetime, formData.end_datetime]);

  // Add this function to handle file to URL conversion for previews

  const handleFileChange = (e, type) => {
    const file = e.target.files?.[0];
    if (file) {
      setFormData((prev) => ({ ...prev, [`${type}_file`]: file }));
      const reader = new FileReader();
      reader.onloadend = () => {
        if (type === "aadhaar") setAadhaarPreview(reader.result);
        if (type === "license") setLicensePreview(reader.result);
      };
      reader.readAsDataURL(file);
    }
  };

  // Edit form state
  const [editFormData, setEditFormData] = useState(emptyFormData);
  const [hasEditedFields, setHasEditedFields] = useState(false);
  const [originalBookingData, setOriginalBookingData] = useState(null);

  // useEffect(() => {
  //   const checkDates = async () => {
  //     const activeData = editingBooking ? editFormData : formData;

  //     if (
  //       !activeData.bike_id ||
  //       !activeData.start_datetime ||
  //       !activeData.end_datetime
  //     ) {
  //       setAvailabilityMessage(null);
  //       setIsAvailable(null);
  //       return;
  //     }

  //     const start = new Date(activeData.start_datetime);

  //     const end = new Date(activeData.end_datetime);

  //     if (end <= start) {
  //       setAvailabilityMessage("⚠️ Return date must be after pickup date");
  //       setIsAvailable(false);
  //       return;
  //     }

  //     // ✅ CALL API WITH BOOKING ID
  //     const result = await checkAvailability(
  //       activeData.bike_id,
  //       start,
  //       end,
  //       editingBooking, // 🔥 important
  //     );

  //     // Ignore same booking conflict
  //     if (!result.isAvailable && result.bookingId === editingBooking) {
  //       setAvailabilityMessage("✅ This is your current slot");
  //       setIsAvailable(true);
  //       return;
  //     }

  //     if (!result.isAvailable && result.bookedFrom) {
  //       const fromDate = format(
  //         new Date(result.bookedFrom),
  //         "dd/MM/yyyy hh:mm a",
  //       );

  //       const toDate = format(new Date(result.bookedTo), "dd/MM/yyyy hh:mm a");

  //       setAvailabilityMessage(`❌ Already booked: ${fromDate} to ${toDate}`);

  //       setIsAvailable(false);
  //     } else {
  //       setAvailabilityMessage("✅ Bike is available");

  //       setIsAvailable(true);
  //     }
  //   };

  //   checkDates();
  // }, [
  //   formData.bike_id,
  //   formData.start_datetime,
  //   formData.end_datetime,

  //   editFormData.bike_id,
  //   editFormData.start_datetime,
  //   editFormData.end_datetime,

  //   editingBooking,
  // ]);

  // useEffect(() => {
  //   const checkDates = async () => {
  //     // 🚨 Prevent check when edit first opens
  //     if (editingBooking && !hasEditedFields) {
  //       setAvailabilityMessage(null);
  //       setIsAvailable(null);
  //       return;
  //     }

  //     const activeData = editingBooking ? editFormData : formData;

  //     if (
  //       !activeData.bike_id ||
  //       !activeData.start_datetime ||
  //       !activeData.end_datetime
  //     ) {
  //       setAvailabilityMessage(null);
  //       setIsAvailable(null);
  //       return;
  //     }

  //     const start = new Date(activeData.start_datetime);

  //     const end = new Date(activeData.end_datetime);

  //     if (end <= start) {
  //       setAvailabilityMessage("⚠️ Return date must be after pickup date");
  //       setIsAvailable(false);
  //       return;
  //     }

  //     // ⭐ CRITICAL FIX — Ignore unchanged values
  //     if (
  //       editingBooking &&
  //       originalBookingData &&
  //       activeData.bike_id === originalBookingData.bike_id &&
  //       new Date(activeData.start_datetime).toISOString() ===
  //         new Date(originalBookingData.start_datetime).toISOString() &&
  //       new Date(activeData.end_datetime).toISOString() ===
  //         new Date(originalBookingData.end_datetime).toISOString()
  //     ) {
  //       setAvailabilityMessage(null);
  //       setIsAvailable(null);
  //       return;
  //     }

  //     // 🚀 Call API
  //     const result = await checkAvailability(
  //       activeData.bike_id,
  //       start,
  //       end,
  //       editingBooking,
  //     );

  //     // if (!result.isAvailable && result.bookedFrom) {
  //     //   const fromDate = format(
  //     //     new Date(result.bookedFrom),
  //     //     "dd/MM/yyyy hh:mm a",
  //     //   );

  //     //   const toDate = format(new Date(result.bookedTo), "dd/MM/yyyy hh:mm a");

  //     //   setAvailabilityMessage(`❌ Already booked: ${fromDate} to ${toDate}`);

  //     //   setIsAvailable(false);
  //     // } else {
  //     //   setAvailabilityMessage("✅ Bike is available");

  //     //   setIsAvailable(true);
  //     // }

  //     // 🚨 Ignore SAME booking conflict
  //     if (!result.isAvailable && result.bookingId === editingBooking) {
  //       setAvailabilityMessage(null);
  //       setIsAvailable(true);
  //       return;
  //     }

  //     if (!result.isAvailable && result.bookedFrom) {
  //       const fromDate = format(
  //         new Date(result.bookedFrom),
  //         "dd/MM/yyyy hh:mm a",
  //       );

  //       const toDate = format(new Date(result.bookedTo), "dd/MM/yyyy hh:mm a");

  //       setAvailabilityMessage(`❌ Already booked: ${fromDate} to ${toDate}`);

  //       setIsAvailable(false);
  //     } else {
  //       setAvailabilityMessage("✅ Bike is available");

  //       setIsAvailable(true);
  //     }
  //   };

  //   checkDates();
  // }, [
  //   formData.bike_id,
  //   formData.start_datetime,
  //   formData.end_datetime,

  //   editFormData.bike_id,
  //   editFormData.start_datetime,
  //   editFormData.end_datetime,

  //   editingBooking,
  //   originalBookingData,
  // ]);

  useEffect(() => {
    const checkDates = async () => {
      // 🚨 VERY IMPORTANT
      // Do not check when edit form first opens
      if (editingBooking && !hasEditedFields) {
        setAvailabilityMessage(null);
        setIsAvailable(null);

        return;
      }

      const activeData = editingBooking ? editFormData : formData;

      if (
        !activeData.bike_id ||
        !activeData.start_datetime ||
        !activeData.end_datetime
      ) {
        setAvailabilityMessage(null);
        setIsAvailable(null);
        return;
      }

      const start = new Date(activeData.start_datetime);

      const end = new Date(activeData.end_datetime);

      if (end <= start) {
        setAvailabilityMessage("⚠️ Return date must be after pickup date");

        setIsAvailable(false);
        return;
      }

      // Ignore original unchanged values
      if (
        editingBooking &&
        originalBookingData &&
        activeData.bike_id === originalBookingData.bike_id &&
        activeData.start_datetime === originalBookingData.start_datetime &&
        activeData.end_datetime === originalBookingData.end_datetime
      ) {
        setAvailabilityMessage(null);
        setIsAvailable(null);
        return;
      }

      // Call API

      const result = await checkAvailability(
        activeData.bike_id,
        start,
        end,
        false, // not a cluster booking
        editingBooking // bookingId
      );

      // const result = await checkAvailability(
      //   activeData.bike_id,
      //   start,
      //   end,
      //   editingBooking,
      // );

      // Ignore same booking conflict
      if (!result.isAvailable && result.bookingId === editingBooking) {
        setAvailabilityMessage(null);
        setIsAvailable(true);
        return;
      }

      // Real conflict
      if (!result.isAvailable && result.bookedFrom) {
        const fromDate = format(
          new Date(result.bookedFrom),
          "dd/MM/yyyy hh:mm a",
        );

        const toDate = format(new Date(result.bookedTo), "dd/MM/yyyy hh:mm a");

        setAvailabilityMessage(`❌ Already booked: ${fromDate} to ${toDate}`);

        setIsAvailable(false);
      } else {
        setAvailabilityMessage("✅ Bike is available");

        setIsAvailable(true);
      }
    };

    checkDates();
  }, [
    formData.bike_id,
    formData.start_datetime,
    formData.end_datetime,

    editFormData.bike_id,
    editFormData.start_datetime,
    editFormData.end_datetime,

    editingBooking,
    originalBookingData,
    hasEditedFields, // ⭐ IMPORTANT
  ]);

  //   useEffect(() => {

  //   const runCheck = async () => {

  //     if (!extendDialog) return;

  //     if (!extendData.new_end_datetime) return;

  //     const bikeId =
  //       extendDialog.bike_id?._id ||
  //       extendDialog.bike_id;

  //     const oldEnd =
  //       new Date(
  //         extendDialog.end_datetime
  //       );

  //     const newEnd =
  //       new Date(
  //         extendData.new_end_datetime
  //       );

  //     if (newEnd <= oldEnd) {

  //       setExtendMessage(
  //         "⚠️ New end must be after current end"
  //       );

  //       setIsExtendAvailable(false);

  //       return;

  //     }

  //     const result =
  //       await checkAvailability(

  //         bikeId,
  //         oldEnd,
  //         newEnd,
  //         extendDialog._id

  //       );

  //     if (!result.isAvailable) {

  //       if (result.bookedFrom) {

  //         const from =
  //           format(
  //             new Date(result.bookedFrom),
  //             "dd/MM/yyyy hh:mm a"
  //           );

  //         const to =
  //           format(
  //             new Date(result.bookedTo),
  //             "dd/MM/yyyy hh:mm a"
  //           );

  //         setExtendMessage(
  //           `❌ Already booked: ${from} to ${to}`
  //         );

  //       }

  //       else {

  //         setExtendMessage(
  //           result.message
  //         );

  //       }

  //       setIsExtendAvailable(false);

  //     }

  //     else {

  //       setExtendMessage(
  //         "✅ Bike available"
  //       );

  //       setIsExtendAvailable(true);

  //     }

  //   };

  //   runCheck();

  // }, [

  //   extendData.new_end_datetime

  // ]);

  useEffect(() => {
    const runCheck = async () => {
      if (!extendDialog) return;

      if (!extendData.new_end_datetime) return;

      const bikeId = extendDialog.bike_id?._id || extendDialog.bike_id;

      const oldEnd = new Date(extendDialog.end_datetime);

      const newEnd = new Date(extendData.new_end_datetime);

      if (newEnd <= oldEnd) {
        setExtendMessage("⚠️ New end must be after current end");

        setIsExtendAvailable(false);

        return;
      }

      const result = await checkAvailability(
        bikeId,
        oldEnd,
        newEnd,
        extendDialog._id,
      );

      if (!result.isAvailable) {
        if (result.bookedFrom) {
          const from = format(
            new Date(result.bookedFrom),
            "dd/MM/yyyy hh:mm a",
          );

          const to = format(new Date(result.bookedTo), "dd/MM/yyyy hh:mm a");

          setExtendMessage(`❌ Already booked: ${from} to ${to}`);
        } else {
          setExtendMessage(result.message);
        }

        setIsExtendAvailable(false);
      } else {
        setExtendMessage("✅ Bike available");

        setIsExtendAvailable(true);
      }
    };

    runCheck();
  }, [extendData.new_end_datetime]);

  useEffect(() => {
    const searchVal = searchParams.get("search");
    if (searchVal) {
      setSearchQuery(searchVal);
      if (bookings && bookings.length > 0) {
        const matched = bookings.find(
          (b) =>
            b._id === searchVal ||
            b._id?.toLowerCase().includes(searchVal.toLowerCase())
        );
        if (matched) {
          setExpandedBookingId(matched._id);
        }
      }
    }
  }, [searchParams, bookings]);


  // const filteredBookings = bookings
  //   ?.filter((booking) => {
  //     if (activeTab === "all") return true;
  //     return booking.status === activeTab;
  //   })
  //   ?.filter((booking) => {
  //     if (!searchQuery) return true;

  //     const query = searchQuery.toLowerCase();
  //     return (
  //       booking._id?.toLowerCase().includes(query) ||
  //       booking.customers?.name?.toLowerCase().includes(query) ||
  //       booking.customers?.phone?.includes(query) ||
  //       booking.bikes?.model?.toLowerCase().includes(query) ||
  //       booking.bikes?.number_plate?.toLowerCase().includes(query)
  //     );
  //   });

  const [currentPage, setCurrentPage] = useState(1);
  const BOOKINGS_PER_PAGE = 20;

  // Debounced search query to eliminate UI stutter when typing
  const [debouncedSearch, setDebouncedSearch] = useState(searchQuery);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery);
    }, 250);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    setCurrentPage(1);
  }, [activeTab, debouncedSearch]);

  // 🎯 Pre-calculated financials map to avoid calculating getBookingFinancials repeatedly
  const financialsMap = useMemo(() => {
    const map = new Map();
    if (!bookings) return map;
    for (let i = 0; i < bookings.length; i++) {
      const b = bookings[i];
      map.set(String(b._id), getBookingFinancials(b));
    }
    return map;
  }, [bookings]);

  const filteredBookings = useMemo(() => {
    return (
      (bookings || [])
        .map((booking) => ({
          ...booking,
          _financials: financialsMap.get(String(booking._id)) || getBookingFinancials(booking),
        }))
        .filter((booking) => {
          if (activeTab === "all") return true;
          return booking.status === activeTab;
        })
        .filter((booking) => {
          if (paymentFilter === "all") return true;
          const { pendingAmount, paidAmount, isNew } = booking._financials;
          if (!isNew) {
            if (paymentFilter === "paid") return booking.payment_status === "paid";
            return false;
          }
          if (paymentFilter === "pending_due") return pendingAmount > 0 && booking.status !== "cancelled";
          if (paymentFilter === "partial") return booking.payment_status === "partial" || (paidAmount > 0 && pendingAmount > 0);
          if (paymentFilter === "paid") return booking.payment_status === "paid" || (pendingAmount === 0 && paidAmount > 0);
          return true;
        })
        .filter((booking) => {
          if (!debouncedSearch) return true;

          const query = debouncedSearch.toLowerCase().trim();
          return (
            booking._id?.toLowerCase().includes(query) ||
            booking.customers?.name?.toLowerCase().includes(query) ||
            booking.customer_name?.toLowerCase().includes(query) ||
            booking.customers?.phone?.includes(query) ||
            booking.contact_number?.includes(query) ||
            booking.bikes?.model?.toLowerCase().includes(query) ||
            booking.vehicle_make_model?.toLowerCase().includes(query) ||
            booking.bikes?.number_plate?.toLowerCase().includes(query)
          );
        })
    );
  }, [bookings, financialsMap, activeTab, debouncedSearch, paymentFilter]);

  // 🎯 Pending dues count for badge indicator (only for new flow bookings)
  const pendingDuesCount = useMemo(() => {
    return (bookings || []).filter((b) => {
      const fin = financialsMap.get(String(b._id)) || getBookingFinancials(b);
      return fin.isNew && fin.pendingAmount > 0 && b.status !== "cancelled";
    }).length;
  }, [bookings, financialsMap]);

  const totalPages = Math.ceil((filteredBookings?.length || 0) / BOOKINGS_PER_PAGE) || 1;
  const paginatedBookings = useMemo(() => {
    const start = (currentPage - 1) * BOOKINGS_PER_PAGE;
    return filteredBookings.slice(start, start + BOOKINGS_PER_PAGE);
  }, [filteredBookings, currentPage]);

  // Filtered customers for search
  const filteredCustomers = useMemo(() => {
    if (!customers) return [];
    if (!customerSearch) return customers;
    const q = customerSearch.toLowerCase();
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.phone.includes(q) ||
        (c.email && c.email.toLowerCase().includes(q)),
    );
  }, [customers, customerSearch]);

  const resetForm = () => {
    setFormData(emptyFormData);
    setAadhaarPreview(null);
    setLicensePreview(null);
    setCustomerSearch("");
    setBikeSearch("");
  };

  // Status transitions
  const handleStatusUpdate = async (bookingId, newStatus) => {
    if (newStatus === "active") {
      setStartRideDialog(bookingId);
      setStartRideData({ fuel_out_liters: "", km_in: "" });
      return;
    }
    if (newStatus === "completed") {
      setCompletionDialog(bookingId);
      setCompletionData(emptyCompletionData);
      return;
    }
    await updateStatus.mutateAsync({ id: bookingId, status: newStatus });
  };

  // Start ride confirm
  const handleStartRideConfirm = async () => {
    if (!startRideDialog) return;
    const fuelValue = Number(startRideData.fuel_out_liters) || null;
    const kmInValue = startRideData.km_in !== "" && startRideData.km_in !== undefined
      ? Number(startRideData.km_in)
      : undefined;
    if (kmInValue !== undefined && (isNaN(kmInValue) || kmInValue < 0)) {
      toast.error("KM In must be a valid non-negative odometer reading");
      return;
    }
    await updateBooking.mutateAsync({
      id: startRideDialog,
      data: {
        fuel_out_liters: fuelValue,
        ...(kmInValue !== undefined ? { km_in: kmInValue } : {}),
      },
    });
    await updateStatus.mutateAsync({ id: startRideDialog, status: "active" });
    setStartRideDialog(null);
    toast.success("Rental started");
  };

  // Completion confirm
  // const handleCompletionConfirm = async () => {
  //   if (!completionDialog) return;
  //   const booking = bookings?.find((b) => b._id === completionDialog);
  //   if (!booking) return;

  //   const penalty = Number(completionData.penalty_amount) || 0;
  //   const challan = Number(completionData.challan_amount) || 0;
  //   const damage = Number(completionData.damage_cost) || 0;
  //   const totalDeductions = penalty + challan + damage;
  //   const depositAfter = Math.max(
  //     0,
  //     (booking.deposit_amount || 0) - totalDeductions,
  //   );

  //   await updateBooking.mutateAsync({
  //     id: completionDialog,
  //     fuel_in_liters: Number(completionData.fuel_in_liters) || null,
  //     penalty_amount: penalty,
  //     challan_amount: challan,
  //     damage_cost: damage,
  //     payment_method: completionData.payment_method,
  //     remarks: completionData.remarks || booking.remarks || undefined,
  //   });
  //   await updateStatus.mutateAsync({
  //     id: completionDialog,
  //     status: "completed",
  //   });
  //   setCompletionDialog(null);
  //   setCompletionData(emptyCompletionData);
  //   if (totalDeductions > 0) {
  //     toast.success(
  //       `Ride completed. ₹${totalDeductions} deducted from deposit. Refundable: ₹${depositAfter}`,
  //     );
  //   } else {
  //     toast.success("Ride completed successfully");
  //   }
  // };

  const handleCompletionConfirm = async () => {
    if (!completionDialog) return;

    const booking = bookings?.find((b) => b._id === completionDialog);
    if (!booking) return;

    const fuelAmount = Number(completionData.fuel_amount) || 0;
    const extraHours = Number(completionData.extra_hours) || 0;
    const challan = Number(completionData.challan_amount) || 0;
    const damage = Number(completionData.damage_cost) || 0;

    const totalDeductions = fuelAmount + extraHours + challan + damage;

    const effectiveDeposit = (booking.deposit_amount || 0) > 0
      ? booking.deposit_amount
      : (booking.deposit_held_in?.deposit_amount || booking.parent_booking_id?.deposit_amount || 0);

    const depositAfter = Math.max(
      0,
      effectiveDeposit - totalDeductions,
    );

    try {
      // ✅ IMPORTANT: use FormData for image upload
      const formData = new FormData();

      formData.append(
        "fuel_in_liters",
        Number(completionData.fuel_in_liters) || "",
      );
      if (completionData.km_out !== "" && completionData.km_out !== undefined) {
        const kmOutVal = Number(completionData.km_out);
        if (isNaN(kmOutVal) || kmOutVal < 0) {
          toast.error("KM Out must be a valid non-negative odometer reading");
          return;
        }
        formData.append("km_out", kmOutVal);
      }
      formData.append("fuel_amount", fuelAmount);
      formData.append("extra_hours", extraHours);
      formData.append("challan_amount", challan);
      formData.append("damage_cost", damage);
      formData.append("payment_method", completionData.payment_method);
      formData.append(
        "remarks",
        completionData.remarks || booking.remarks || "",
      );

      // ✅ ADD THIS (IMAGE)
      if (completionData.payment_screenshot) {
        formData.append(
          "payment_screenshot",
          completionData.payment_screenshot,
        );
      }

      // ✅ SEND FORM DATA
      await updateBooking.mutateAsync({
        id: completionDialog,
        data: formData, // 👈 IMPORTANT CHANGE
      });

      // ✅ STATUS UPDATE
      await updateStatus.mutateAsync({
        id: completionDialog,
        status: "completed",
      });

      setCompletionDialog(null);
      setCompletionData(emptyCompletionData);

      if (totalDeductions > 0) {
        toast.success(
          `Ride completed. ₹${totalDeductions} deducted. Refundable: ₹${depositAfter}`,
        );
      } else {
        toast.success("Ride completed successfully");
      }
    } catch (error) {
      console.error(error);
      toast.error("Failed to complete ride");
    }
  };

  // Mark payment as paid
  const handleMarkPaid = async (bookingId) => {
    await updateBooking.mutateAsync({
      id: bookingId,
      data: {
        payment_status: "paid",
      },
    });

    toast.success("Payment marked as paid");
  };

  // Document handlers
  const handleAadhaarChange = (e, setter, data) => {
    const file = e.target.files?.[0];
    if (file) {
      setter({ ...data, aadhaar_file: file });
      const reader = new FileReader();
      reader.onloadend = () => setAadhaarPreview(reader.result);
      reader.readAsDataURL(file);
    }
  };

  const handleLicenseChange = (e, setter, data) => {
    const file = e.target.files?.[0];
    if (file) {
      setter({ ...data, license_file: file });
      const reader = new FileReader();
      reader.onloadend = () => setLicensePreview(reader.result);
      reader.readAsDataURL(file);
    }
  };

  const handlePaymentImageChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      setCompletionData((prev) => ({
        ...prev,
        payment_screenshot: file,
      }));

      const reader = new FileReader();
      reader.onloadend = () => {
        setPaymentPreview(reader.result);
      };
      reader.readAsDataURL(file);
    }
  };

  // Create booking
  // const handleCreateBooking = async (e) => {
  //   if (e) e.preventDefault();

  //   // 1. Prepare Data
  //   const dataToSend = new FormData();
  //   const selectedBike = bikes?.find((b) => b._id === formData.bike_id);
  //   const selectedCust = customers?.find((c) => c._id === formData.customer_id);

  //   // 2. Mandatory Fields (Match your Schema exactly)
  //   dataToSend.append("bike_id", formData.bike_id);
  //   dataToSend.append("customer_id", formData.customer_id);
  //   dataToSend.append("start_datetime", formData.start_datetime);
  //   dataToSend.append("end_datetime", formData.end_datetime);

  //   // Required strings that were missing
  //   dataToSend.append("customer_name", selectedCust?.name || "");
  //   dataToSend.append("contact_number", selectedCust?.phone || "");
  //   dataToSend.append(
  //     "vehicle_make_model",
  //     selectedBike ? `${selectedBike.brand} ${selectedBike.model}` : "Bike",
  //   );
  //   dataToSend.append("account_manager", "Admin"); // Required by Schema

  //   dataToSend.append("lead_source", formData.lead_source || "other");
  //   dataToSend.append("source_name", formData.source_name || "Direct");
  //   dataToSend.append("rental_type", formData.rental_type || "daily");
  //   dataToSend.append("deposit_amount", formData.deposit_amount || 0);
  //   dataToSend.append("total_amount", formData.total_amount || 0);
  //   dataToSend.append("payment_method", "cash");

  //   // 3. Files (Must match the fieldnames used in Controller)
  //   if (formData.aadhaar_file) {
  //     dataToSend.append("customer_id_proof_files", formData.aadhaar_file);
  //   }
  //   if (formData.license_file) {
  //     dataToSend.append("customer_license_files", formData.license_file);
  //   }

  //   try {
  //     setUploading(true);
  //     // Use the mutation hook you provided
  //     await adminCreateMutation.mutateAsync(dataToSend);
  //     setIsOpen(false);
  //     resetForm();
  //   } catch (err) {
  //     // Errors will be caught by the onError in your hook
  //   } finally {
  //     setUploading(false);
  //   }
  // };

  // const handleCreateBooking = async (e) => {
  //   if (e) e.preventDefault();

  //   try {
  //     setUploading(true);

  //     let finalCustomerId = formData.customer_id;
  //     let finalCustomerName = formData.customer_name;
  //     let finalCustomerPhone = formData.customer_phone;

  //     // 1️⃣ CREATE CUSTOMER FIRST (IF NEW)
  //     if (formData.is_new_customer) {
  //       console.log("🚀 Step 1: Creating new customer...");
  //       const customerFormData = new FormData();

  //       // Backend 'Customer' model expects: name, phone, email
  //       customerFormData.append("name", formData.customer_name);
  //       customerFormData.append("phone", formData.customer_phone);
  //       customerFormData.append("email", formData.customer_email || "");

  //       // IMPORTANT: Backend expects 'aadhaar_image' and 'license_image'
  //       // Your console shows they are stored in 'aadhaar_file' and 'license_file'
  //       if (!formData.aadhaar_file || !formData.license_file) {
  //         toast.error("Aadhaar and License files are required");
  //         setUploading(false);
  //         return;
  //       }

  //       customerFormData.append("aadhaar_image", formData.aadhaar_file);
  //       customerFormData.append("license_image", formData.license_file);

  //       // Call the customer creation API
  //       const savedCustomer =
  //         await createCustomer.mutateAsync(customerFormData);

  //       // Get the ID generated by MongoDB
  //       finalCustomerId = savedCustomer._id;
  //       console.log("✅ Customer Created with ID:", finalCustomerId);
  //     } else {
  //       // EXISTING CUSTOMER LOGIC
  //       const selectedCust = customers?.find(
  //         (c) => c._id === formData.customer_id,
  //       );
  //       if (!selectedCust) {
  //         toast.error("Please select a customer");
  //         setUploading(false);
  //         return;
  //       }
  //       finalCustomerId = selectedCust._id;
  //       finalCustomerName = selectedCust.name;
  //       finalCustomerPhone = selectedCust.phone;
  //     }

  //     // 2️⃣ PREPARE BOOKING DATA
  //     console.log("🚀 Step 2: Preparing booking data...");
  //     const bookingData = new FormData();
  //     const selectedBike = bikes?.find((b) => b._id === formData.bike_id);

  //     // Mandatory Booking Fields
  //     bookingData.append("customer_id", finalCustomerId);
  //     bookingData.append("bike_id", formData.bike_id);
  //     bookingData.append("customer_name", finalCustomerName);
  //     bookingData.append("contact_number", finalCustomerPhone);

  //     bookingData.append("start_datetime", formData.start_datetime);
  //     bookingData.append("end_datetime", formData.end_datetime);
  //     bookingData.append(
  //       "vehicle_make_model",
  //       selectedBike ? `${selectedBike.brand} ${selectedBike.model}` : "Bike",
  //     );
  //     bookingData.append(
  //       "account_manager",
  //       formData.account_manager || "Admin",
  //     );
  //     bookingData.append("rental_type", formData.rental_type || "daily");
  //     bookingData.append("lead_source", formData.lead_source || "other");
  //     bookingData.append("source_name", formData.source_name || "Direct");
  //     bookingData.append("deposit_amount", formData.deposit_amount || 0);
  //     bookingData.append("total_amount", formData.total_amount || 0);
  //     bookingData.append("payment_method", "cash");

  //     // Optional Booking Fields
  //     bookingData.append("fuel_quantity", formData.fuel_quantity || 0);
  //     bookingData.append("notes", formData.notes || "");
  //     bookingData.append("remarks", formData.remarks || "");

  //     // 3️⃣ SEND TO BACKEND
  //     await adminCreateMutation.mutateAsync(bookingData);

  //     setIsOpen(false);
  //     resetForm();
  //     toast.success("Booking completed successfully!");
  //   } catch (err) {
  //     console.error("❌ Process Error:", err);
  //     toast.error(
  //       err.response?.data?.message || "Failed to create customer or booking",
  //     );
  //   } finally {
  //     setUploading(false);
  //   }
  // };

  const handleCreateBooking = async (e) => {
    if (e) e.preventDefault();

    try {
      setUploading(true);

      let finalCustomerId = formData.customer_id;
      let finalCustomerName = formData.customer_name;
      let finalCustomerPhone = formData.customer_phone;
      let finalCustomerLocation = formData.customer_location;

      // 1️⃣ CREATE CUSTOMER FIRST (IF NEW)
      // if (formData.is_new_customer) {
      //   console.log("🚀 Step 1: Creating new customer...");
      //   const customerFormData = new FormData();

      //   // Backend 'Customer' model expects: name, phone, email
      //   customerFormData.append("name", formData.customer_name);
      //   customerFormData.append("phone", formData.customer_phone);
      //   customerFormData.append("email", formData.customer_email || "");

      //   // IMPORTANT: Backend expects 'aadhaar_image' and 'license_image'
      //   // Your console shows they are stored in 'aadhaar_file' and 'license_file'
      //   if (!formData.aadhaar_file || !formData.license_file) {
      //     toast.error("Aadhaar and License files are required");
      //     setUploading(false);
      //     return;
      //   }

      //   customerFormData.append("aadhaar_image", formData.aadhaar_file);
      //   customerFormData.append("license_image", formData.license_file);

      //   // Call the customer creation API
      //   const savedCustomer =
      //     await createCustomer.mutateAsync(customerFormData);

      //   // Get the ID generated by MongoDB
      //   finalCustomerId = savedCustomer._id;
      //   console.log("✅ Customer Created with ID:", finalCustomerId);
      // }

      // ... inside handleCreateBooking
      if (formData.is_new_customer) {
        console.log("🚀 Step 1: Creating new customer...");
        const customerFormData = new FormData();

        customerFormData.append("name", formData.customer_name);
        customerFormData.append("phone", formData.customer_phone);
        customerFormData.append("email", formData.customer_email || "");

        // Legacy Aadhaar and License
        if (!formData.aadhaar_file || !formData.license_file) {
          toast.error("Aadhaar and License files are required");
          setUploading(false);
          return;
        }
        customerFormData.append("aadhaar_image", formData.aadhaar_file);
        customerFormData.append("license_image", formData.license_file);

        // --- NEW CHANGE START ---
        // Append the 5 extra documents (from your new state)
        if (extraDocFiles && extraDocFiles.length > 0) {
          extraDocFiles.forEach((file) => {
            customerFormData.append("extra_documents", file);
          });
        }
        // --- NEW CHANGE END ---

        const savedCustomer =
          await createCustomer.mutateAsync(customerFormData);
        finalCustomerId = savedCustomer._id;
        console.log("✅ Customer Created with ID:", finalCustomerId);
      }
      // ... rest of the booking logic
      else {
        // EXISTING CUSTOMER LOGIC
        const selectedCust = customers?.find(
          (c) => c._id === formData.customer_id,
        );
        if (!selectedCust) {
          toast.error("Please select a customer");
          setUploading(false);
          return;
        }
        finalCustomerId = selectedCust._id;
        finalCustomerName = selectedCust.name;
        finalCustomerPhone = selectedCust.phone;
        finalCustomerLocation = selectedCust.address;
      }

      // 2️⃣ PREPARE BOOKING DATA
      console.log("🚀 Step 2: Preparing booking data...");
      const bookingData = new FormData();
      const selectedBike = bikes?.find((b) => b._id === formData.bike_id);

      // Mandatory Booking Fields
      bookingData.append("customer_id", finalCustomerId);
      bookingData.append("bike_id", formData.bike_id);
      bookingData.append("customer_name", finalCustomerName);
      bookingData.append("contact_number", finalCustomerPhone);
      bookingData.append("customer_location", finalCustomerLocation);

      // bookingData.append("start_datetime", formData.start_datetime);
      // bookingData.append("end_datetime", formData.end_datetime);

      bookingData.append(
        "start_datetime",
        new Date(formData.start_datetime).toISOString(),
      );
      bookingData.append(
        "end_datetime",
        new Date(formData.end_datetime).toISOString(),
      );

      bookingData.append(
        "vehicle_make_model",
        selectedBike ? (selectedBike.bike_name && selectedBike.model && selectedBike.bike_name !== selectedBike.model ? `${selectedBike.bike_name} ${selectedBike.model}` : (selectedBike.bike_name || selectedBike.model || "Bike")).replace(/^undefined\s*/i, "").trim() : "Bike",
      );
      bookingData.append(
        "account_manager",
        formData.account_manager || "Admin",
      );
      bookingData.append("rental_type", formData.rental_type || "daily");
      bookingData.append("lead_source", formData.lead_source || "other");
      bookingData.append("source_name", formData.source_name || "Direct");
      bookingData.append("deposit_amount", formData.deposit_amount || 0);
      bookingData.append("pickup_drop_charges", formData.pickup_drop_charges || 0);
      bookingData.append("total_amount", formData.total_amount || 0);
      const baseSplits = Array.isArray(formData.payment_splits) ? formData.payment_splits : [];
      const pendingAmt = formData.paid_amount !== undefined && formData.paid_amount !== "" ? Number(formData.paid_amount) || 0 : 0;
      const finalSplits = [
        ...baseSplits.map((s) => ({
          payment_method: s.payment_method || "cash",
          amount: Number(s.amount) || 0,
        })).filter((s) => s.amount > 0),
        ...(pendingAmt > 0
          ? [{ payment_method: formData.payment_method || "cash", amount: pendingAmt }]
          : []),
      ];

      if (finalSplits.length > 0) {
        const splitSum = finalSplits.reduce((sum, s) => sum + s.amount, 0);
        bookingData.append("paid_amount", splitSum);
        bookingData.append("payment_splits", JSON.stringify(finalSplits));
        bookingData.append("payment_method", finalSplits[0].payment_method);
      } else {
        bookingData.append(
          "paid_amount",
          formData.paid_amount !== undefined && formData.paid_amount !== ""
            ? formData.paid_amount
            : (formData.total_amount || 0)
        );
        bookingData.append("payment_method", formData.payment_method || "cash");
      }
      bookingData.append(
        "provider_partner_share",
        formData.provider_partner_share || 0,
      );
      bookingData.append(
        "reference_partner_share",
        formData.reference_partner_share || 0,
      );

      // Optional Booking Fields
      bookingData.append("fuel_quantity", formData.fuel_quantity || 0);
      bookingData.append("notes", formData.notes || "");
      bookingData.append("remarks", formData.remarks || "");

      // 3️⃣ SEND TO BACKEND
      await adminCreateMutation.mutateAsync(bookingData);

      setIsOpen(false);
      resetForm();
      setBikeSearch("");
      toast.success("Booking completed successfully!");
    } catch (err) {
      console.error("❌ Process Error:", err);
      toast.error(
        err.response?.data?.message || "Failed to create customer or booking",
      );
    } finally {
      setUploading(false);
    }
  };

  // const formatToLocalInput = (isoDate) => {
  //   if (!isoDate) return "";

  //   const date = new Date(isoDate);

  //   const offset = date.getTimezoneOffset();

  //   const local = new Date(date.getTime() - offset * 60000);

  //   return local.toISOString().slice(0, 16);
  // };

  const toLocalISO = (dateStr) => {
    if (!dateStr) return "";
    const date = new Date(dateStr);

    // Use Intl to format the date specifically for India
    // This produces a string like "2026-04-21 19:30"
    const options = {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    };

    const formatter = new Intl.DateTimeFormat("en-IN", options);
    const parts = formatter.formatToParts(date);
    const f = (type) => parts.find((p) => p.type === type).value;

    // Return in YYYY-MM-DDTHH:mm format required by <input type="datetime-local">
    return `${f("year")}-${f("month")}-${f("day")}T${f("hour")}:${f("minute")}`;
  };

  const handleEditBooking = (booking) => {
    if (booking.status === "completed" && !isAdminOnly) {
      toast.error("Access denied: Only admins can edit completed bookings");
      return;
    }
    setHasEditedFields(false);

    // setOriginalBookingData({
    //   bike_id: booking.bike_id?._id || booking.bike_id,
    //   start_datetime: booking.start_datetime,
    //   end_datetime: booking.end_datetime,
    // });

    setOriginalBookingData({
      bike_id: booking.bike_id?._id || booking.bike_id,

      // ⭐ MUST match editFormData format
      start_datetime: toLocalISO(booking.start_datetime),

      end_datetime: toLocalISO(booking.end_datetime),
    });

    setEditingBooking(booking._id);

    setEditFormData({
      // bike_id: booking.bike_id,

      bike_id: booking.bike_id?._id || booking.bike_id,

      // customer_id: booking.customer_id,
      customer_id: booking.customers?._id || booking.customer_id,
      // start_datetime: booking.start_datetime.slice(0, 16),
      // end_datetime: booking.end_datetime.slice(0, 16),

      start_datetime: toLocalISO(booking.start_datetime),
      end_datetime: toLocalISO(booking.end_datetime),
      notes: booking.notes || "",
      customer_name: booking.customer_name || booking.customers?.name || "",
      customer_phone: booking.contact_number || booking.customers?.phone || "",
      customer_email: booking.customer_email || booking.customers?.email || "",
      customer_location: booking.customer_location || "",
      is_new_customer: false,
      aadhaar_file: null,
      license_file: null,
      partner_name: booking.source_name || "",
      lead_source: booking.lead_source || "other",
      source_name: booking.source_name || "",
      rental_type: booking.rental_type || "daily",
      total_amount: String(booking.total_amount || ""),
      deposit_amount: String(booking.deposit_amount || ""),
      pickup_drop_charges:
        booking.pickup_drop_charges !== undefined && booking.pickup_drop_charges !== null
          ? String(booking.pickup_drop_charges)
          : "",
      reference_partner_share: String(booking.reference_partner_share || ""),
      provider_partner_share: String(booking.provider_partner_share || ""),
      fuel_quantity: String(booking.fuel_quantity || ""),
      fuel_out_liters:
        booking.fuel_out_liters !== undefined && booking.fuel_out_liters !== null
          ? String(booking.fuel_out_liters)
          : "",
      fuel_in_liters:
        booking.fuel_in_liters !== undefined && booking.fuel_in_liters !== null
          ? String(booking.fuel_in_liters)
          : "",
      km_in:
        booking.km_in !== undefined && booking.km_in !== null
          ? String(booking.km_in)
          : "",
      km_out:
        booking.km_out !== undefined && booking.km_out !== null
          ? String(booking.km_out)
          : "",
      fuel_amount:
        booking.fuel_amount !== undefined && booking.fuel_amount !== null
          ? String(booking.fuel_amount)
          : "",
      extra_hours:
        booking.extra_hours !== undefined && booking.extra_hours !== null
          ? String(booking.extra_hours)
          : "",
      penalty_amount:
        booking.penalty_amount !== undefined && booking.penalty_amount !== null
          ? String(booking.penalty_amount)
          : "",
      challan_amount:
        booking.challan_amount !== undefined && booking.challan_amount !== null
          ? String(booking.challan_amount)
          : "",
      damage_cost:
        booking.damage_cost !== undefined && booking.damage_cost !== null
          ? String(booking.damage_cost)
          : "",
      account_manager: booking.account_manager || "",
      remarks: booking.remarks || "",
      payment_method: booking.payment_method || "cash",
    });
  };

  //   const handleEditBooking = (booking) => {
  //      console.log("DB:", booking.start_datetime);
  //   console.log(
  //     "Formatted:",
  //     formatToLocalInput(booking.start_datetime)
  //   );

  //     setEditingBooking(booking._id);

  //     setEditFormData({
  //       bike_id: booking.bike_id,
  //       customer_id: booking.customer_id,

  //       // ✅ FIXED TIMEZONE ISSUE HERE
  //       // start_datetime: formatToLocalInput(booking.start_datetime),

  //       // end_datetime: formatToLocalInput(booking.end_datetime),

  //       start_datetime: formatToLocalInput(
  //   booking.start_datetime
  // ),

  // end_datetime: formatToLocalInput(
  //   booking.end_datetime
  // ),

  //       notes: booking.notes || "",

  //       customer_name: booking.customer_name || booking.customers?.name || "",

  //       customer_phone: booking.contact_number || booking.customers?.phone || "",

  //       customer_email: booking.customer_email || booking.customers?.email || "",

  //       customer_location: booking.customer_location || "",

  //       is_new_customer: false,
  //       aadhaar_file: null,
  //       license_file: null,

  //       partner_name: booking.source_name || "",
  //       lead_source: booking.lead_source || "other",
  //       source_name: booking.source_name || "",
  //       rental_type: booking.rental_type || "daily",

  //       total_amount: String(booking.total_amount || ""),

  //       deposit_amount: String(booking.deposit_amount || ""),

  //       reference_partner_share: String(booking.reference_partner_share || ""),

  //       provider_partner_share: String(booking.provider_partner_share || ""),

  //       fuel_quantity: String(booking.fuel_quantity || ""),

  //       account_manager: booking.account_manager || "",

  //       remarks: booking.remarks || "",

  //       payment_method: booking.payment_method || "cash",
  //     });
  //   };

  // Edit booking (full form)
  // const handleEditBooking = (booking) => {
  //   setEditingBooking(booking._id);
  //   setEditFormData({
  //     bike_id: booking.bike_id,
  //     customer_id: booking.customer_id,
  //     start_datetime: booking.start_datetime.slice(0, 16),
  //     end_datetime: booking.end_datetime.slice(0, 16),
  //     notes: booking.notes || "",
  //     customer_name: booking.customer_name || booking.customers?.name || "",
  //     customer_phone: booking.contact_number || booking.customers?.phone || "",
  //     customer_email: booking.customer_email || booking.customers?.email || "",
  //     customer_location: booking.customer_location || "",
  //     is_new_customer: false,
  //     aadhaar_file: null,
  //     license_file: null,
  //     partner_name: booking.source_name || "",
  //     lead_source: booking.lead_source || "other",
  //     source_name: booking.source_name || "",
  //     rental_type: booking.rental_type || "daily",
  //     total_amount: String(booking.total_amount || ""),
  //     deposit_amount: String(booking.deposit_amount || ""),
  //     reference_partner_share: String(booking.reference_partner_share || ""),
  //     provider_partner_share: String(booking.provider_partner_share || ""),
  //     fuel_quantity: String(booking.fuel_quantity || ""),
  //     account_manager: booking.account_manager || "",
  //     remarks: booking.remarks || "",
  //     payment_method: booking.payment_method || "cash",
  //   });
  // };

  // const handleSaveEdit = async () => {
  //   if (!editingBooking) return;
  //   const start = new Date(editFormData.start_datetime);
  //   const end = new Date(editFormData.end_datetime);
  //   if (end.getTime() <= start.getTime()) {
  //     toast.error("End time must be after start time");
  //     return;
  //   }
  //   if (!editFormData.total_amount || Number(editFormData.total_amount) <= 0) {
  //     toast.error("Please enter rental amount");
  //     return;
  //   }

  //   try {
  //     await updateBooking.mutateAsync({
  //       id: editingBooking,
  //       start_datetime: start.toISOString(),
  //       end_datetime: end.toISOString(),
  //       total_amount: Number(editFormData.total_amount),
  //       customer_name: editFormData.customer_name || undefined,
  //       contact_number: editFormData.customer_phone || undefined,
  //       customer_email: editFormData.customer_email || undefined,
  //       customer_location: editFormData.customer_location || undefined,
  //       lead_source: editFormData.lead_source,
  //       source_name: editFormData.source_name || undefined,
  //       rental_type: editFormData.rental_type,
  //       deposit_amount: Number(editFormData.deposit_amount) || 0,
  //       reference_partner_share:
  //         Number(editFormData.reference_partner_share) || undefined,
  //       provider_partner_share:
  //         Number(editFormData.provider_partner_share) || undefined,
  //       fuel_quantity: Number(editFormData.fuel_quantity) || undefined,
  //       account_manager: editFormData.account_manager || undefined,
  //       remarks: editFormData.remarks || undefined,
  //       notes: editFormData.notes || undefined,
  //       payment_method: editFormData.payment_method,
  //     });
  //     setEditingBooking(null);
  //     toast.success("Booking updated successfully");
  //   } catch (err) {
  //     toast.error("Failed to update booking");
  //   }
  // };

  // const handleSaveEdit = async () => {
  //   if (!editingBooking) return;

  //   const start = new Date(editFormData.start_datetime);
  //   const end = new Date(editFormData.end_datetime);

  //   if (end.getTime() <= start.getTime()) {
  //     toast.error("End time must be after start time");
  //     return;
  //   }

  //   if (!editFormData.total_amount || Number(editFormData.total_amount) <= 0) {
  //     toast.error("Please enter rental amount");
  //     return;
  //   }

  //   try {
  //     await updateBooking.mutateAsync({
  //       id: editingBooking,
  //       data: {
  //         bike_id: editFormData.bike_id,

  //         start_datetime: start.toISOString(),
  //         end_datetime: end.toISOString(),
  //         total_amount: Number(editFormData.total_amount),

  //         customer_name: editFormData.customer_name || undefined,
  //         contact_number: editFormData.customer_phone || undefined,
  //         customer_email: editFormData.customer_email || undefined,
  //         customer_location: editFormData.customer_location || undefined,

  //         lead_source: editFormData.lead_source,
  //         source_name: editFormData.source_name || undefined,
  //         rental_type: editFormData.rental_type,

  //         deposit_amount: Number(editFormData.deposit_amount) || 0,

  //         reference_partner_share:
  //           Number(editFormData.reference_partner_share) || undefined,

  //         provider_partner_share:
  //           Number(editFormData.provider_partner_share) || undefined,

  //         fuel_quantity: Number(editFormData.fuel_quantity) || undefined,

  //         account_manager: editFormData.account_manager || undefined,

  //         remarks: editFormData.remarks || undefined,
  //         notes: editFormData.notes || undefined,

  //         payment_method: editFormData.payment_method,
  //       },
  //     });

  //     setEditingBooking(null);
  //     setBikeSearch("");
  //     toast.success("Booking updated successfully");
  //   } catch (err) {
  //     console.error(err);
  //     toast.error("Failed to update booking");
  //   }
  // };

  const handleSaveEdit = async () => {
    if (!editingBooking) return;

    const start = new Date(editFormData.start_datetime);
    const end = new Date(editFormData.end_datetime);

    if (end.getTime() <= start.getTime()) {
      toast.error("End time must be after start time");
      return;
    }

    if (
      editFormData.total_amount === "" ||
      editFormData.total_amount === null ||
      editFormData.total_amount === undefined ||
      Number(editFormData.total_amount) < 0 ||
      isNaN(Number(editFormData.total_amount))
    ) {
      toast.error("Please enter a valid rental amount (0 or more)");
      return;
    }

    const editingTarget = bookings?.find((b) => b._id === editingBooking);
    const isCompletedAdminEdit = editingTarget?.status === "completed" && isAdminOnly;

    if (editingTarget?.status === "completed" && !isAdminOnly) {
      toast.error("Access denied: Only admins can edit completed bookings");
      return;
    }

    if (isCompletedAdminEdit) {
      const numericFields = [
        { label: "KM In", val: editFormData.km_in },
        { label: "KM Out", val: editFormData.km_out },
        { label: "Fuel Out (L)", val: editFormData.fuel_out_liters },
        { label: "Fuel In (L)", val: editFormData.fuel_in_liters },
        { label: "Fuel Amount", val: editFormData.fuel_amount },
        { label: "Extra Hours", val: editFormData.extra_hours },
        { label: "Penalty", val: editFormData.penalty_amount },
        { label: "Challan", val: editFormData.challan_amount },
        { label: "Damage Cost", val: editFormData.damage_cost },
      ];
      for (const f of numericFields) {
        if (f.val !== "" && f.val !== undefined && f.val !== null) {
          const n = Number(f.val);
          if (isNaN(n) || n < 0) {
            toast.error(`${f.label} must be a valid non-negative number`);
            return;
          }
        }
      }
    }

    try {
      const selectedBike = bikes?.find((b) => b._id === editFormData.bike_id);
      const syncedVehicleName = selectedBike
        ? (selectedBike.bike_name || selectedBike.model || "Bike").replace(/^undefined\s*/i, "").trim()
        : undefined;

      // 1️⃣ UPDATE BOOKING
      await updateBooking.mutateAsync({
        id: editingBooking,
        data: {

          bike_id: editFormData.bike_id,
          ...(syncedVehicleName ? { vehicle_make_model: syncedVehicleName } : {}),


          start_datetime: start.toISOString(),
          end_datetime: end.toISOString(),
          total_amount: Number(editFormData.total_amount),

          customer_name: editFormData.customer_name || undefined,
          contact_number: editFormData.customer_phone || undefined,
          customer_email: editFormData.customer_email || undefined,
          customer_location: editFormData.customer_location || undefined,

          lead_source: editFormData.lead_source,
          source_name: editFormData.source_name || undefined,
          rental_type: editFormData.rental_type,

          deposit_amount: Number(editFormData.deposit_amount) || 0,
          pickup_drop_charges: Number(editFormData.pickup_drop_charges) || 0,

          ...(isCompletedAdminEdit
            ? {
                km_in:
                  editFormData.km_in !== "" && editFormData.km_in !== undefined && editFormData.km_in !== null
                    ? Number(editFormData.km_in)
                    : null,
                km_out:
                  editFormData.km_out !== "" && editFormData.km_out !== undefined && editFormData.km_out !== null
                    ? Number(editFormData.km_out)
                    : null,
                fuel_out_liters:
                  editFormData.fuel_out_liters !== "" && editFormData.fuel_out_liters !== undefined && editFormData.fuel_out_liters !== null
                    ? Number(editFormData.fuel_out_liters)
                    : null,
                fuel_in_liters:
                  editFormData.fuel_in_liters !== "" && editFormData.fuel_in_liters !== undefined && editFormData.fuel_in_liters !== null
                    ? Number(editFormData.fuel_in_liters)
                    : null,
                fuel_amount: Number(editFormData.fuel_amount) || 0,
                extra_hours: Number(editFormData.extra_hours) || 0,
                penalty_amount: Number(editFormData.penalty_amount) || 0,
                challan_amount: Number(editFormData.challan_amount) || 0,
                damage_cost: Number(editFormData.damage_cost) || 0,
              }
            : {}),

          reference_partner_share:
            Number(editFormData.reference_partner_share) || undefined,

          provider_partner_share:
            Number(editFormData.provider_partner_share) || undefined,

          fuel_quantity: Number(editFormData.fuel_quantity) || undefined,

          account_manager: editFormData.account_manager || undefined,

          remarks: editFormData.remarks || undefined,
          notes: editFormData.notes || undefined,

          payment_method: editFormData.payment_method,
        },
      });

      // 2️⃣ UPDATE CUSTOMER — fix: use customer_id, build FormData
      if (editFormData.customer_id) {
        const customerFormData = new FormData();
        customerFormData.append("name", editFormData.customer_name || "");
        customerFormData.append("phone", editFormData.customer_phone || "");
        customerFormData.append("email", editFormData.customer_email || "");
        customerFormData.append(
          "address",
          editFormData.customer_location || "",
        );

        await updateCustomerMutation.mutateAsync({
          id: editFormData.customer_id, // ✅ customer's _id, NOT booking id
          formData: customerFormData, // ✅ FormData, not plain object
        });
      }

      setEditingBooking(null);
      toast.success("Booking & customer updated successfully");
    } catch (err) {
      console.error(err);
      toast.error("Failed to update booking");
    }
  };

  const extendBooking = useMutation({
    mutationFn: async ({ id, data }) => {
      const res = await axios.patch(
        `${API_BASE_URL}/bookings/${id}/extend`,

        data,
      );

      return res.data;
    },

    onSuccess: () => {
      toast.success("Rental extended successfully");

      queryClient.invalidateQueries(["bookings"]);

      setExtendDialog(null);
    },

    // onError: (error) => {
    //   toast.error(error.response?.data?.message || "Failed to extend rental");
    // },
    onError: (error) => {

      console.log("Extend Error:", error.response?.data);

      toast.error(
        error.response?.data?.message ||
        JSON.stringify(error.response?.data) ||
        "Failed to extend rental"
      );

    },
  });

  // const handleExtendRental = async () => {
  //   if (!extendDialog) return;

  //   try {
  //     const newEnd = new Date(extendData.new_end_datetime);

  //     if (!extendData.extra_amount) {
  //       toast.error("Enter extra amount");

  //       return;
  //     }

  //     await extendBooking.mutateAsync({
  //       id: extendDialog._id,

  //       data: {
  //         new_end_datetime: newEnd.toISOString(),

  //         extra_amount: Number(extendData.extra_amount),
  //       },
  //     });
  //   } catch (error) {
  //     console.error(error);
  //   }
  // };

  // const handleExtendRental = async () => {
  //   if (!extendDialog) return;

  //   try {
  //     const oldEnd = new Date(extendDialog.end_datetime);

  //     const newEnd = new Date(extendData.new_end_datetime);

  //     if (!extendData.extra_amount) {
  //       toast.error("Enter extra amount");

  //       return;
  //     }

  //     // 🚨 CHECK AVAILABILITY FIRST

  //     const result = await checkAvailability(
  //       extendDialog.bike_id,

  //       oldEnd,

  //       newEnd,

  //       extendDialog._id,
  //     );

  //     // ❌ If conflict found

  //     if (!result.isAvailable) {
  //       if (result.bookedFrom) {
  //         const from = format(
  //           new Date(result.bookedFrom),
  //           "dd/MM/yyyy hh:mm a",
  //         );

  //         const to = format(new Date(result.bookedTo), "dd/MM/yyyy hh:mm a");

  //         toast.error(`Bike already booked: ${from} to ${to}`);
  //       } else {
  //         toast.error(result.message || "Bike not available");
  //       }

  //       return;
  //     }

  //     // ✅ IF AVAILABLE → EXTEND

  //     await extendBooking.mutateAsync({
  //       id: extendDialog._id,

  //       data: {
  //         new_end_datetime: newEnd.toISOString(),

  //         extra_amount: Number(extendData.extra_amount),
  //       },
  //     });
  //   } catch (error) {
  //     console.error(error);

  //     toast.error("Extension failed");
  //   }
  // };

  const handleExtendRental = async () => {
    if (extendBooking.isPending) return;
    if (!isExtendAvailable) {
      toast.error("Cannot extend — bike not available");

      return;
    }

    if (!extendDialog) return;

    try {
      const oldEnd = new Date(extendDialog.end_datetime);

      const newEnd = new Date(extendData.new_end_datetime);

      if (!extendData.extra_amount) {
        toast.error("Enter extra amount");
        return;
      }

      if (Number(extendData.extra_amount) < 0) {
        toast.error("Extra amount cannot be negative");
        return;
      }

      // ⭐ FIXED bikeId

      const bikeId = extendDialog.bike_id?._id || extendDialog.bike_id;

      console.log("Extend Check:", {
        bikeId,
        bookingId: extendDialog._id,
        oldEnd,
        newEnd,
      });

      // 🚨 CHECK AVAILABILITY

      // const result = await checkAvailability(
      //   bikeId,
      //   oldEnd,
      //   newEnd,
      //   extendDialog._id,
      // );


      const result = await checkAvailability(
        bikeId,
        oldEnd,
        newEnd,
        false, // not a cluster booking
        extendDialog._id // bookingId
      );

      // ❌ Conflict

      if (!result.isAvailable) {
        if (result.bookedFrom) {
          const from = format(
            new Date(result.bookedFrom),
            "dd/MM/yyyy hh:mm a",
          );

          const to = format(new Date(result.bookedTo), "dd/MM/yyyy hh:mm a");

          toast.error(`Already booked: ${from} to ${to}`);
        } else {
          toast.error(result.message || "Bike not available");
        }

        return;
      }

      // ✅ EXTEND

      await extendBooking.mutateAsync({
        id: extendDialog._id,
        data: {
          new_end_datetime: newEnd.toISOString(),
          extra_amount: Number(extendData.extra_amount),
          payment_status: extendData.payment_status || "pending",
          payment_method: extendData.payment_method || "cash",
          notes: extendData.notes || "",
        },
      });
    } catch (error) {
      console.error("Extend error:", error);
    }
  };

  // const handleOpenExtend = (booking) => {
  //   setExtendDialog(booking);

  //   setExtendData({
  //     new_end_datetime: toLocalISO(booking.end_datetime),

  //     extra_amount: "",
  //   });
  // };

  const handleOpenExtend = (booking) => {
    // If booking is already extended to a child, route to the active child
    if ((booking.has_extension || booking.status === "extended") && booking.extension_booking_id) {
      const childId = booking.extension_booking_id?._id || booking.extension_booking_id;
      const child = bookings?.find((b) => b._id === childId);
      if (child && child.status === "active") {
        toast.info("Targeting active extension booking");
        booking = child;
      }
    }

    setExtendDialog(booking);

    setExtendData({
      new_end_datetime: toLocalISO(booking.end_datetime),
      extra_amount: "",
      payment_status: "pending",
      payment_method: "cash",
      notes: "",
    });
  };

  const handleExtraDocsChange = (e) => {
    const files = Array.from(e.target.files);
    if (extraDocPreviews.length + files.length > 5) {
      toast.error("Maximum 5 extra documents allowed");
      return;
    }

    setExtraDocFiles((prev) => [...prev, ...files]);

    const newPreviews = files.map((file) => URL.createObjectURL(file));
    setExtraDocPreviews((prev) => [...prev, ...newPreviews]);
  };

  const removeExtraDoc = (index) => {
    const itemToRemove = extraDocPreviews[index];

    // Logic to sync binary files and previews
    if (
      typeof itemToRemove === "string" &&
      (itemToRemove.startsWith("data:") || itemToRemove.startsWith("blob:"))
    ) {
      const binaryIndex = extraDocPreviews
        .slice(0, index)
        .filter(
          (src) => src.startsWith("data:") || src.startsWith("blob:"),
        ).length;
      setExtraDocFiles((prev) => prev.filter((_, i) => i !== binaryIndex));
    }

    setExtraDocPreviews((prev) => prev.filter((_, i) => i !== index));
  };

  const availableBikes = bikes?.filter((b) => b.status !== "maintenance");

  const filteredBikes = useMemo(() => {
    if (!availableBikes) return [];
    if (!bikeSearch) return availableBikes;
    const q = bikeSearch.toLowerCase();
    return availableBikes.filter(
      (bike) =>
        bike.model?.toLowerCase().includes(q) ||
        bike.number_plate?.toLowerCase().includes(q) ||
        bike.bike_name?.toLowerCase().includes(q)
    );
  }, [availableBikes, bikeSearch]);

  // Render form fields (shared between create & edit)
  const renderFormFields = (data, setData, isEdit = false, isCompletedAdminEdit = false) => (
    <>
      <div className="space-y-4">
        <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
          Vehicle & Rental
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* <div className="space-y-2">
            <Label>Select Bike *</Label>
            <Select
              value={data.bike_id}
              onValueChange={(v) => {
                setData({ ...data, bike_id: v });
                setHasEditedFields(true);
              }}
            >
              <SelectTrigger className="h-11">
                <SelectValue placeholder={bikeSearch ? `Matching (${filteredBikes.length}) bikes` : "Choose a bike"} />
              </SelectTrigger>
              <SelectContent className="max-h-[300px]">
                <div
                  className="p-2 sticky top-0 bg-popover z-20 border-b border-border"
                  onPointerDown={(e) => e.stopPropagation()}
                  onTouchStart={(e) => e.stopPropagation()}
                  onKeyDown={(e) => e.stopPropagation()}
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="relative">
                    <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
                    <Input
                      type="text"
                      placeholder="Search bike by model or number..."
                      value={bikeSearch}
                      onChange={(e) => setBikeSearch(e.target.value)}
                      onPointerDown={(e) => e.stopPropagation()}
                      onTouchStart={(e) => e.stopPropagation()}
                      onKeyDown={(e) => e.stopPropagation()}
                      onClick={(e) => e.stopPropagation()}
                      className="pl-8 pr-8 h-9 text-sm bg-background border-border"
                    />
                    {bikeSearch && (
                      <button
                        type="button"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          setBikeSearch("");
                        }}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground p-1"
                      >
                        <XCircle className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
                <ScrollArea className="h-[200px]">
                  {filteredBikes.length > 0 ? (
                    filteredBikes.map((bike) => (
                      <SelectItem key={bike._id} value={bike._id}>
                        <div className="flex flex-col">
                          <span className="font-medium">{bike.model}</span>
                          <span className="text-xs text-muted-foreground">
                            {bike.number_plate} {bike.bike_name ? `(${bike.bike_name})` : ""}
                          </span>
                        </div>
                      </SelectItem>
                    ))
                  ) : (
                    <div className="py-6 text-center text-sm text-muted-foreground">
                      No bikes found matching "{bikeSearch}"
                    </div>
                  )}
                </ScrollArea>
              </SelectContent>
            </Select>
          </div> */}
          <div className="space-y-2">
            <Label>Select Bike *</Label>

            {/* Search outside Select */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />

              <Input
                type="text"
                placeholder="Search bike by model or number..."
                value={bikeSearch}
                onChange={(e) => setBikeSearch(e.target.value)}
                className="pl-9 h-11"
                autoComplete="off"
              />
            </div>

            <Select
              value={data.bike_id}
              onValueChange={(value) => {
                setData({
                  ...data,
                  bike_id: value,
                });

                setHasEditedFields(true);
              }}
            >
              <SelectTrigger className="h-11">
                <SelectValue placeholder="Choose a bike" />
              </SelectTrigger>

              <SelectContent className="max-h-[300px]">
                {filteredBikes.length > 0 ? (
                  filteredBikes.map((bike) => (
                    <SelectItem
                      key={bike._id}
                      value={bike._id}
                    >
                      <div className="flex flex-col">
                        <span className="font-medium">
                          {bike.model}
                        </span>

                        <span className="text-xs text-muted-foreground">
                          {bike.number_plate}
                          {bike.bike_name
                            ? ` (${bike.bike_name})`
                            : ""}
                        </span>
                      </div>
                    </SelectItem>
                  ))
                ) : (
                  <div className="py-6 text-center text-sm text-muted-foreground">
                    No bikes found
                  </div>
                )}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Rental Type *</Label>
            <Select
              value={data.rental_type}
              onValueChange={(v) => setData({ ...data, rental_type: v })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="hourly">Hourly</SelectItem>
                <SelectItem value="daily">Daily</SelectItem>
                <SelectItem value="weekly">Weekly</SelectItem>
                <SelectItem value="monthly">Monthly</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      <div className="space-y-2">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>Start Date/Time *</Label>
            <Input
              type="datetime-local"
              className="[color-scheme:dark]"
              value={data.start_datetime}
              onChange={(e) => {
                setData({
                  ...data,
                  start_datetime: e.target.value,
                });
                setHasEditedFields(true);
              }}
            />
          </div>
          <div className="space-y-2">
            <Label>End Date/Time *</Label>
            <Input
              type="datetime-local"
              className="[color-scheme:dark]"
              value={data.end_datetime}
              onChange={(e) => {
                setData({
                  ...data,
                  end_datetime: e.target.value,
                });
                setHasEditedFields(true);
              }}
            />
          </div>
        </div>

        {availabilityMessage && (
          <div
            className={`p-4 rounded-xl flex items-center gap-3 text-sm mt-2 border ${isAvailable
              ? "bg-green-500/10 text-green-500 border-green-500/20"
              : "bg-red-500/10 text-red-500 border-red-500/20"
              }`}
          >
            {isAvailable ? (
              <CheckCircle2 className="w-5 h-5" />
            ) : (
              <AlertCircle className="w-5 h-5" />
            )}
            <span className="font-medium">{availabilityMessage}</span>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Rental Amount (₹) *</Label>
          <Input
            type="number"
            min="0"
            placeholder="Enter rental amount"
            value={data.total_amount}
            onChange={(e) => setData({ ...data, total_amount: e.target.value })}
          />
        </div>
        <div className="space-y-2">
          <Label>Deposit Amount (₹)</Label>
          <Input
            type="number"
            min="0"
            placeholder="0"
            value={data.deposit_amount}
            onChange={(e) =>
              setData({ ...data, deposit_amount: e.target.value })
            }
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Paid Amount (₹)</Label>
          <div className="flex gap-2">
            <Input
              type="number"
              min="0"
              placeholder={data.total_amount ? `Default: ₹${data.total_amount}` : "0"}
              value={data.paid_amount ?? ""}
              onChange={(e) => setData({ ...data, paid_amount: e.target.value })}
            />
            {!isEdit && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  const amt = Number(data.paid_amount);
                  if (!amt || amt <= 0) {
                    toast.error("Enter a valid paid amount to add");
                    return;
                  }
                  const currentSplits = Array.isArray(data.payment_splits) ? data.payment_splits : [];
                  setData({
                    ...data,
                    payment_splits: [
                      ...currentSplits,
                      {
                        id: `${Date.now()}-${Math.random()}`,
                        payment_method: data.payment_method || "cash",
                        amount: amt,
                      },
                    ],
                    paid_amount: "",
                  });
                }}
                className="shrink-0 h-10 px-3 border-primary/40 text-primary hover:bg-primary/10 font-semibold"
              >
                <Plus className="w-3.5 h-3.5 mr-1" /> Add
              </Button>
            )}
          </div>
          {data.total_amount && (() => {
            const splitsTotal = (Array.isArray(data.payment_splits) ? data.payment_splits : []).reduce(
              (sum, s) => sum + (Number(s.amount) || 0),
              0
            );
            const currentInput = data.paid_amount !== undefined && data.paid_amount !== ""
              ? Number(data.paid_amount) || 0
              : (splitsTotal > 0 ? 0 : Number(data.total_amount) || 0);
            const totalPaidPreview = splitsTotal + currentInput;
            const remainingDue = Math.max(0, Number(data.total_amount || 0) - totalPaidPreview);
            return (
              <div className="text-[11px] text-muted-foreground flex items-center justify-between">
                <span>
                  Remaining Due:{" "}
                  <span className={remainingDue > 0 ? "font-bold text-amber-500" : "font-bold text-emerald-500"}>
                    ₹{remainingDue.toLocaleString()}
                  </span>
                </span>
                <button
                  type="button"
                  className="text-[11px] text-primary hover:underline font-semibold cursor-pointer"
                  onClick={() => setData({ ...data, paid_amount: String(Math.max(0, Number(data.total_amount || 0) - splitsTotal)) })}
                >
                  Mark Full
                </button>
              </div>
            );
          })()}
        </div>
        <div className="space-y-2">
          <Label>Payment Mode</Label>
          <Select
            value={data.payment_method || "cash"}
            onValueChange={(v) => setData({ ...data, payment_method: v })}
          >
            <SelectTrigger>
              <SelectValue placeholder="Select Payment Mode" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="cash">Cash</SelectItem>
              <SelectItem value="upi">UPI / Online</SelectItem>
              <SelectItem value="online">Online / Web</SelectItem>
              <SelectItem value="card">Card</SelectItem>
              <SelectItem value="bank_transfer">Bank Transfer</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {!isEdit && Array.isArray(data.payment_splits) && data.payment_splits.length > 0 && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5" /> Payment Checklist ({data.payment_splits.length})
            </span>
            <span className="font-bold text-foreground">
              Total Added: ₹
              {data.payment_splits
                .reduce((sum, s) => sum + (Number(s.amount) || 0), 0)
                .toLocaleString()}
            </span>
          </div>
          <div className="space-y-1.5">
            {data.payment_splits.map((split, idx) => {
              const methodLabels = {
                cash: "Cash",
                upi: "UPI / Online",
                online: "Online / Web",
                card: "Card",
                bank_transfer: "Bank Transfer",
              };
              return (
                <div
                  key={split.id || idx}
                  className="flex items-center justify-between bg-background/80 border border-border/70 rounded-lg px-3 py-1.5 text-xs"
                >
                  <div className="flex items-center gap-2">
                    <CheckCircle className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                    <span className="font-semibold text-foreground">
                      {methodLabels[split.payment_method] || split.payment_method}
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span className="font-bold text-emerald-600 dark:text-emerald-400">
                      ₹{Number(split.amount).toLocaleString()}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setData({
                          ...data,
                          payment_splits: data.payment_splits.filter((_, i) => i !== idx),
                        })
                      }
                      className="text-muted-foreground hover:text-red-500 transition cursor-pointer"
                      title="Remove payment entry"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Pick up & Drop Charges (₹)</Label>
          <Input
            type="number"
            min="0"
            placeholder="0"
            value={data.pickup_drop_charges}
            onChange={(e) =>
              setData({ ...data, pickup_drop_charges: e.target.value })
            }
          />
        </div>
      </div>

      <div className="space-y-4">
        <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
          Lead Source
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>Lead Source *</Label>
            <Select
              value={data.lead_source}
              onValueChange={(v) => setData({ ...data, lead_source: v })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="hotel">Hotel</SelectItem>
                <SelectItem value="social_media">Social Media</SelectItem>
                <SelectItem value="personal_reference">
                  Personal Reference
                </SelectItem>
                <SelectItem value="other">Other</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Source Name</Label>
            <Input
              placeholder="e.g. Hotel Taj, Instagram"
              value={data.source_name}
              onChange={(e) =>
                setData({ ...data, source_name: e.target.value })
              }
            />
          </div>
        </div>
        <div className="space-y-2">
          <Label>Partner / Referral Name</Label>
          <Input
            placeholder="Enter partner or referral name"
            value={data.partner_name}
            onChange={(e) => setData({ ...data, partner_name: e.target.value })}
          />
        </div>
      </div>

      {!isEdit && (
        <div className="space-y-4">
          <div className="flex items-center gap-4">
            <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
              Customer Details
            </h3>
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                className="w-4 h-4 rounded border-border"
                checked={data.is_new_customer}
                onChange={(e) =>
                  setData({
                    ...data,
                    is_new_customer: e.target.checked,
                    customer_id: "",
                  })
                }
              />
              New Customer
            </label>
          </div>

          {data.is_new_customer ? (
            <div className="space-y-4 p-4 bg-muted/50 rounded-xl border border-border/50">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  placeholder="Customer Name *"
                  value={data.customer_name}
                  onChange={(e) =>
                    setData({ ...data, customer_name: e.target.value })
                  }
                />
                <Input
                  placeholder="Phone Number *"
                  value={data.customer_phone}
                  onChange={(e) =>
                    setData({ ...data, customer_phone: e.target.value })
                  }
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  type="email"
                  placeholder="Email (optional)"
                  value={data.customer_email}
                  onChange={(e) =>
                    setData({ ...data, customer_email: e.target.value })
                  }
                />
                <Input
                  placeholder="Location"
                  value={data.customer_location}
                  onChange={(e) =>
                    setData({ ...data, customer_location: e.target.value })
                  }
                />
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <Input
                placeholder="Search customer by name or phone..."
                value={customerSearch}
                onChange={(e) => setCustomerSearch(e.target.value)}
                className="mb-2"
              />
              <Select
                value={data.customer_id}
                onValueChange={(v) => setData({ ...data, customer_id: v })}
              >
                <SelectTrigger className="h-11">
                  <SelectValue placeholder="Select existing customer" />
                </SelectTrigger>
                <SelectContent>
                  <ScrollArea className="h-[200px]">
                    {filteredCustomers.map((customer) => (
                      <SelectItem key={customer._id} value={customer._id}>
                        {customer.name} - {customer.phone}
                      </SelectItem>
                    ))}
                    {filteredCustomers.length === 0 && (
                      <div className="px-3 py-2 text-sm text-muted-foreground">
                        No customers found
                      </div>
                    )}
                  </ScrollArea>
                </SelectContent>
              </Select>
            </div>
          )}
        </div>
      )}

      {isEdit && (
        <div className="space-y-4">
          <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
            Customer Info
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              placeholder="Customer Name"
              value={data.customer_name}
              onChange={(e) =>
                setData({ ...data, customer_name: e.target.value })
              }
            />
            <Input
              placeholder="Phone Number"
              value={data.customer_phone}
              onChange={(e) =>
                setData({ ...data, customer_phone: e.target.value })
              }
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              type="email"
              placeholder="Email"
              value={data.customer_email}
              onChange={(e) =>
                setData({ ...data, customer_email: e.target.value })
              }
            />
            <Input
              placeholder="Location"
              value={data.customer_location}
              onChange={(e) =>
                setData({ ...data, customer_location: e.target.value })
              }
            />
          </div>
        </div>
      )}

      {!isEdit && data.is_new_customer && (
        <div className="space-y-4">
          <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
            Documents
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Aadhaar Card Photo</Label>
              <div
                onClick={() => aadhaarInputRef.current?.click()}
                className="border-2 border-dashed border-border rounded-xl p-4 text-center cursor-pointer hover:border-primary/50 transition-colors min-h-[100px] flex items-center justify-center"
              >
                {aadhaarPreview ? (
                  <div>
                    <img
                      src={aadhaarPreview}
                      alt="Aadhaar"
                      className="max-h-20 mx-auto rounded-lg"
                    />
                    <p className="text-xs text-muted-foreground mt-1">
                      Click to change
                    </p>
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-2">
                    <Upload className="w-6 h-6 text-muted-foreground" />
                    <p className="text-xs text-muted-foreground">
                      Upload Aadhaar
                    </p>
                  </div>
                )}
                <input
                  ref={aadhaarInputRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleAadhaarChange(e, setData, data)}
                  className="hidden"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>License Photo</Label>
              <div
                onClick={() => licenseInputRef.current?.click()}
                className="border-2 border-dashed border-border rounded-xl p-4 text-center cursor-pointer hover:border-primary/50 transition-colors min-h-[100px] flex items-center justify-center"
              >
                {licensePreview ? (
                  <div>
                    <img
                      src={licensePreview}
                      alt="License"
                      className="max-h-20 mx-auto rounded-lg"
                    />
                    <p className="text-xs text-muted-foreground mt-1">
                      Click to change
                    </p>
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-2">
                    <Upload className="w-6 h-6 text-muted-foreground" />
                    <p className="text-xs text-muted-foreground">
                      Upload License
                    </p>
                  </div>
                )}
                <input
                  ref={licenseInputRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleLicenseChange(e, setData, data)}
                  className="hidden"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Additional Documents (Max 5)</Label>
              <Input
                type="file"
                multiple
                accept="image/*"
                onChange={handleExtraDocsChange}
                className="cursor-pointer"
              />

              <div className="grid grid-cols-3 gap-2 mt-2">
                {extraDocPreviews.map((src, index) => (
                  <div
                    key={index}
                    className="relative group aspect-square rounded-md overflow-hidden border"
                  >
                    <img
                      src={src}
                      alt="doc"
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => removeExtraDoc(index)}
                      className="absolute top-1 right-1 bg-destructive text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <XCircle className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
      <div className="space-y-4">
        <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
          Fuel & Operations
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>Fuel Quantity (L)</Label>
            <Input
              type="number"
              min="0"
              step="0.5"
              placeholder="0"
              value={data.fuel_quantity}
              onChange={(e) =>
                setData({ ...data, fuel_quantity: e.target.value })
              }
            />
          </div>
        </div>
      </div>

      {isCompletedAdminEdit && (
        <div className="space-y-4 p-4 rounded-xl border border-amber-500/30 bg-amber-500/5">
          <h3 className="text-sm font-semibold text-amber-600 dark:text-amber-400 uppercase tracking-wider">
            Odometer, Fuel &amp; Post-Ride Charges (Admin Only)
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>KM In (Odometer Start)</Label>
              <Input
                type="number"
                min="0"
                step="1"
                placeholder="e.g., 14200"
                value={data.km_in ?? ""}
                onChange={(e) => setData({ ...data, km_in: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>KM Out (Odometer End)</Label>
              <Input
                type="number"
                min="0"
                step="1"
                placeholder="e.g., 14385"
                value={data.km_out ?? ""}
                onChange={(e) => setData({ ...data, km_out: e.target.value })}
              />
            </div>
          </div>
          {data.km_in !== "" &&
            data.km_in !== undefined &&
            data.km_out !== "" &&
            data.km_out !== undefined && (
              <div className="text-xs text-muted-foreground bg-muted/40 border border-border rounded-lg px-3 py-2 flex items-center justify-between">
                <span>
                  Odometer: <strong className="text-foreground">{data.km_in} km → {data.km_out} km</strong>
                </span>
                <span
                  className={
                    Number(data.km_out) < Number(data.km_in)
                      ? "text-red-500 font-semibold"
                      : "text-emerald-600 dark:text-emerald-400 font-semibold"
                  }
                >
                  {Number(data.km_out) < Number(data.km_in)
                    ? "KM Out < KM In"
                    : `Driven: ${Number(data.km_out) - Number(data.km_in)} km`}
                </span>
              </div>
            )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Fuel Out (L)</Label>
              <Input
                type="number"
                min="0"
                step="0.5"
                placeholder="0"
                value={data.fuel_out_liters ?? ""}
                onChange={(e) => setData({ ...data, fuel_out_liters: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>Fuel In (L)</Label>
              <Input
                type="number"
                min="0"
                step="0.5"
                placeholder="0"
                value={data.fuel_in_liters ?? ""}
                onChange={(e) => setData({ ...data, fuel_in_liters: e.target.value })}
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Fuel Amount (₹)</Label>
              <Input
                type="number"
                min="0"
                placeholder="0"
                value={data.fuel_amount ?? ""}
                onChange={(e) => setData({ ...data, fuel_amount: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>Extra Hours (₹)</Label>
              <Input
                type="number"
                min="0"
                placeholder="0"
                value={data.extra_hours ?? ""}
                onChange={(e) => setData({ ...data, extra_hours: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>Penalty (₹)</Label>
              <Input
                type="number"
                min="0"
                placeholder="0"
                value={data.penalty_amount ?? ""}
                onChange={(e) => setData({ ...data, penalty_amount: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>Challan (₹)</Label>
              <Input
                type="number"
                min="0"
                placeholder="0"
                value={data.challan_amount ?? ""}
                onChange={(e) => setData({ ...data, challan_amount: e.target.value })}
              />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label>Damage Cost (₹)</Label>
              <Input
                type="number"
                min="0"
                placeholder="0"
                value={data.damage_cost ?? ""}
                onChange={(e) => setData({ ...data, damage_cost: e.target.value })}
              />
            </div>
          </div>
        </div>
      )}

      <div className="space-y-4">
        <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
          Partner Shares
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>Reference Partner Share (₹)</Label>
            <Input
              type="number"
              min="0"
              placeholder="0"
              value={data.reference_partner_share}
              onChange={(e) =>
                setData({ ...data, reference_partner_share: e.target.value })
              }
            />
          </div>
          <div className="space-y-2">
            <Label>Provider Partner Share (₹)</Label>
            <Input
              type="number"
              min="0"
              placeholder="0"
              value={data.provider_partner_share}
              onChange={(e) =>
                setData({ ...data, provider_partner_share: e.target.value })
              }
            />
          </div>
        </div>
      </div>

      <div className="space-y-4">
        <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
          Additional Info
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>Account Manager</Label>
            <Input
              placeholder="Manager name"
              value={data.account_manager}
              onChange={(e) =>
                setData({ ...data, account_manager: e.target.value })
              }
            />
          </div>
          <div className="space-y-2">
            <Label>Notes</Label>
            <Input
              placeholder="Quick note..."
              value={data.notes}
              onChange={(e) => setData({ ...data, notes: e.target.value })}
            />
          </div>
        </div>
        <div className="space-y-2">
          <Label>Remarks</Label>
          <Textarea
            placeholder="Detailed remarks..."
            value={data.remarks}
            onChange={(e) => setData({ ...data, remarks: e.target.value })}
            rows={2}
          />
        </div>
      </div>
    </>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Bookings</h1>
          <p className="text-muted-foreground">Manage rental bookings</p>
        </div>
        <Dialog
          open={isOpen}
          onOpenChange={(open) => {
            setIsOpen(open);
            if (!open) resetForm();
          }}
        >
          {/* <DialogTrigger asChild>
            <Button className="gradient-sunset text-primary-foreground">
              <Plus className="w-4 h-4 mr-2" /> New Booking
            </Button>
          </DialogTrigger> */}

          <div className="flex gap-2">
            <Button variant="outline" onClick={handleExport}>
              <Download className="w-4 h-4 mr-2" />
              Export
            </Button>

            <DialogTrigger asChild>
              <Button className="gradient-sunset text-primary-foreground">
                <Plus className="w-4 h-4 mr-2" /> New Booking
              </Button>
            </DialogTrigger>
          </div>

          <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col overflow-hidden p-0">
            <DialogHeader className="flex-shrink-0 px-6 pt-6 pb-4 border-b border-border">
              <DialogTitle className="text-xl">
                Create Manual Booking
              </DialogTitle>
            </DialogHeader>
            <ScrollArea className="flex-1 overflow-auto">
              <form onSubmit={handleCreateBooking} className="space-y-6 p-6">
                {renderFormFields(formData, setFormData, false)}
                <div className="flex justify-end gap-3 pt-4 border-t border-border">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setIsOpen(false);
                      resetForm();
                    }}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    className="gradient-sunset"
                    disabled={uploading || isAvailable === false}
                  >
                    {uploading ? "Creating..." : "Create Booking"}
                  </Button>
                </div>
              </form>
            </ScrollArea>
          </DialogContent>
        </Dialog>
      </div>

      <Dialog
        open={!!editingBooking}
        onOpenChange={(open) => !open && setEditingBooking(null)}
      >
        <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col overflow-hidden p-0">
          <DialogHeader className="flex-shrink-0 px-6 pt-6 pb-4 border-b border-border">
            <DialogTitle className="text-xl">Edit Booking</DialogTitle>
          </DialogHeader>
          <ScrollArea className="flex-1 overflow-auto">
            <div className="space-y-6 p-6">
              {renderFormFields(
                editFormData,
                setEditFormData,
                true,
                bookings?.find((b) => b._id === editingBooking)?.status === "completed" && isAdminOnly
              )}
              <div className="flex justify-end gap-3 pt-4 border-t border-border">
                <Button
                  variant="outline"
                  // onClick={() => setEditingBooking(null)}
                  onClick={() => {
                    setEditingBooking(null);
                    setBikeSearch("");
                  }}
                >
                  Cancel
                </Button>
                {/* <Button onClick={handleSaveEdit} className="gradient-sunset">
                  Save Changes
                </Button> */}

                <Button
                  onClick={handleSaveEdit}
                  disabled={isAvailable === false}
                >
                  Save Changes
                </Button>
              </div>
            </div>
          </ScrollArea>
        </DialogContent>
      </Dialog>

      <Dialog
        open={!!startRideDialog}
        onOpenChange={(open) => !open && setStartRideDialog(null)}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Fuel className="w-5 h-5 text-primary" /> Start Ride - Fuel & Odometer
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <p className="text-sm text-muted-foreground">
              Enter fuel level (liters) and starting odometer reading (KM In) before handing over the bike.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Fuel Out (Liters)</Label>
                <Input
                  type="number"
                  min="0"
                  step="0.5"
                  value={startRideData.fuel_out_liters}
                  onChange={(e) =>
                    setStartRideData({ ...startRideData, fuel_out_liters: e.target.value })
                  }
                  placeholder="e.g., 3.5"
                />
              </div>
              <div className="space-y-2">
                <Label>KM In (Odometer Start)</Label>
                <Input
                  type="number"
                  min="0"
                  step="1"
                  value={startRideData.km_in}
                  onChange={(e) =>
                    setStartRideData({ ...startRideData, km_in: e.target.value })
                  }
                  placeholder="e.g., 14250"
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setStartRideDialog(null);
              }}
            >
              Skip
            </Button>
            <Button
              onClick={handleStartRideConfirm}
              className="gradient-sunset"
            >
              Start Rental
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={!!completionDialog}
        onOpenChange={(open) => !open && setCompletionDialog(null)}
      >
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CheckCircle className="w-5 h-5 text-green-600" /> Complete Ride
            </DialogTitle>
          </DialogHeader>
          <ScrollArea className="max-h-[60vh]">
            <div className="space-y-5 py-4 pr-2">
              {completionDialog &&
                (() => {
                  const b = bookings?.find((x) => x._id === completionDialog);
                  if (!b) return null;
                  const parentId = b.deposit_held_in?._id || b.deposit_held_in || b.parent_booking_id?._id || b.parent_booking_id;
                  const effectiveDeposit = (b.deposit_amount ?? 0) > 0
                    ? b.deposit_amount
                    : (b.deposit_held_in?.deposit_amount ?? b.parent_booking_id?.deposit_amount ?? 0);
                  const isCarriedOver = effectiveDeposit > 0 && (b.deposit_amount ?? 0) === 0;

                  return effectiveDeposit > 0 ? (
                    <div className="p-3 rounded-lg bg-muted/50 border border-border text-sm">
                      <span className="text-muted-foreground">
                        {isCarriedOver ? "Security Deposit to Refund:" : "Deposit Collected:"}
                      </span>{" "}
                      <span className="font-bold">
                        ₹{effectiveDeposit.toLocaleString()}
                      </span>
                      {isCarriedOver && parentId && (
                        <p className="text-xs text-indigo-400 mt-0.5">
                          (Carried over from Parent Booking #{String(parentId).slice(-6)})
                        </p>
                      )}
                      <p className="text-xs text-muted-foreground mt-1">
                        Deductions (fuel + extra hours + challan + damage) will be subtracted from this deposit.
                      </p>
                    </div>
                  ) : null;
                })()}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="flex items-center gap-2">
                    <Fuel className="w-4 h-4" /> End Fuel (Liters)
                  </Label>
                  <Input
                    type="number"
                    min="0"
                    step="0.5"
                    value={completionData.fuel_in_liters}
                    onChange={(e) =>
                      setCompletionData({
                        ...completionData,
                        fuel_in_liters: e.target.value,
                      })
                    }
                    placeholder="e.g., 2.0"
                  />
                </div>

                <div className="space-y-2">
                  <Label className="flex items-center gap-2">
                    <Bike className="w-4 h-4 text-primary" /> KM Out (Odometer End)
                  </Label>
                  <Input
                    type="number"
                    min="0"
                    step="1"
                    value={completionData.km_out}
                    onChange={(e) =>
                      setCompletionData({
                        ...completionData,
                        km_out: e.target.value,
                      })
                    }
                    placeholder="e.g., 14385"
                  />
                </div>
              </div>

              {(() => {
                const b = bookings?.find((x) => x._id === completionDialog);
                if (!b || b.km_in === undefined || b.km_in === null) return null;
                const kmOutVal = completionData.km_out !== "" ? Number(completionData.km_out) : null;
                const driven = kmOutVal !== null && !isNaN(kmOutVal) ? kmOutVal - b.km_in : null;
                return (
                  <div className="text-xs text-muted-foreground bg-muted/40 border border-border rounded-lg px-3 py-2 flex items-center justify-between">
                    <span>KM In (Start): <strong className="text-foreground">{b.km_in} km</strong></span>
                    {driven !== null && (
                      <span className={driven < 0 ? "text-red-500 font-semibold" : "text-emerald-600 dark:text-emerald-400 font-semibold"}>
                        {driven < 0 ? "KM Out < KM In" : `Driven: ${driven} km`}
                      </span>
                    )}
                  </div>
                );
              })()}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="flex items-center gap-2">
                    <Fuel className="w-4 h-4 text-amber-600" /> Fuel Amount (₹)
                  </Label>
                  <Input
                    type="number"
                    min="0"
                    value={completionData.fuel_amount}
                    onChange={(e) =>
                      setCompletionData({
                        ...completionData,
                        fuel_amount: e.target.value,
                      })
                    }
                    placeholder="0"
                  />
                </div>

                <div className="space-y-2">
                  <Label className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-blue-600" /> Extra Hours (₹)
                  </Label>
                  <Input
                    type="number"
                    min="0"
                    value={completionData.extra_hours}
                    onChange={(e) =>
                      setCompletionData({
                        ...completionData,
                        extra_hours: e.target.value,
                      })
                    }
                    placeholder="0"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label className="flex items-center gap-2">
                  <Shield className="w-4 h-4 text-red-600" /> Challan / Traffic
                  Violation (₹)
                </Label>
                <Input
                  type="number"
                  min="0"
                  value={completionData.challan_amount}
                  onChange={(e) =>
                    setCompletionData({
                      ...completionData,
                      challan_amount: e.target.value,
                    })
                  }
                  placeholder="0"
                />
              </div>

              <div className="space-y-2">
                <Label className="flex items-center gap-2">
                  <Wrench className="w-4 h-4 text-orange-600" /> Damage Cost (₹)
                </Label>
                <Input
                  type="number"
                  min="0"
                  value={completionData.damage_cost}
                  onChange={(e) =>
                    setCompletionData({
                      ...completionData,
                      damage_cost: e.target.value,
                    })
                  }
                  placeholder="0"
                />
              </div>

              {(() => {
                const fuelAmount = Number(completionData.fuel_amount) || 0;
                const extraHours = Number(completionData.extra_hours) || 0;
                const challan = Number(completionData.challan_amount) || 0;
                const damage = Number(completionData.damage_cost) || 0;
                const total = fuelAmount + extraHours + challan + damage;
                const b = bookings?.find((x) => x._id === completionDialog);
                const deposit = (b?.deposit_amount ?? 0) > 0
                  ? b.deposit_amount
                  : (b?.deposit_held_in?.deposit_amount ?? b?.parent_booking_id?.deposit_amount ?? 0);
                const refund = Math.max(0, deposit - total);
                if (total > 0) {
                  return (
                    <div className="p-3 rounded-lg bg-red-500/10 border border-red-200 dark:border-red-500/30 text-sm space-y-1">
                      <p className="font-semibold text-red-700 dark:text-red-400">
                        Total Deductions: ₹{total.toLocaleString()}
                      </p>
                      <p className="text-muted-foreground">
                        Deposit: ₹{deposit.toLocaleString()} → Refundable: ₹
                        {refund.toLocaleString()}
                      </p>
                    </div>
                  );
                }
                return null;
              })()}

              <div className="space-y-2">
                <Label>Payment Method</Label>
                <Select
                  value={completionData.payment_method}
                  onValueChange={(v) =>
                    setCompletionData({ ...completionData, payment_method: v })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="cash">Cash</SelectItem>
                    <SelectItem value="online">Online</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Payment Screenshot</Label>

                <div
                  onClick={() =>
                    document.getElementById("payment-upload").click()
                  }
                  className="border-2 border-dashed border-border rounded-xl p-4 text-center cursor-pointer hover:border-primary/50"
                >
                  {paymentPreview ? (
                    <img
                      src={paymentPreview}
                      className="max-h-24 mx-auto rounded"
                    />
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      Upload Payment Screenshot
                    </p>
                  )}

                  <input
                    id="payment-upload"
                    type="file"
                    accept="image/*"
                    onChange={handlePaymentImageChange}
                    className="hidden"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label>Final Remarks</Label>
                <Textarea
                  placeholder="Any final notes about the ride..."
                  value={completionData.remarks}
                  onChange={(e) =>
                    setCompletionData({
                      ...completionData,
                      remarks: e.target.value,
                    })
                  }
                  rows={2}
                />
              </div>
            </div>
          </ScrollArea>
          <DialogFooter className="flex-col sm:flex-row gap-2">
            <Button variant="outline" onClick={() => setCompletionDialog(null)}>
              Cancel
            </Button>
            <Button
              onClick={handleCompletionConfirm}
              className="gradient-sunset"
            >
              Complete Ride
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>


      {/* 💳 COLLECT PAYMENT DIALOG */}
      <Dialog
        open={!!collectPaymentBooking}
        onOpenChange={(open) => {
          if (!open) {
            setCollectPaymentBooking(null);
            setPaymentAmountInput("");
            setPaymentMethodInput("cash");
            setPaymentNotesInput("");
          }
        }}
      >
        <DialogContent className="max-w-md w-full bg-card border-border shadow-xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-lg font-bold text-foreground">
              <CreditCard className="w-5 h-5 text-primary" />
              Collect Payment
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Record an installment for booking #{collectPaymentBooking?._id?.slice(-6).toUpperCase()} (
              {collectPaymentBooking?.customer_name || collectPaymentBooking?.customers?.name || "Customer"})
            </DialogDescription>
          </DialogHeader>

          {collectPaymentBooking && (() => {
            const { totalDue, paidAmount, pendingAmount } = getBookingFinancials(collectPaymentBooking);
            return (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const amt = Number(paymentAmountInput);
                  if (!amt || amt <= 0) {
                    toast.error("Please enter a valid payment amount greater than 0");
                    return;
                  }
                  if (amt > pendingAmount) {
                    toast.error(`Amount cannot exceed remaining pending balance of ₹${pendingAmount}`);
                    return;
                  }
                  try {
                    setIsSubmittingPayment(true);
                    await recordPaymentMutation.mutateAsync({
                      bookingId: collectPaymentBooking._id,
                      paymentData: {
                        amount: amt,
                        payment_method: paymentMethodInput,
                        notes: paymentNotesInput,
                      },
                    });
                    setCollectPaymentBooking(null);
                    setPaymentAmountInput("");
                    setPaymentNotesInput("");
                  } catch (err) {
                    // handled by hook
                  } finally {
                    setIsSubmittingPayment(false);
                  }
                }}
                className="space-y-4 pt-2"
              >
                {/* Financial Summary Strip */}
                <div className="grid grid-cols-3 gap-2.5 p-3 rounded-xl bg-muted/40 border border-border/80">
                  <div className="text-center">
                    <p className="text-[10px] uppercase font-semibold text-muted-foreground">Total</p>
                    <p className="text-sm font-bold text-foreground mt-0.5">₹{totalDue.toLocaleString()}</p>
                  </div>
                  <div className="text-center border-x border-border/60">
                    <p className="text-[10px] uppercase font-semibold text-emerald-500">Paid</p>
                    <p className="text-sm font-bold text-emerald-500 mt-0.5">₹{paidAmount.toLocaleString()}</p>
                  </div>
                  <div className="text-center">
                    <p className="text-[10px] uppercase font-semibold text-amber-500">Due</p>
                    <p className="text-sm font-bold text-amber-500 mt-0.5">₹{pendingAmount.toLocaleString()}</p>
                  </div>
                </div>

                {/* Amount Input & Shortcut Button */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs font-semibold">Payment Amount (₹) *</Label>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setPaymentAmountInput(String(pendingAmount))}
                      className="h-6 px-2 text-[11px] font-semibold text-primary hover:bg-primary/10 cursor-pointer"
                    >
                      Pay Full Remaining (₹{pendingAmount.toLocaleString()})
                    </Button>
                  </div>
                  <Input
                    type="number"
                    min="1"
                    max={pendingAmount}
                    step="any"
                    placeholder={`Enter amount up to ₹${pendingAmount}`}
                    value={paymentAmountInput}
                    onChange={(e) => setPaymentAmountInput(e.target.value)}
                    required
                    className="h-10 text-sm font-medium"
                  />
                  {paymentAmountInput && Number(paymentAmountInput) > 0 && (
                    <p className="text-[11px] text-muted-foreground flex items-center justify-between">
                      <span>
                        Balance After Payment:{" "}
                        <span className="font-semibold text-foreground">
                          ₹{Math.max(0, pendingAmount - Number(paymentAmountInput)).toLocaleString()}
                        </span>
                      </span>
                      <span className={pendingAmount - Number(paymentAmountInput) <= 0 ? "text-emerald-500 font-bold" : "text-amber-500 font-medium"}>
                        {pendingAmount - Number(paymentAmountInput) <= 0 ? "✓ Full Settlement" : "Partial Installment"}
                      </span>
                    </p>
                  )}
                </div>

                {/* Payment Method Selector */}
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Payment Method</Label>
                  <Select value={paymentMethodInput} onValueChange={setPaymentMethodInput}>
                    <SelectTrigger className="h-10 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="cash">Cash</SelectItem>
                      <SelectItem value="upi">UPI / Online</SelectItem>
                      <SelectItem value="online">Online / Web</SelectItem>
                      <SelectItem value="card">Debit / Credit Card</SelectItem>
                      <SelectItem value="bank_transfer">Bank Transfer / IMPS</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* Notes Input */}
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Notes / Transaction Ref (Optional)</Label>
                  <Input
                    placeholder="e.g. GPay ref #1234, cash collected at hub..."
                    value={paymentNotesInput}
                    onChange={(e) => setPaymentNotesInput(e.target.value)}
                    className="h-9 text-xs"
                  />
                </div>

                <DialogFooter className="pt-2 gap-2 sm:gap-0">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setCollectPaymentBooking(null)}
                    disabled={isSubmittingPayment}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    size="sm"
                    disabled={isSubmittingPayment || !paymentAmountInput || Number(paymentAmountInput) <= 0}
                    className="gradient-sunset text-white font-semibold"
                  >
                    {isSubmittingPayment ? (
                      <>
                        <span className="animate-spin mr-1.5 inline-block w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full" />
                        Recording...
                      </>
                    ) : (
                      `Collect ₹${Number(paymentAmountInput || 0).toLocaleString()}`
                    )}
                  </Button>
                </DialogFooter>
              </form>
            );
          })()}
        </DialogContent>
      </Dialog>

      <Dialog
        open={!!assignDialog}
        onOpenChange={(open) => !open && setAssignDialog(null)}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Bike className="w-5 h-5 text-primary" /> Assign Bike from Fleet
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="p-3 bg-muted/45 border border-border rounded-xl">
              <p className="text-xs text-muted-foreground uppercase font-bold tracking-wider">
                Booked Category
              </p>
              <p className="text-sm font-semibold text-foreground mt-0.5">
                {assignDialog?.cluster_id?.name || "Cluster Category"}
              </p>
            </div>
            <p className="text-sm text-muted-foreground">
              Select an available physical bike to allocate to this customer
              reservation.
            </p>
            <div className="space-y-2">
              <Label>Available Vehicles *</Label>
              <Select value={assignBikeId} onValueChange={setAssignBikeId}>
                <SelectTrigger>
                  <SelectValue placeholder="Choose a specific bike" />
                </SelectTrigger>
                <SelectContent>
                  {assignableBikes.map((bike) => (
                    <SelectItem key={bike._id} value={bike._id}>
                      {bike.model} — {bike.number_plate}{" "}
                      {bike.bike_colour ? `(${bike.bike_colour})` : ""}
                    </SelectItem>
                  ))}
                  {assignableBikes.length === 0 && (
                    <div className="py-4 text-center text-sm text-muted-foreground flex items-center justify-center gap-1.5">
                      <AlertCircle className="w-4 h-4 text-yellow-500" /> No
                      available bikes in this category!
                    </div>
                  )}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAssignDialog(null)}>
              Cancel
            </Button>
            <Button
              onClick={handleAssignBike}
              className="gradient-sunset font-semibold text-primary-foreground"
              disabled={!assignBikeId || assignBikeMutation.isPending}
            >
              {assignBikeMutation.isPending ? "Assigning..." : "Assign Vehicle"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 🔁 UNIFIED EXTENSION HISTORY DIALOG */}
      <Dialog
        open={!!selectedExtensionChain}
        onOpenChange={(open) => {
          if (!open) setSelectedExtensionChain(null);
        }}
      >
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-lg font-bold text-foreground">
              <Repeat className="w-5 h-5 text-indigo-400" />
              <span>Rental Extension History</span>
              {selectedExtensionChain && (
                <Badge className="bg-indigo-500/15 text-indigo-400 border border-indigo-500/30 text-xs ml-auto">
                  {selectedExtensionChain.length - 1} Extension{selectedExtensionChain.length - 1 > 1 ? "s" : ""}
                </Badge>
              )}
            </DialogTitle>
            <DialogDescription>
              All linked bookings and extensions for{" "}
              <span className="font-semibold text-foreground">
                {selectedExtensionChain?.[0]?.customer_name || selectedExtensionChain?.[0]?.customers?.name || "Customer"}
              </span>{" "}
              · {selectedExtensionChain?.[0]?.bikes?.bike_name || selectedExtensionChain?.[0]?.bikes?.model || selectedExtensionChain?.[0]?.vehicle_make_model || "Vehicle"}
            </DialogDescription>
          </DialogHeader>

          {selectedExtensionChain && (() => {
            const rootBooking = selectedExtensionChain[0];
            const originalFee = calculateLegFinancials(rootBooking).fee;
            const totalTripAmount = selectedExtensionChain.reduce(
              (acc, b) => acc + calculateLegFinancials(b).fee,
              0
            );
            const totalTripPaid = selectedExtensionChain.reduce(
              (acc, b) => acc + calculateLegFinancials(b).paid,
              0
            );
            const remainingDue = selectedExtensionChain.reduce(
              (acc, b) => acc + calculateLegFinancials(b).due,
              0
            );

            return (
              <div className="space-y-4 py-2">
                {/* 📊 Summary Stats Bar */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 p-3 rounded-xl bg-muted/40 border border-border/70 text-xs">
                  <div>
                    <span className="text-muted-foreground">Original Fee:</span>
                    <p className="font-bold text-sm text-foreground">₹{originalFee.toLocaleString()}</p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Trip Total:</span>
                    <p className="font-bold text-sm text-foreground">₹{totalTripAmount.toLocaleString()}</p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Total Paid:</span>
                    <p className="font-bold text-sm text-emerald-400">₹{totalTripPaid.toLocaleString()}</p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Trip Due:</span>
                    <p className={`font-bold text-sm ${remainingDue > 0 ? "text-amber-400" : "text-emerald-400"}`}>
                      {remainingDue > 0 ? `₹${remainingDue.toLocaleString()}` : "₹0"}
                    </p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Security Deposit:</span>
                    <p className="font-bold text-sm text-indigo-400">
                      ₹{Number(rootBooking.deposit_amount || 0).toLocaleString()} (Held)
                    </p>
                  </div>
                </div>

                {/* 📋 Chronological Extension Legs List */}
                <div className="space-y-2.5">
                  {selectedExtensionChain.map((leg, index) => {
                    const isRoot = index === 0;
                    const { fee, paid, due, isPaid } = calculateLegFinancials(leg);

                    return (
                      <div
                        key={leg._id}
                        className={`p-3.5 rounded-xl border transition-all ${isRoot
                          ? "bg-card border-border/80"
                          : "bg-indigo-500/5 border-indigo-500/30"
                          }`}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-xs font-bold text-foreground">
                                {isRoot ? "📌 Original Booking" : `↳ Extension #${index}`}
                              </span>
                              <span className="font-mono text-[11px] text-muted-foreground">
                                #{leg._id?.slice(-6).toUpperCase()}
                              </span>
                              <Badge className={`${statusColors[leg.status]} border text-[10px]`}>
                                {leg.status}
                              </Badge>
                              <Badge
                                className={`${isPaid
                                  ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
                                  : "bg-amber-500/15 text-amber-400 border-amber-500/30"
                                  } border text-[10px] font-semibold`}
                              >
                                {isPaid ? "Paid" : `Due: ₹${due.toLocaleString()}`}
                              </Badge>
                            </div>

                            <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                              <Calendar className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                              <span>
                                {leg.start_datetime ? format(new Date(leg.start_datetime), "dd MMM yyyy, h:mm a") : "—"}{" "}
                                →{" "}
                                {leg.end_datetime ? format(new Date(leg.end_datetime), "dd MMM yyyy, h:mm a") : "—"}
                              </span>
                            </p>
                          </div>

                          <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
                            <div className="text-right mr-1">
                              <p className="text-sm font-bold text-foreground">
                                ₹{fee.toLocaleString()}
                              </p>
                              <p className="text-[10px] text-muted-foreground">
                                {isRoot ? "Original Rental Fee" : "Extension Fee"}
                                {paid > 0 && !isPaid && ` (Paid: ₹${paid.toLocaleString()})`}
                              </p>
                            </div>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => {
                                const snippet = leg._id.slice(-6);
                                setSearchQuery(snippet);
                                setDebouncedSearch(snippet);
                                setActiveTab("all");
                                setSelectedExtensionChain(null);
                              }}
                              className="h-8 px-2.5 text-xs text-primary hover:text-primary hover:bg-primary/10 gap-1 rounded-lg cursor-pointer"
                              title="Filter to view this booking card"
                            >
                              <span>View Card</span>
                              <ArrowRight className="w-3 h-3" />
                            </Button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* 💳 Footer Action: Consolidated Bill */}
                <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2 border-t border-border/60">
                  <div className="text-xs text-muted-foreground">
                    {remainingDue > 0 ? (
                      <span className="text-amber-400 font-semibold">
                        ⚠️ Total Pending Balance: ₹{remainingDue.toLocaleString()}
                      </span>
                    ) : (
                      <span className="text-emerald-400 font-semibold">
                        ✓ All extensions fully paid
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 w-full sm:w-auto">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={isGeneratingBill}
                      onClick={() => {
                        handleTripBillClick(rootBooking);
                      }}
                      className="h-8 sm:h-9 px-3 rounded-xl text-xs font-semibold border-purple-500/40 text-purple-400 bg-purple-500/5 hover:bg-purple-500/15 gap-1.5 cursor-pointer w-full sm:w-auto"
                      title="Download combined receipt for original + all extensions"
                    >
                      <Download className="w-3.5 h-3.5 text-purple-400" />
                      <span>Download Trip Bill</span>
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setSelectedExtensionChain(null)}
                      className="h-8 sm:h-9 px-3 rounded-xl text-xs cursor-pointer"
                    >
                      Close
                    </Button>
                  </div>
                </div>
              </div>
            );
          })()}
        </DialogContent>
      </Dialog>




      <div className="flex flex-col gap-4">
        {/* <div className="relative w-full max-w-md">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search by customer, bike, plate..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div> */}

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="relative w-full max-w-md touch-action-manipulation">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
            <Input
              placeholder="Search by customer, bike, plate..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 pr-9 pointer-events-auto"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setDebouncedSearch("");
                }}
                className="absolute right-3 top-1/2 transform -translate-y-1/2 text-muted-foreground hover:text-foreground p-0.5 rounded cursor-pointer"
                title="Clear search and back to all"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* 🎯 Payment Filter Dropdown & Pending Due Quick Toggle Badge */}
          <div className="flex items-center gap-2 self-start sm:self-auto overflow-x-auto">
            {pendingDuesCount > 0 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setPaymentFilter(paymentFilter === "pending_due" ? "all" : "pending_due")}
                className={`h-9 px-3 text-xs font-semibold rounded-xl border transition-all flex items-center gap-1.5 cursor-pointer shrink-0 ${paymentFilter === "pending_due"
                  ? "bg-amber-500 text-white border-amber-500 shadow-sm shadow-amber-500/30 font-bold"
                  : "bg-amber-500/10 text-amber-400 border-amber-500/30 hover:bg-amber-500/20"
                  }`}
              >
                <span>⚠️ {pendingDuesCount} Due</span>
              </Button>
            )}

            <Select value={paymentFilter} onValueChange={setPaymentFilter}>
              <SelectTrigger className="h-9 w-38 sm:w-44 text-xs font-medium bg-card border-border shrink-0">
                <CreditCard className="w-3.5 h-3.5 mr-1 text-muted-foreground" />
                <SelectValue placeholder="Payment Filter" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Payments</SelectItem>
                <SelectItem value="pending_due">Pending Due ({pendingDuesCount})</SelectItem>
                <SelectItem value="partial">Partially Paid</SelectItem>
                <SelectItem value="paid">Fully Paid</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <Tabs
          value={activeTab}
          onValueChange={(v) => setActiveTab(v)}
          className="w-full"
        >
          <div className="relative w-full overflow-x-auto pb-1 -mb-1">
            <TabsList className="inline-flex w-max sm:w-full sm:flex bg-muted p-1">
              <TabsTrigger value="all" className="flex-1">
                All
              </TabsTrigger>
              <TabsTrigger value="pending" className="flex-1">
                Pending
              </TabsTrigger>
              <TabsTrigger value="confirmed" className="flex-1">
                Confirmed
              </TabsTrigger>
              <TabsTrigger value="active" className="flex-1">
                Active
              </TabsTrigger>
              <TabsTrigger value="completed" className="flex-1">
                Completed
              </TabsTrigger>
              <TabsTrigger value="cancelled" className="flex-1">
                Cancelled
              </TabsTrigger>
            </TabsList>
          </div>
        </Tabs>
      </div>

      {/* 🎯 Back to All Bookings Banner (Appears when viewing extension or searching) */}
      {debouncedSearch && (
        <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-card border border-border/80 shadow-sm transition-all animate-in fade-in slide-in-from-top-1">
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setSearchQuery("");
                setDebouncedSearch("");
                setActiveTab("all");
              }}
              className="h-8 px-2.5 text-xs font-semibold text-primary hover:text-primary hover:bg-primary/10 gap-1.5 cursor-pointer rounded-lg"
            >
              <ArrowLeft className="w-4 h-4 text-primary" />
              <span>Back to All Bookings</span>
            </Button>
            <span className="text-xs text-muted-foreground hidden sm:inline">
              Filtered by: <span className="font-mono text-foreground font-semibold">"{debouncedSearch}"</span>
            </span>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setSearchQuery("");
              setDebouncedSearch("");
              setActiveTab("all");
            }}
            className="h-7 w-7 p-0 rounded-full text-muted-foreground hover:text-foreground cursor-pointer"
            title="Back to all bookings"
          >
            <X className="w-4 h-4" />
          </Button>
        </div>
      )}

      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <Card key={i} className="animate-pulse">
              <CardContent className="p-4">
                <div className="h-4 bg-muted rounded w-3/4 mb-2" />
                <div className="h-3 bg-muted rounded w-1/2" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <div className="space-y-3">
          {paginatedBookings?.map((booking, index) => {
            const isOnline = booking.booking_source === "online";
            const isPartner = booking.booking_source === "partner";
            const isExpanded = expandedBookingId === booking._id;
            const cardFinancials = booking._financials || getBookingFinancials(booking);

            return (
              <motion.div
                key={booking._id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                // transition={{ delay: index * 0.02, duration: 0.3 }}
                transition={{ delay: Math.min(index, 6) * 0.02, duration: 0.2 }}
              >
                <Card
                  className={`group overflow-hidden border transition-all duration-200 hover:shadow-lg ${isOnline
                    ? "border-l-4 border-l-blue-500 border-border"
                    : isPartner
                      ? "border-l-4 border-l-purple-500 border-border"
                      : "border-l-4 border-l-orange-500 border-border"
                    }`}
                >
                  <CardContent className="p-0">
                    <div className="flex items-center justify-between px-4 py-2 bg-muted/30 border-b border-border/50">
                      <div className="flex items-center gap-2 flex-wrap">
                        {/* Area / Hub Badge with Dynamic Multi-Area Highlight */}
                        {(() => {
                          const areaName = getBookingAreaName(booking);
                          if (!areaName) return null;
                          const isMultiArea = selectedAreaIds && selectedAreaIds.length > 1;
                          return (
                            <Badge
                              variant="outline"
                              className={`text-[11px] font-semibold gap-1 px-2.5 py-0.5 rounded-full shadow-sm transition-all ${isMultiArea
                                ? "bg-amber-500/25 text-amber-300 border-amber-500/70 ring-2 ring-amber-500/40 font-bold"
                                : "bg-amber-500/10 text-amber-400 border-amber-500/30"
                                }`}
                            >
                              <MapPin className="w-3 h-3 text-amber-400 shrink-0" />
                              <span>{areaName}</span>
                            </Badge>
                          );
                        })()}

                        <Badge
                          className={`${sourceColors[booking.booking_source] || "bg-muted text-muted-foreground"} border text-[11px] gap-1`}
                        >
                          {sourceIcons[booking.booking_source]}
                          {getSourceLabel(booking.booking_source)}
                        </Badge>
                        {booking.lead_source &&
                          booking.lead_source !== "other" && (
                            <span className="text-[11px] text-muted-foreground capitalize hidden sm:inline">
                              via {booking.lead_source.replace("_", " ")}
                              {booking.source_name
                                ? ` · ${booking.source_name}`
                                : ""}
                            </span>
                          )}
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge
                          className={`${statusColors[booking.status]} border text-[11px]`}
                        >
                          {booking.status}
                        </Badge>

                        {/* 🔁 Unified Single Extension Badge */}
                        {(() => {
                          const chain = getExtensionChain(booking);
                          if (!chain || chain.length <= 1) return null;
                          const isChild = booking.is_extension;
                          const legIndex = chain.findIndex((b) => String(b._id) === String(booking._id));

                          return (
                            <Badge
                              className="bg-indigo-500/15 text-indigo-400 border border-indigo-500/30 text-[11px] gap-1 cursor-pointer hover:bg-indigo-500/25 transition-all shadow-sm"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedExtensionChain(chain);
                              }}
                              title="Click to view all extensions in this rental"
                            >
                              <Repeat className="w-3 h-3 text-indigo-400" />
                              <span>
                                {isChild
                                  ? `Ext Leg ${legIndex > 0 ? legIndex : 1}/${chain.length - 1}`
                                  : `${chain.length - 1} Extension${chain.length - 1 > 1 ? "s" : ""}`}
                              </span>
                            </Badge>
                          );
                        })()}

                        {/* Legacy extended badge */}
                        {!booking.is_extension && !booking.has_extension && booking.is_extended && (
                          <Badge className="bg-blue-500 text-white">
                            Extended
                          </Badge>
                        )}

                        {(() => {
                          const { isNew, pendingAmount, paidAmount } = cardFinancials;
                          if (!isNew) {
                            return (
                              <Badge
                                className={`${paymentStatusColors[booking.payment_status || "pending"]} border text-[11px] gap-1`}
                              >
                                <CreditCard className="w-3 h-3" />
                                {booking.payment_status === "paid"
                                  ? "Paid"
                                  : booking.payment_status === "failed"
                                    ? "Failed"
                                    : "Pending"}
                              </Badge>
                            );
                          }

                          if (pendingAmount > 0) {
                            return (
                              <Badge
                                className="bg-amber-500/15 text-amber-400 border-amber-500/40 text-[11px] gap-1 font-semibold"
                              >
                                <CreditCard className="w-3 h-3" />
                                <span className="hidden sm:inline">
                                  {paidAmount > 0 ? "Partial · " : "Pending · "}₹{pendingAmount.toLocaleString()} Due
                                </span>
                                <span className="inline sm:hidden">
                                  ₹{pendingAmount.toLocaleString()} Due
                                </span>
                              </Badge>
                            );
                          }

                          return (
                            <Badge
                              className="bg-emerald-500/15 text-emerald-400 border-emerald-500/40 text-[11px] gap-1 font-semibold"
                            >
                              <CreditCard className="w-3 h-3" />
                              Paid
                            </Badge>
                          );
                        })()}

                        {/* 🎯 Back to All Bookings Quick Icon Button on Card Header */}
                        {debouncedSearch && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSearchQuery("");
                              setDebouncedSearch("");
                              setActiveTab("all");
                            }}
                            className="h-6 px-2 rounded-full text-[11px] font-semibold bg-muted/90 hover:bg-muted text-muted-foreground hover:text-foreground flex items-center gap-1 cursor-pointer transition-colors border border-border/60"
                            title="Back to all bookings"
                          >
                            <ArrowLeft className="w-3 h-3 text-primary" />
                            <span>All Bookings</span>
                          </Button>
                        )}
                      </div>
                    </div>

                    <div className="p-4">
                      {/* 🎯 Row 1: The 4 Data Columns across full card width (2x2 on mobile, 4 columns on laptop/desktop) */}
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-y-4 gap-x-4 sm:gap-6">
                        {/* 1. CUSTOMER */}
                        <div className="space-y-0.5">
                          <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                            Customer
                          </p>
                          <p className="font-bold text-foreground text-sm sm:text-base truncate">
                            {booking.customer_name ||
                              booking.customers?.name ||
                              "—"}
                          </p>
                          <div className="flex items-center gap-1.5 text-xs text-muted-foreground mt-0.5">
                            <Phone className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">
                              {booking.contact_number ||
                                booking.customers?.phone ||
                                "—"}
                            </span>
                          </div>
                        </div>

                        {/* 2. BIKE */}
                        <div className="space-y-0.5">
                          <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                            Bike
                          </p>
                          <p className="font-bold text-foreground text-sm sm:text-base truncate">
                            {(() => {
                              const raw =
                                booking.bikes?.bike_name ||
                                booking.bikes?.model ||
                                booking.vehicle_make_model ||
                                (booking.cluster_id ? booking.cluster_id.name : "—");
                              const cleaned = raw ? raw.replace(/^undefined\s*/i, "").trim() : "";
                              return cleaned || (booking.cluster_id ? booking.cluster_id.name : "Bike");
                            })()}
                          </p>
                          <p className="text-xs text-muted-foreground mt-0.5">
                            {booking.bikes?.number_plate ||
                              (booking.cluster_id ? "Not Assigned" : "—")}
                          </p>
                          {(() => {
                            const areaName = getBookingAreaName(booking);
                            if (!areaName) return null;
                            return (
                              <p className="text-[11px] text-amber-400 flex items-center gap-1 font-medium mt-0.5">
                                <MapPin className="w-2.5 h-2.5 shrink-0 text-amber-400" />
                                <span className="truncate">{areaName}</span>
                              </p>
                            );
                          })()}
                        </div>

                        {/* 3. DURATION */}
                        <div className="space-y-0.5">
                          <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                            Duration
                          </p>
                          <div className="flex items-center gap-1.5 text-xs text-foreground mt-0.5">
                            <Calendar className="w-3.5 h-3.5 shrink-0 text-amber-400" />
                            <span className="font-medium">
                              {format(new Date(booking.start_datetime), "dd MMM, h:mm a")}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 text-xs text-muted-foreground mt-0.5">
                            <Clock className="w-3.5 h-3.5 shrink-0" />
                            <span>
                              to {format(new Date(booking.end_datetime), "dd MMM, h:mm a")}
                            </span>
                          </div>
                        </div>

                        {/* 4. AMOUNT */}
                        <div className="space-y-0.5">
                          <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                            Amount
                          </p>
                          {(() => {
                            const { isNew, totalDue, pendingAmount } = cardFinancials;
                            if (!isNew) {
                              return (
                                <>
                                  <p className="text-lg sm:text-xl font-bold text-foreground">
                                    ₹ {booking.total_amount}
                                  </p>
                                  {booking.extended_amount > 0 && (
                                    <p className="text-xs text-blue-400 font-medium">
                                      +₹ {booking.extended_amount} Extended
                                    </p>
                                  )}
                                  {(booking.deposit_amount ?? 0) > 0 && (
                                    <p className="text-xs text-muted-foreground">
                                      Dep: ₹{booking.deposit_amount?.toLocaleString()}
                                    </p>
                                  )}
                                </>
                              );
                            }

                            return (
                              <>
                                <p className="text-lg sm:text-xl font-bold text-foreground">
                                  ₹ {totalDue || booking.total_amount}
                                </p>
                                {pendingAmount > 0 ? (
                                  <div className="pt-0.5">
                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#261c0d] text-[#facc15] border border-[#facc15]/40 shadow-sm">
                                      <IndianRupee className="w-3 h-3 text-[#facc15]" /> Due: ₹{pendingAmount.toLocaleString()}
                                    </span>
                                  </div>
                                ) : (
                                  <p className="text-xs font-semibold text-emerald-400 pt-0.5">
                                    ✓ Fully Paid
                                  </p>
                                )}
                                {booking.is_extension ? (
                                  <p className="text-[11px] text-indigo-400 mt-0.5">
                                    Dep: Carried over
                                  </p>
                                ) : (
                                  (booking.deposit_amount ?? 0) > 0 && (
                                    <p className="text-xs text-muted-foreground mt-0.5">
                                      Dep: ₹{booking.deposit_amount?.toLocaleString()}
                                    </p>
                                  )
                                )}
                              </>
                            );
                          })()}
                        </div>
                      </div>

                      {/* 🎯 Row 2: Bottom Actions Bar (Separate lower row across full width) */}
                      {(() => {
                        const { isNew, pendingAmount } = cardFinancials;
                        const canCollectPayment = isNew && pendingAmount > 0 && booking.status !== "cancelled";
                        const canMarkPaidOld = !isNew && booking.payment_status !== "paid" && booking.status !== "cancelled";

                        const utilityButtons = (
                          <>
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={isGeneratingBill}
                              onClick={() => handleBillClick(booking)}
                              className="h-8 sm:h-9 px-2.5 sm:px-3.5 rounded-xl text-xs font-medium border-border/80 text-muted-foreground hover:text-foreground hover:bg-muted/50 gap-1.5 cursor-pointer"
                            >
                              {isGeneratingBill && fetchingBillId === booking._id ? (
                                <>
                                  <span className="animate-spin mr-1 inline-block w-3.5 h-3.5 border-2 border-primary border-t-transparent rounded-full" />
                                  Saving...
                                </>
                              ) : (
                                <>
                                  <Download className="w-3.5 h-3.5" />
                                  <span>Bill</span>
                                </>
                              )}
                            </Button>

                            {(booking.status === "active" ||
                              booking.status === "confirmed" ||
                              booking.status === "pending" ||
                              (booking.status === "completed" && isAdminOnly)) && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handleEditBooking(booking)}
                                  className="h-8 sm:h-9 px-2.5 sm:px-3.5 rounded-xl text-xs font-medium border-border/80 text-muted-foreground hover:text-foreground hover:bg-muted/50 gap-1.5 cursor-pointer"
                                >
                                  <Edit className="w-3.5 h-3.5" />
                                  <span>Edit</span>
                                </Button>
                              )}

                            {(booking.status === "active" ||
                              booking.status === "confirmed" ||
                              booking.status === "pending") && !booking.has_extension && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-8 sm:h-9 px-2.5 sm:px-3.5 rounded-xl text-xs font-medium border-blue-500/40 text-blue-400 bg-blue-500/5 hover:bg-blue-500/15 gap-1.5 cursor-pointer"
                                  onClick={() => handleOpenExtend(booking)}
                                >
                                  <Clock className="w-3.5 h-3.5 text-blue-400" />
                                  <span>Extend</span>
                                </Button>
                              )}

                            {(booking.is_extension || booking.has_extension) && (
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={isGeneratingBill}
                                onClick={() => handleTripBillClick(booking)}
                                className="h-8 sm:h-9 px-2.5 sm:px-3.5 rounded-xl text-xs font-medium border-purple-500/40 text-purple-400 bg-purple-500/5 hover:bg-purple-500/15 gap-1.5 cursor-pointer"
                                title="Combined receipt for original booking + extensions"
                              >
                                <Download className="w-3.5 h-3.5 text-purple-400" />
                                <span>Trip Bill</span>
                              </Button>
                            )}

                            {debouncedSearch && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  setSearchQuery("");
                                  setDebouncedSearch("");
                                  setActiveTab("all");
                                }}
                                className="h-8 sm:h-9 px-2.5 sm:px-3.5 rounded-xl text-xs font-semibold border-primary/40 text-primary bg-primary/5 hover:bg-primary/15 gap-1.5 cursor-pointer shadow-sm"
                                title="Back to all bookings"
                              >
                                <ArrowLeft className="w-3.5 h-3.5" />
                                <span>All Bookings</span>
                              </Button>
                            )}

                            {canMarkPaidOld && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handleMarkPaid(booking._id)}
                                className="h-8 sm:h-9 px-2.5 sm:px-3.5 rounded-xl text-xs font-medium border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/10 gap-1.5 cursor-pointer"
                              >
                                <CreditCard className="w-3.5 h-3.5" />
                                <span>Paid</span>
                              </Button>
                            )}

                            {statusActions[booking.status]
                              ?.filter((a) => a.next === "cancelled")
                              .map((action) => (
                                <Button
                                  key={action.next}
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handleStatusUpdate(booking._id, action.next)}
                                  className="h-8 sm:h-9 px-2 sm:px-3.5 rounded-full sm:rounded-xl text-xs font-medium border-red-500/40 text-red-400 bg-red-500/5 hover:bg-red-500/15 gap-1.5 cursor-pointer"
                                  title="Cancel Booking"
                                >
                                  <XCircle className="w-3.5 h-3.5 text-red-400" />
                                  <span className="hidden sm:inline">Cancel</span>
                                </Button>
                              ))}
                          </>
                        );

                        const primaryButtons = (
                          <>
                            {canCollectPayment && (
                              <Button
                                size="sm"
                                onClick={() => {
                                  setCollectPaymentBooking(booking);
                                  setPaymentAmountInput(String(pendingAmount));
                                }}
                                className="h-9 sm:h-9 px-4 rounded-xl text-xs font-bold bg-[#261c0d] hover:bg-[#332512] text-[#facc15] border border-[#facc15]/40 hover:border-[#facc15]/70 flex items-center justify-center gap-1.5 shadow-sm transition-all cursor-pointer flex-1 sm:flex-initial"
                              >
                                <IndianRupee className="w-3.5 h-3.5 text-[#facc15]" />
                                <span>Collect ₹{pendingAmount.toLocaleString()}</span>
                              </Button>
                            )}

                            {!booking.bike_id && booking.cluster_id && (
                              <Button
                                size="sm"
                                onClick={() => setAssignDialog(booking)}
                                className="h-9 sm:h-9 px-4 rounded-xl text-xs font-bold bg-orange-500 hover:bg-orange-600 text-white flex items-center justify-center gap-1.5 shadow-md shadow-orange-500/25 transition-all cursor-pointer flex-1 sm:flex-initial"
                              >
                                <Bike className="w-3.5 h-3.5" />
                                <span>Assign Bike</span>
                              </Button>
                            )}

                            {statusActions[booking.status]
                              ?.filter((a) => a.next !== "cancelled")
                              .map((action) => (
                                <Button
                                  key={action.next}
                                  size="sm"
                                  onClick={() => handleStatusUpdate(booking._id, action.next)}
                                  className="h-9 sm:h-9 px-4 rounded-xl text-xs font-bold gradient-sunset text-primary-foreground flex items-center justify-center gap-1.5 shadow-sm transition-all cursor-pointer flex-1 sm:flex-initial"
                                >
                                  {action.next === "active" ? (
                                    <Play className="w-3.5 h-3.5 fill-current" />
                                  ) : action.next === "completed" ? (
                                    <CheckCircle className="w-3.5 h-3.5" />
                                  ) : (
                                    action.icon
                                  )}
                                  <span>{action.label}</span>
                                </Button>
                              ))}
                          </>
                        );

                        return (
                          <div className="w-full pt-3.5 mt-3 border-t border-border/40">
                            {/* 💻 Laptop / Desktop Layout: Lower row with [View ⌵] on left and buttons on right */}
                            <div className="hidden sm:flex items-center justify-between w-full gap-2">
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => setExpandedBookingId(isExpanded ? null : booking._id)}
                                className="text-muted-foreground hover:text-foreground text-xs font-semibold gap-1.5 px-2 h-9 cursor-pointer"
                              >
                                {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                                <span>{isExpanded ? "Collapse" : "View"}</span>
                              </Button>

                              <div className="flex items-center gap-2 flex-wrap">
                                {utilityButtons}
                                {primaryButtons}
                              </div>
                            </div>

                            {/* 📱 Mobile Layout: 2-Tier Layout */}
                            <div className="flex sm:hidden flex-col w-full gap-2.5">
                              {/* Tier 1: View toggle on left, compact utility buttons on right */}
                              <div className="flex items-center justify-between gap-1 w-full">
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => setExpandedBookingId(isExpanded ? null : booking._id)}
                                  className="h-8 px-2 text-xs font-semibold text-muted-foreground hover:text-foreground gap-1 cursor-pointer"
                                >
                                  {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                                  <span>{isExpanded ? "Collapse" : "View"}</span>
                                </Button>
                                <div className="flex items-center gap-1.5">{utilityButtons}</div>
                              </div>

                              {/* Tier 2: Large primary CTAs side-by-side */}
                              {(canCollectPayment || (!booking.bike_id && booking.cluster_id) || statusActions[booking.status]?.some((a) => a.next !== "cancelled")) && (
                                <div className="flex items-center gap-2.5 w-full pt-0.5">
                                  {primaryButtons}
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })()}
                      <AnimatePresence>
                        {isExpanded && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: "auto", opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.3 }}
                            className="overflow-hidden"
                          >
                            <div className="mt-4 pt-4 border-t border-border/50 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 text-sm">
                              <div className="col-span-2 sm:col-span-1 min-w-0">
                                <span className="text-xs text-muted-foreground uppercase">
                                  Email
                                </span>
                                <p className="font-medium text-xs sm:text-sm break-all">
                                  {booking.customer_email ||
                                    booking.customers?.email ||
                                    "—"}
                                </p>
                              </div>
                              <div className="col-span-2 sm:col-span-2 lg:col-span-3 min-w-0">
                                <span className="text-xs text-muted-foreground uppercase">
                                  Location
                                </span>
                                <p className="font-medium text-xs sm:text-sm break-words leading-relaxed">
                                  {booking.customer_location || "—"}
                                </p>
                              </div>
                              <div>
                                <span className="text-xs text-muted-foreground uppercase">
                                  Rental Type
                                </span>
                                <p className="font-medium capitalize">
                                  {booking.rental_type || "—"}
                                </p>
                              </div>
                              <div>
                                <span className="text-xs text-muted-foreground uppercase">
                                  Payment
                                </span>
                                <p className="font-medium capitalize">
                                  {Array.isArray(booking.payments) && booking.payments.length > 1
                                    ? booking.payments
                                      .map((p) => `${p.payment_method} ₹${Number(p.amount).toLocaleString()}`)
                                      .join(" + ")
                                    : (booking.payment_method || "—")}{" "}
                                  · {booking.payment_status || "pending"}
                                </p>
                              </div>
                              <div>
                                <span className="text-xs text-muted-foreground uppercase">
                                  Lead Source
                                </span>
                                <p className="font-medium capitalize">
                                  {booking.lead_source?.replace("_", " ") ||
                                    "—"}
                                </p>
                              </div>
                              <div>
                                <span className="text-xs text-muted-foreground uppercase">
                                  Source Name
                                </span>
                                <p className="font-medium">
                                  {booking.source_name || "—"}
                                </p>
                              </div>
                              <div>
                                <span className="text-xs text-muted-foreground uppercase">
                                  Account Manager
                                </span>
                                <p className="font-medium">
                                  {booking.account_manager || "—"}
                                </p>
                              </div>
                              <div>
                                <span className="text-xs text-muted-foreground uppercase">
                                  Deposit
                                </span>
                                <p className="font-medium">
                                  ₹
                                  {booking.deposit_amount?.toLocaleString() ||
                                    0}
                                </p>
                              </div>
                              {/* {booking.fuel_quantity && ( */}
                              <div>
                                <span className="text-xs text-muted-foreground uppercase">
                                  Fuel Qty
                                </span>
                                <p className="font-medium">
                                  {booking.fuel_quantity} L
                                </p>
                              </div>
                              {/* )} */}
                              {(booking.status === "completed" || (booking.fuel_out_liters !== undefined && booking.fuel_out_liters !== null)) && (
                                <div>
                                  <span className="text-xs text-muted-foreground uppercase">
                                    Fuel Out
                                  </span>
                                  <p className="font-medium">
                                    {booking.fuel_out_liters !== undefined && booking.fuel_out_liters !== null
                                      ? `${booking.fuel_out_liters} L`
                                      : "—"}
                                  </p>
                                </div>
                              )}
                              {(booking.status === "completed" || (booking.fuel_in_liters !== undefined && booking.fuel_in_liters !== null)) && (
                                <div>
                                  <span className="text-xs text-muted-foreground uppercase">
                                    Fuel In
                                  </span>
                                  <p className="font-medium">
                                    {booking.fuel_in_liters !== undefined && booking.fuel_in_liters !== null
                                      ? `${booking.fuel_in_liters} L`
                                      : "—"}
                                  </p>
                                </div>
                              )}
                              {(booking.status === "completed" || (booking.km_in !== undefined && booking.km_in !== null)) && (
                                <div>
                                  <span className="text-xs text-muted-foreground uppercase">
                                    KM In
                                  </span>
                                  <p className="font-medium">
                                    {booking.km_in !== undefined && booking.km_in !== null
                                      ? `${booking.km_in} km`
                                      : "—"}
                                  </p>
                                </div>
                              )}
                              {(booking.status === "completed" || (booking.km_out !== undefined && booking.km_out !== null)) && (
                                <div>
                                  <span className="text-xs text-muted-foreground uppercase">
                                    KM Out
                                  </span>
                                  <p className="font-medium">
                                    {booking.km_out !== undefined && booking.km_out !== null
                                      ? `${booking.km_out} km`
                                      : "—"}
                                  </p>
                                </div>
                              )}
                              {(booking.status === "completed" || (booking.km_in !== undefined && booking.km_in !== null && booking.km_out !== undefined && booking.km_out !== null && booking.km_out >= booking.km_in)) && (
                                <div>
                                  <span className="text-xs text-muted-foreground uppercase">
                                    KM Driven
                                  </span>
                                  <p className="font-medium text-primary">
                                    {booking.km_in !== undefined && booking.km_in !== null && booking.km_out !== undefined && booking.km_out !== null
                                      ? booking.km_out >= booking.km_in
                                        ? `${booking.km_out - booking.km_in} km`
                                        : "Invalid"
                                      : "—"}
                                  </p>
                                </div>
                              )}
                              {/* {booking.reference_partner_share && ( */}
                              <div>
                                <span className="text-xs text-muted-foreground uppercase">
                                  Ref Share
                                </span>
                                <p className="font-medium">
                                  ₹{booking.reference_partner_share}
                                </p>
                              </div>
                              {/* )} */}
                              {/* {booking.provider_partner_share && ( */}
                              <div>
                                <span className="text-xs text-muted-foreground uppercase">
                                  Provider Share
                                </span>
                                <p className="font-medium">
                                  ₹{booking.provider_partner_share}
                                </p>
                              </div>
                              {/* )} */}
                              {(booking.status === "completed" || (booking.pickup_drop_charges ?? 0) > 0) && (
                                <div>
                                  <span className="text-xs text-muted-foreground uppercase">
                                    Pick up & Drop
                                  </span>
                                  <p className="font-medium">
                                    ₹{booking.pickup_drop_charges ?? 0}
                                  </p>
                                </div>
                              )}
                              {(booking.status === "completed" || (booking.fuel_amount ?? 0) > 0) && (
                                <div>
                                  <span className="text-xs text-muted-foreground uppercase">
                                    Fuel Amount
                                  </span>
                                  <p className={`font-medium ${(booking.fuel_amount ?? 0) > 0 ? "text-red-600" : ""}`}>
                                    ₹{booking.fuel_amount ?? 0}
                                  </p>
                                </div>
                              )}
                              {(booking.status === "completed" || (booking.extra_hours ?? 0) > 0) && (
                                <div>
                                  <span className="text-xs text-muted-foreground uppercase">
                                    Extra Hours
                                  </span>
                                  <p className={`font-medium ${(booking.extra_hours ?? 0) > 0 ? "text-red-600" : ""}`}>
                                    ₹{booking.extra_hours ?? 0}
                                  </p>
                                </div>
                              )}
                              {(booking.status === "completed" || (booking.penalty_amount ?? 0) > 0) && (
                                <div>
                                  <span className="text-xs text-muted-foreground uppercase">
                                    Penalty
                                  </span>
                                  <p className={`font-medium ${(booking.penalty_amount ?? 0) > 0 ? "text-red-600" : ""}`}>
                                    ₹{booking.penalty_amount ?? 0}
                                  </p>
                                </div>
                              )}
                              {(booking.status === "completed" || (booking.challan_amount ?? 0) > 0) && (
                                <div>
                                  <span className="text-xs text-muted-foreground uppercase">
                                    Challan
                                  </span>
                                  <p className={`font-medium ${(booking.challan_amount ?? 0) > 0 ? "text-red-600" : ""}`}>
                                    ₹{booking.challan_amount ?? 0}
                                  </p>
                                </div>
                              )}
                              {(booking.status === "completed" || (booking.damage_cost ?? 0) > 0) && (
                                <div>
                                  <span className="text-xs text-muted-foreground uppercase">
                                    Damage
                                  </span>
                                  <p className={`font-medium ${(booking.damage_cost ?? 0) > 0 ? "text-red-600" : ""}`}>
                                    ₹{booking.damage_cost ?? 0}
                                  </p>
                                </div>
                              )}
                            </div>

                            {booking.payment_screenshot && (
                              <div>
                                <span className="text-xs text-muted-foreground uppercase">
                                  Payment Proof
                                </span>

                                <img
                                  src={booking.payment_screenshot}
                                  className="w-20 h-20 object-cover rounded mt-1 cursor-pointer hover:scale-105 transition"
                                  onClick={() =>
                                    setPreviewImage(booking.payment_screenshot)
                                  }
                                />
                              </div>
                            )}

                            {(booking.notes || booking.remarks) && (
                              <div className="mt-3 pt-3 border-t border-border/50 flex flex-wrap gap-3">
                                {booking.notes && (
                                  <p className="text-xs text-muted-foreground bg-muted px-2 py-1 rounded">
                                    📝 {booking.notes}
                                  </p>
                                )}
                                {booking.remarks && (
                                  <p className="text-xs text-muted-foreground bg-muted px-2 py-1 rounded">
                                    💬 {booking.remarks}
                                  </p>
                                )}
                              </div>
                            )}

                            {/* 💳 Payment Installments History for new flow bookings */}
                            {Array.isArray(booking.payments) && booking.payments.length > 0 && (
                              <div className="mt-4 pt-3 border-t border-border/60 space-y-2">
                                <div className="flex items-center justify-between">
                                  <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                                    <CreditCard className="w-3.5 h-3.5 text-primary" />
                                    Payment Installments History ({booking.payments.length})
                                  </span>
                                  {cardFinancials.pendingAmount > 0 && booking.status !== "cancelled" && (
                                    <Button
                                      type="button"
                                      size="sm"
                                      variant="ghost"
                                      onClick={() => {
                                        setCollectPaymentBooking(booking);
                                        setPaymentAmountInput(String(cardFinancials.pendingAmount));
                                      }}
                                      className="h-6 px-2 text-[11px] text-primary hover:bg-primary/10 font-semibold cursor-pointer"
                                    >
                                      + Collect Due (₹{cardFinancials.pendingAmount.toLocaleString()})
                                    </Button>
                                  )}
                                </div>
                                <div className="rounded-xl border border-border/70 overflow-hidden bg-card/60">
                                  <div className="divide-y divide-border/60">
                                    {booking.payments.map((p, idx) => (
                                      <div key={idx} className="p-2.5 sm:px-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                                        <div className="flex items-center gap-2.5">
                                          <span className="w-5 h-5 rounded-full bg-primary/15 text-primary flex items-center justify-center text-[10px] font-bold">
                                            {idx + 1}
                                          </span>
                                          <div>
                                            <div className="flex items-center gap-2">
                                              <span className="font-bold text-emerald-400 text-sm">₹{Number(p.amount || 0).toLocaleString()}</span>
                                              <Badge variant="outline" className="text-[10px] uppercase font-semibold py-0 px-1.5">
                                                {p.payment_method || "cash"}
                                              </Badge>
                                            </div>
                                            {p.notes && (
                                              <p className="text-[11px] text-muted-foreground italic mt-0.5">{p.notes}</p>
                                            )}
                                          </div>
                                        </div>
                                        <div className="text-right text-[11px] text-muted-foreground flex sm:flex-col justify-between sm:justify-center items-center sm:items-end">
                                          <span>{p.paid_at ? format(new Date(p.paid_at), "dd MMM yyyy, hh:mm a") : "—"}</span>
                                          {p.recorded_by && (
                                            <span className="text-[10px] text-muted-foreground/80">by {p.recorded_by}</span>
                                          )}
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              </div>
                            )}
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            );
          })}

          {previewImage && (
            <div
              className="fixed inset-0 bg-black/80 flex items-center justify-center z-50"
              onClick={() => setPreviewImage(null)}
            >
              <img
                src={previewImage}
                className="max-h-[90vh] max-w-[90vw] rounded-lg shadow-lg"
              />
            </div>
          )}

          {filteredBookings?.length === 0 && (
            <div className="text-center py-16">
              <Calendar className="w-16 h-16 text-muted-foreground mx-auto mb-4 opacity-50" />
              <p className="text-muted-foreground text-lg">No bookings found</p>
              <p className="text-sm text-muted-foreground mt-1">
                Try adjusting your search or filters
              </p>
            </div>
          )}

          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-border/60 pt-4 px-1 bg-background/50 rounded-lg p-2">
              <p className="text-sm text-muted-foreground">
                Showing {(currentPage - 1) * BOOKINGS_PER_PAGE + 1}–
                {Math.min(currentPage * BOOKINGS_PER_PAGE, filteredBookings.length)} of{" "}
                {filteredBookings.length} bookings
              </p>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={currentPage === 1}
                  onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
                >
                  Previous
                </Button>
                <span className="text-sm font-medium px-2">
                  Page {currentPage} of {totalPages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={currentPage === totalPages}
                  onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
                >
                  Next
                </Button>
              </div>
            </div>
          )}


        </div>
      )}

      <Dialog open={!!extendDialog} onOpenChange={() => setExtendDialog(null)}>
        <DialogContent className="max-w-md">
          <DialogTitle>Extend Rental</DialogTitle>

          <div className="space-y-4">
            {/* New End Time */}

            <div className="space-y-2">
              <Label>New End Date/Time</Label>

              <Input
                type="datetime-local"
                value={extendData.new_end_datetime}
                onChange={(e) =>
                  setExtendData({
                    ...extendData,
                    new_end_datetime: e.target.value,
                  })
                }
              />
            </div>

            {/* Extra Amount */}

            <div className="space-y-2">
              <Label>Extra Amount (₹)</Label>

              <Input
                type="number"
                min="0"
                placeholder="Enter extra amount"
                value={extendData.extra_amount}
                onChange={(e) =>
                  setExtendData({
                    ...extendData,
                    extra_amount: e.target.value,
                  })
                }
              />

              {/* Payment for Extension */}
              <div className="space-y-2 pt-1">
                <Label>Extension Payment Option</Label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setExtendData({ ...extendData, payment_status: "pending" })}
                    className={`px-3 py-2 text-xs rounded-lg border font-medium transition-all text-left ${extendData.payment_status === "pending"
                      ? "border-amber-500 bg-amber-500/10 text-amber-300"
                      : "border-border bg-card/50 text-muted-foreground hover:bg-muted/40"
                      }`}
                  >
                    <div className="font-semibold">Collect Later</div>
                    <div className="text-[11px] opacity-80">Pending payment</div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setExtendData({ ...extendData, payment_status: "paid" })}
                    className={`px-3 py-2 text-xs rounded-lg border font-medium transition-all text-left ${extendData.payment_status === "paid"
                      ? "border-emerald-500 bg-emerald-500/10 text-emerald-300"
                      : "border-border bg-card/50 text-muted-foreground hover:bg-muted/40"
                      }`}
                  >
                    <div className="font-semibold">Paid Upfront</div>
                    <div className="text-[11px] opacity-80">Collect immediately</div>
                  </button>
                </div>

                {extendData.payment_status === "paid" && (
                  <div className="pt-1.5">
                    <Label className="text-xs">Payment Method</Label>
                    <select
                      value={extendData.payment_method}
                      onChange={(e) => setExtendData({ ...extendData, payment_method: e.target.value })}
                      className="w-full mt-1 px-3 py-1.5 text-xs rounded-md bg-background border border-border text-foreground"
                    >
                      <option value="cash">Cash</option>
                      <option value="upi">UPI / GPay / PhonePe</option>
                      <option value="online">Online Payment</option>
                      <option value="card">Card</option>
                      <option value="bank_transfer">Bank Transfer</option>
                    </select>
                  </div>
                )}
              </div>

              {/* Optional Notes */}
              <div className="space-y-1.5">
                <Label className="text-xs">Notes (Optional)</Label>
                <Input
                  type="text"
                  placeholder="e.g. Extended for 1 day as per customer request"
                  value={extendData.notes}
                  onChange={(e) => setExtendData({ ...extendData, notes: e.target.value })}
                  className="text-xs h-8"
                />
              </div>

              {/* Live Calculation Preview */}
              {extendDialog && (
                <div className="p-3 rounded-lg bg-slate-900/80 border border-slate-700/70 space-y-1.5 text-xs mt-2">
                  <div className="flex justify-between text-slate-400">
                    <span>Original Booking Total:</span>
                    <span className="font-semibold text-slate-200">
                      ₹{Number(extendDialog.total_amount || 0).toLocaleString()}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-400">
                    <span>Extension Booking Fee:</span>
                    <span className="font-semibold text-amber-400">
                      +₹{Math.max(0, Number(extendData.extra_amount || 0)).toLocaleString()}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-400">
                    <span>Security Deposit (Carried over):</span>
                    <span className="text-slate-300">
                      ₹{Number(extendDialog.deposit_amount || 0).toLocaleString()} (Held in Parent)
                    </span>
                  </div>
                  <div className="border-t border-slate-700/60 pt-1.5 flex justify-between text-sm font-bold">
                    <span className="text-white">Total Trip Value:</span>
                    <span className="text-emerald-400">
                      ₹{(Number(extendDialog.total_amount || 0) + Math.max(0, Number(extendData.extra_amount || 0))).toLocaleString()}
                    </span>
                  </div>
                </div>
              )}

              {extendMessage && (
                <div
                  className={`text-sm px-3 py-2 rounded-md border
      ${isExtendAvailable
                      ? "bg-green-500/10 border-green-500 text-green-400"
                      : "bg-red-500/10 border-red-500 text-red-400"
                    }
    `}
                >
                  {extendMessage}
                </div>
              )}
            </div>

            {/* Buttons */}

            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setExtendDialog(null)}>
                Cancel
              </Button>

              {/* <Button
                className="bg-blue-600 hover:bg-blue-700"
                onClick={handleExtendRental}
              >
                Extend Rental
              </Button> */}
              <Button
                className="bg-blue-600 hover:bg-blue-700"
                onClick={handleExtendRental}
                disabled={extendBooking.isPending}
              >
                {extendBooking.isPending ? "Extending..." : "Extend Rental"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* ================= ✅ OFF-SCREEN INVOICE ENGINE RENDER LAYER ================= */}
      {downloadingBooking && (
        <div
          style={{
            position: "absolute",
            top: "-9999px",
            left: "-9999px",
            width: "500px",
            overflow: "hidden",
          }}
        >
          {(() => {
            const targetBikeId =
              downloadingBooking.bike_id?._id || downloadingBooking.bike_id;
            const matchingBike = bikes?.find((b) => b._id === targetBikeId);
            //  const rentalBikeModel =

            //    matchingBike?.model ||
            //    downloadingBooking.bike_id?.model ||
            //    "Scooter";
            const rentalBikeModel =
              matchingBike?.model ||
              downloadingBooking.bike_id?.model ||
              downloadingBooking.cluster_id?.name ||
              "Scooter";
            // const issuedTimestamp = downloadingBooking.createdAt
            //   ? new Date(downloadingBooking.createdAt)
            //   : new Date();
            //  Updated Correct Line (Checks alternative date paths, falls back to today)
            const issuedTimestamp = downloadingBooking.createdAt
              ? new Date(downloadingBooking.createdAt)
              : downloadingBooking.start_datetime
                ? new Date(downloadingBooking.start_datetime)
                : new Date();
            return (
              <div
                id="direct-bill-hidden-node"
                style={{
                  width: "500px",
                  backgroundColor: "#ffffff",
                  padding: "10px",
                }}
              >
                {/* Formal Document Top Line */}
                <div className="print-header-direct flex justify-between items-start p-8 border-b-4 border-black mb-6">
                  <div className="flex items-center gap-3">
                    <img
                      src="/logo.jpeg"
                      alt="Pipip Logo"
                      className="w-12 h-12 object-contain"
                    />
                    <div>
                      <h1 className="text-3xl font-black tracking-tighter text-black">
                        PIPIP RENTALS
                      </h1>
                      <p className="text-xs text-black italic">
                        Premium Bike Rental Service
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <h2 className="text-xl font-bold text-black uppercase">
                      Tax Invoice
                    </h2>
                    <p className="text-xs text-black font-mono">
                      #{downloadingBooking._id}
                    </p>
                  </div>
                </div>

                <div className="content-area-direct p-8 space-y-8">
                  <div className="flex flex-row justify-between gap-4 border-b border-dashed border-black pb-6">
                    <div className="flex flex-col">
                      <span className="text-[10px] font-black text-black uppercase tracking-widest">
                        Order ID
                      </span>
                      <p className="text-sm font-mono font-bold text-black">
                        #{downloadingBooking._id}
                      </p>
                    </div>
                    <div className="flex flex-col items-end">
                      <span className="text-[10px] font-black text-black uppercase tracking-widest">
                        Issue Date
                      </span>
                      <p className="text-sm font-bold text-black">
                        {issuedTimestamp.toLocaleDateString("en-IN", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                        })}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <h4 className="text-[10px] font-black text-black uppercase tracking-[0.2em] mb-4">
                      Summary Details
                    </h4>
                    <div className="flex justify-between items-center text-sm">
                      <span className="text-black">Customer Name</span>
                      <span className="font-bold text-black">
                        {downloadingBooking.customer_name ||
                          downloadingBooking.customer_id?.name ||
                          "-"}
                      </span>
                    </div>
                    <div className="flex justify-between items-center text-sm">
                      <span className="text-black">Contact Number</span>
                      <span className="font-bold text-black">
                        +91{" "}
                        {downloadingBooking.contact_number ||
                          downloadingBooking.customer_id?.phone ||
                          "-"}
                      </span>
                    </div>
                    <div className="flex justify-between items-center text-sm">
                      <span className="text-black">Bike Model</span>
                      <span className="font-bold text-black">
                        {rentalBikeModel}
                      </span>
                    </div>

                    {/* <div className="flex justify-between items-center text-sm">
                      <span className="text-black">Bike Model</span>
                      <span className="font-bold text-black">
                        {matchingBike?.bike_name || rentalBikeModel}
                      </span>
                    </div> */}
                    <div className="flex justify-between items-start text-sm">
                      <span className="text-black">Rental Period</span>
                      <div className="text-right text-black">
                        <p className="font-bold">
                          {downloadingBooking.start_datetime
                            ? new Date(
                              downloadingBooking.start_datetime,
                            ).toLocaleString("en-IN", {
                              month: "short",
                              day: "2-digit",
                              hour: "2-digit",
                              minute: "2-digit",
                            })
                            : "-"}
                        </p>
                        <p className="text-[10px]">
                          to{" "}
                          {downloadingBooking.end_datetime
                            ? new Date(
                              downloadingBooking.end_datetime,
                            ).toLocaleString("en-IN", {
                              month: "short",
                              day: "2-digit",
                              hour: "2-digit",
                              minute: "2-digit",
                            })
                            : "-"}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="amount-box-direct bg-white p-8 border-2 border-black">
                    <div className="flex justify-between items-end">
                      <div>
                        <span className="text-[10px] font-black uppercase text-black tracking-widest">
                          Total Amount Paid
                        </span>
                        <p className="text-5xl font-black text-black">
                          ₹{(getBookingFinancials(downloadingBooking).totalDue).toLocaleString()}
                        </p>
                      </div>
                      <div className="text-right">
                        <span className="badge-direct text-[10px] font-black px-3 py-1 uppercase border border-black bg-white text-black">
                          {downloadingBooking.payment_method === "online"
                            ? "Verified PAID"
                            : "Pay on Pickup"}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="instructions-direct p-4 text-[10px] text-black leading-relaxed border border-black bg-white">
                    <p className="font-bold mb-1 uppercase tracking-tighter">
                      Instructions:
                    </p>
                    <p>
                      • Carry original identification and driver documents. No
                      digital snapshots copies accepted.
                    </p>
                    <p>
                      • Helmets provided based on active stock availability
                      metrics.
                    </p>
                    <p>
                      • Vehicle should be returned at designated area collection
                      locations.
                    </p>
                  </div>
                </div>
              </div>
            );
          })()}
        </div>
      )}
    </div>
  );
}

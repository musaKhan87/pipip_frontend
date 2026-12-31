import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import {
  Calendar,
  CreditCard,
  Download,
  Plus,
  Search,
  X,
} from "lucide-react";
import { toast } from "sonner";
import AuthenticatedImage from "../../components/common/AuthenticatedImage";
import { Card, CardContent } from "../../components/ui/card";
import { Button } from "../../components/ui/button";
import { LoadingButton } from "../../components/ui/loading-button";
import { Input } from "../../components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "../../components/ui/tabs";
import {
  fetchAllFilteredBookings,
  fetchBookingChain,
  useAdminCreateBooking,
  useAssignBike,
  usePaginatedBookings,
  useRecordPayment,
  useUpdateBooking,
  useUpdateBookingStatus,
} from "../../hooks/useBooking";
import { useBikes } from "../../hooks/useBikes";
import { useActiveAreas } from "../../hooks/useAreas";
import { useCreateCustomer, useUpdateCustomer } from "../../hooks/useCustomer";
import { useAuth } from "../../lib/AuthProvider";
import { useAdminArea } from "../../lib/AreaContext";
import { getBookingFinancials } from "../../lib/bookingFinancials";
import { API_BASE_URL } from "../../config/api";
import BookingCard from "../../components/admin/bookings/BookingCard";
import BookingFormModal from "../../components/admin/bookings/BookingFormModal";
import { checkEsignStatus } from "../../hooks/useSignCare";
import {
  AssignBikeDialog,
  CollectPaymentDialog,
  CompleteRideDialog,
  ExtendRentalDialog,
  ExtensionHistoryDialog,
  StartRideDialog,
} from "../../components/admin/bookings/BookingActionModals";

const BOOKINGS_PER_PAGE = 20;

export default function Bookings() {
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const [restoredKycRequestId, setRestoredKycRequestId] = useState(null);
  const { user, role } = useAuth();
  const { selectedAreaIds } = useAdminArea();

  const isAdminOnly =
    (user?.role === "admin" ||
      user?.role === "super_admin" ||
      role === "admin" ||
      role === "super_admin") &&
    user?.role !== "staff" &&
    user?.role !== "manager";

  // List filters & pagination
  const [activeTab, setActiveTab] = useState("all");
  const [paymentFilter, setPaymentFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);

  // Expanded card & modal state
  const [expandedBookingId, setExpandedBookingId] = useState(null);
  const [formModalState, setFormModalState] = useState({
    mode: null, // "create" | "edit" | null
    booking: null,
  });
  const [startRideBookingId, setStartRideBookingId] = useState(null);
  const [completionBooking, setCompletionBooking] = useState(null);
  const [collectPaymentState, setCollectPaymentState] = useState({
    booking: null,
    amount: 0,
  });
  const [assignDialogBooking, setAssignDialogBooking] = useState(null);
  const [extendDialogBooking, setExtendDialogBooking] = useState(null);
  const [selectedExtensionChain, setSelectedExtensionChain] = useState(null);
  const [previewImage, setPreviewImage] = useState(null);

  // Action loading states
  const [actionLoadingKey, setActionLoadingKey] = useState(null);
  const [isExporting, setIsExporting] = useState(false);

  // Direct image invoice download state
  const [downloadingBooking, setDownloadingBooking] = useState(null);
  const [isGeneratingBill, setIsGeneratingBill] = useState(false);
  const [fetchingBillId, setFetchingBillId] = useState(null);

  // Debounce search input (250ms)
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery);
    }, 250);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Reset to page 1 when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [activeTab, debouncedSearch, paymentFilter]);

  // Server-side paginated bookings query (keeps previous page visible during tab/page switches)
  const {
    data: paginatedData,
    isLoading,
    isFetching,
  } = usePaginatedBookings(
    {
      page: currentPage,
      limit: BOOKINGS_PER_PAGE,
      status: activeTab,
      search: debouncedSearch.trim(),
      paymentFilter,
    },
    { staleTime: 1000 * 60 * 2 }
  );

  const bookings = useMemo(
    () => paginatedData?.bookings || [],
    [paginatedData]
  );
  const totalCount = paginatedData?.totalCount ?? bookings.length;
  const totalPages = paginatedData?.totalPages ?? 1;
  const pendingDuesCount = paginatedData?.pendingDuesCount ?? 0;

  const { data: bikes } = useBikes({}, { staleTime: 1000 * 60 * 5 });
  const { data: areas } = useActiveAreas({ staleTime: 1000 * 60 * 10 });

  // Mutations
  const updateStatus = useUpdateBookingStatus();
  const updateBooking = useUpdateBooking();
  const adminCreateMutation = useAdminCreateBooking();
  const assignBikeMutation = useAssignBike();
  const recordPaymentMutation = useRecordPayment();
  const createCustomerMutation = useCreateCustomer();
  const updateCustomerMutation = useUpdateCustomer();

  const extendBookingMutation = useMutation({
    mutationFn: async ({ id, data }) => {
      const res = await axios.patch(`${API_BASE_URL}/bookings/${id}/extend`, data);
      return res.data;
    },
    onSuccess: () => {
      toast.success("Rental extended successfully");
      queryClient.invalidateQueries({ queryKey: ["bookings"] });
      queryClient.invalidateQueries({ queryKey: ["bookings-paginated"] });
      setExtendDialogBooking(null);
    },
    onError: (error) => {
      toast.error(
        error.response?.data?.message ||
          JSON.stringify(error.response?.data) ||
          "Failed to extend rental"
      );
    },
  });

  // Lookup maps for O(1) resolution inside card render
  const bikeMap = useMemo(() => {
    const map = new Map();
    (bikes || []).forEach((b) => map.set(String(b._id), b));
    return map;
  }, [bikes]);

  const areaMap = useMemo(() => {
    const map = new Map();
    (areas || []).forEach((a) => map.set(String(a._id), a.name));
    return map;
  }, [areas]);

  const getBookingAreaName = useCallback(
    (booking) => {
      if (!booking) return null;
      if (booking.area_id?.name) return booking.area_id.name;
      const snapAreaId =
        typeof booking.area_id === "string" ? booking.area_id : booking.area_id?._id;
      if (snapAreaId && areaMap.has(String(snapAreaId))) {
        return areaMap.get(String(snapAreaId));
      }
      if (booking.bikes?.area_id?.name) return booking.bikes.area_id.name;
      if (booking.bike_id?.area_id?.name) return booking.bike_id.area_id.name;
      if (booking.cluster_id?.area_id?.name)
        return booking.cluster_id.area_id.name;
      const bId = booking.bike_id?._id || booking.bike_id;
      if (bId) {
        const matchBike = bikeMap.get(String(bId));
        if (matchBike?.area_id?.name) return matchBike.area_id.name;
        const aId = matchBike?.area_id?._id || matchBike?.area_id;
        if (aId && areaMap.has(String(aId))) return areaMap.get(String(aId));
      }
      if (booking.customer_location && booking.customer_location.trim() !== "") {
        return booking.customer_location;
      }
      return null;
    },
    [bikeMap, areaMap]
  );

  // Sync URL ?search=, ?kyc_return=1, ?esign_return=1 query params
  useEffect(() => {
    const kycReturn = searchParams.get("kyc_return");
    const reqId = searchParams.get("request_id");
    if (kycReturn === "1" && reqId) {
      setRestoredKycRequestId(reqId);
      setFormModalState({ mode: "create", booking: null });
      const next = new URLSearchParams(searchParams);
      next.delete("kyc_return");
      next.delete("request_id");
      next.delete("customer_id");
      setSearchParams(next, { replace: true });
      return;
    }

    const esignReturn = searchParams.get("esign_return");
    const esignBookingId = searchParams.get("booking_id");
    if (esignReturn === "1" && esignBookingId) {
      const next = new URLSearchParams(searchParams);
      next.delete("esign_return");
      next.delete("booking_id");
      setSearchParams(next, { replace: true });

      setExpandedBookingId(esignBookingId);
      setStartRideBookingId(esignBookingId);
      checkEsignStatus(esignBookingId, true)
        .then((res) => {
          queryClient.invalidateQueries({ queryKey: ["bookings"] });
          queryClient.invalidateQueries({ queryKey: ["bookings-paginated"] });
          queryClient.invalidateQueries({ queryKey: ["customers"] });
          if (res?.esign?.status === "completed") {
            toast.success("Rental Agreement eSign completed!");
          }
        })
        .catch(() => {});
      return;
    }

    const searchVal = searchParams.get("search");
    if (searchVal) {
      setSearchQuery(searchVal);
      setDebouncedSearch(searchVal);
      const matched = bookings.find(
        (b) =>
          b._id === searchVal ||
          b._id?.toLowerCase().includes(searchVal.toLowerCase())
      );
      if (matched) {
        setExpandedBookingId(matched._id);
      }
    }
  }, [searchParams, bookings, queryClient, setSearchParams]);

  // Precompute financials + booking lookup map + extension chains once per page load (O(N))
  const bookingsWithFinancials = useMemo(
    () =>
      bookings.map((booking) => ({
        ...booking,
        _financials: getBookingFinancials(booking),
      })),
    [bookings]
  );

  const bookingByIdMap = useMemo(() => {
    const map = new Map();
    bookingsWithFinancials.forEach((b) => map.set(String(b._id), b));
    return map;
  }, [bookingsWithFinancials]);

  const extensionChainsMap = useMemo(() => {
    const chainsById = new Map();
    if (!bookingsWithFinancials.length) return chainsById;

    // Group siblings by rootId once
    const byRoot = new Map();
    for (const b of bookingsWithFinancials) {
      let rootId = null;
      if (b.deposit_held_in) {
        rootId = String(b.deposit_held_in?._id || b.deposit_held_in);
      } else if (!b.is_extension && !b.parent_booking_id) {
        rootId = String(b._id);
      } else if (b.parent_booking_id) {
        rootId = String(b.parent_booking_id?._id || b.parent_booking_id);
      }
      if (!rootId) rootId = String(b._id);
      if (!byRoot.has(rootId)) byRoot.set(rootId, new Map());
      byRoot.get(rootId).set(String(b._id), b);
    }

    for (const b of bookingsWithFinancials) {
      if (
        !b.is_extension &&
        !b.has_extension &&
        !b.parent_booking_id &&
        !b.extension_booking_id
      ) {
        continue;
      }

      const chainMap = new Map();
      chainMap.set(String(b._id), b);

      let rootId = b.deposit_held_in
        ? String(b.deposit_held_in?._id || b.deposit_held_in)
        : null;

      if (
        typeof b.deposit_held_in === "object" &&
        b.deposit_held_in?._id
      ) {
        chainMap.set(String(b.deposit_held_in._id), b.deposit_held_in);
      }

      // Traverse upward via populated parent_booking_id or map
      let currUp = b;
      const visitedUp = new Set([String(b._id)]);
      while (currUp && (currUp.is_extension || currUp.parent_booking_id)) {
        const parentId = String(
          currUp.parent_booking_id?._id || currUp.parent_booking_id || ""
        );
        if (!parentId || visitedUp.has(parentId)) break;
        visitedUp.add(parentId);
        const parentDoc =
          bookingByIdMap.get(parentId) ||
          (typeof currUp.parent_booking_id === "object" &&
          currUp.parent_booking_id?._id
            ? currUp.parent_booking_id
            : null);
        if (parentDoc) {
          chainMap.set(parentId, parentDoc);
          if (!rootId && parentDoc.deposit_held_in) {
            rootId = String(
              parentDoc.deposit_held_in?._id || parentDoc.deposit_held_in
            );
          }
          currUp = parentDoc;
        } else {
          if (!rootId) rootId = parentId;
          break;
        }
      }

      if (!rootId && currUp && !currUp.is_extension && !currUp.parent_booking_id) {
        rootId = String(currUp._id);
      }
      if (!rootId) rootId = String(b._id);

      const rootDoc = bookingByIdMap.get(rootId);
      if (rootDoc) chainMap.set(rootId, rootDoc);

      const siblings = byRoot.get(rootId);
      if (siblings) {
        siblings.forEach((doc, id) => chainMap.set(id, doc));
      }

      // Traverse downward via populated extension_booking_id
      let currDown = chainMap.get(rootId) || currUp || b;
      const visitedDown = new Set();
      while (currDown && (currDown.has_extension || currDown.extension_booking_id)) {
        const childId = String(
          currDown.extension_booking_id?._id ||
            currDown.extension_booking_id ||
            ""
        );
        if (!childId || visitedDown.has(childId)) break;
        visitedDown.add(childId);
        const childDoc =
          bookingByIdMap.get(childId) ||
          (typeof currDown.extension_booking_id === "object" &&
          currDown.extension_booking_id?._id
            ? currDown.extension_booking_id
            : null);
        if (childDoc) {
          chainMap.set(childId, childDoc);
          currDown = childDoc;
        } else {
          break;
        }
      }

      const sorted = Array.from(chainMap.values()).sort(
        (x, y) => new Date(x.start_datetime) - new Date(y.start_datetime)
      );
      chainsById.set(String(b._id), sorted);
    }

    return chainsById;
  }, [bookingsWithFinancials, bookingByIdMap]);

  // Direct hidden iframe invoice generation
  useEffect(() => {
    if (!downloadingBooking) return;

    const generateDirectImage = async () => {
      setIsGeneratingBill(true);
      const element = document.getElementById("direct-bill-hidden-node");
      if (!element) {
        setDownloadingBooking(null);
        setIsGeneratingBill(false);
        return;
      }

      let iframe = null;
      try {
        const { default: html2canvas } = await import("html2canvas");

        iframe = document.createElement("iframe");
        iframe.style.position = "absolute";
        iframe.style.top = "-9999px";
        iframe.style.left = "-9999px";
        iframe.style.width = "500px";
        iframe.style.visibility = "hidden";
        document.body.appendChild(iframe);

        const doc = iframe.contentDocument || iframe.contentWindow.document;
        const styles = document.querySelectorAll("style, link[rel='stylesheet']");
        styles.forEach((style) => {
          doc.head.appendChild(style.cloneNode(true));
        });

        const clonedElement = element.cloneNode(true);
        clonedElement.style.position = "static";
        clonedElement.style.margin = "0";
        doc.body.appendChild(clonedElement);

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

        const canvas = await html2canvas(clonedElement, {
          scale: 2,
          useCORS: true,
          logging: false,
          backgroundColor: "#ffffff",
          onclone: (clonedDoc) => {
            const receipt = clonedDoc.getElementById("direct-bill-hidden-node");
            if (!receipt) return;
            receipt.style.backgroundColor = "white";
            receipt.style.color = "black";
            receipt.style.borderRadius = "0px";
            receipt.style.border = "none";
            receipt.style.boxShadow = "none";

            const webHeader = clonedDoc.querySelector(".gradient-sunset-direct");
            if (webHeader) webHeader.style.display = "none";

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

            const allText = clonedDoc.querySelectorAll("p, span, h1, h2, h4, div");
            allText.forEach((text) => {
              text.style.color = "black";
              text.style.borderColor = "black";
            });

            const amountBox = clonedDoc.querySelector(".amount-box-direct");
            if (amountBox) {
              amountBox.style.backgroundColor = "white";
              amountBox.style.border = "2px solid black";
              amountBox.style.borderRadius = "0px";
              amountBox.style.padding = "2rem";
            }

            const instructions = clonedDoc.querySelector(".instructions-direct");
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
        if (iframe && iframe.parentNode) {
          iframe.parentNode.removeChild(iframe);
        }
        setDownloadingBooking(null);
        setIsGeneratingBill(false);
        setFetchingBillId(null);
      }
    };

    const latencyTimeout = setTimeout(generateDirectImage, 150);
    return () => clearTimeout(latencyTimeout);
  }, [downloadingBooking]);

  // Handlers wrapped in useCallback to preserve BookingCard memoization
  const handleToggleExpand = useCallback((id) => {
    setExpandedBookingId((prev) => (prev === id ? null : id));
  }, []);

  const handleClearSearch = useCallback(() => {
    setSearchQuery("");
    setDebouncedSearch("");
    setActiveTab("all");
  }, []);

  const handleBillClick = useCallback((booking) => {
    setFetchingBillId(booking._id);
    setIsGeneratingBill(true);
    setDownloadingBooking(booking);
  }, []);

  const handleTripBillClick = useCallback(
    async (booking) => {
      setFetchingBillId(`trip:${booking._id}`);
      setIsGeneratingBill(true);

      const parentId =
        booking.parent_booking_id?._id || booking.parent_booking_id;
      const childId =
        booking.extension_booking_id?._id || booking.extension_booking_id;
      let parent =
        typeof booking.parent_booking_id === "object" &&
        booking.parent_booking_id?.start_datetime
          ? booking.parent_booking_id
          : parentId
            ? bookingByIdMap.get(String(parentId))
            : null;
      let child =
        typeof booking.extension_booking_id === "object" &&
        booking.extension_booking_id?.end_datetime
          ? booking.extension_booking_id
          : childId
            ? bookingByIdMap.get(String(childId))
            : null;

      if ((parentId && !parent) || (childId && !child)) {
        try {
          const fullChain = await fetchBookingChain(booking._id);
          if (fullChain.length > 0) {
            const first = fullChain[0];
            const last = fullChain[fullChain.length - 1];
            const totalSum = fullChain.reduce(
              (acc, leg) => acc + (Number(leg.total_amount) || 0),
              0
            );
            setDownloadingBooking({
              ...booking,
              start_datetime: first.start_datetime,
              end_datetime: last.end_datetime,
              total_amount: totalSum,
              deposit_amount: first.deposit_amount || 0,
            });
            return;
          }
        } catch {
          // fallback to current booking
        }
      }

      let consolidated = { ...booking };
      if (parent) {
        consolidated = {
          ...booking,
          start_datetime: parent.start_datetime,
          total_amount:
            (Number(parent.total_amount) || 0) +
            (Number(booking.total_amount) || 0),
          deposit_amount: parent.deposit_amount || 0,
        };
      } else if (child) {
        consolidated = {
          ...booking,
          end_datetime: child.end_datetime,
          total_amount:
            (Number(booking.total_amount) || 0) +
            (Number(child.total_amount) || 0),
        };
      }
      setDownloadingBooking(consolidated);
    },
    [bookingByIdMap]
  );

  const handleOpenExtensionChain = useCallback(async (booking, localChain) => {
    setSelectedExtensionChain(localChain?.length ? localChain : [booking]);
    try {
      const fullChain = await fetchBookingChain(booking._id);
      if (Array.isArray(fullChain) && fullChain.length > 0) {
        setSelectedExtensionChain(fullChain);
      }
    } catch {
      // keep localChain if offline
    }
  }, []);

  const handleEditBooking = useCallback(
    (booking) => {
      if (booking.status === "completed" && !isAdminOnly) {
        toast.error("Access denied: Only admins can edit completed bookings");
        return;
      }
      setFormModalState({ mode: "edit", booking });
    },
    [isAdminOnly]
  );

  const handleOpenExtend = useCallback(
    async (booking) => {
      if (
        (booking.has_extension || booking.status === "extended") &&
        booking.extension_booking_id
      ) {
        const childId =
          booking.extension_booking_id?._id || booking.extension_booking_id;
        let child =
          (typeof booking.extension_booking_id === "object" &&
            booking.extension_booking_id?._id &&
            booking.extension_booking_id) ||
          bookingByIdMap.get(String(childId));
        if (!child) {
          try {
            const chain = await fetchBookingChain(booking._id);
            child = chain.find((b) => b.status === "active");
          } catch {
            // ignore
          }
        }
        if (child && child.status === "active") {
          toast.info("Targeting active extension booking");
          booking = child;
        }
      }
      setExtendDialogBooking(booking);
    },
    [bookingByIdMap]
  );

  const handleStatusUpdate = useCallback(
    async (bookingId, newStatus) => {
      if (newStatus === "active") {
        setStartRideBookingId(bookingId);
        return;
      }
      if (newStatus === "completed") {
        const target = bookingByIdMap.get(String(bookingId));
        if (target) setCompletionBooking(target);
        return;
      }
      const key = `${newStatus}:${bookingId}`;
      try {
        setActionLoadingKey(key);
        await updateStatus.mutateAsync({ id: bookingId, status: newStatus });
      } finally {
        setActionLoadingKey(null);
      }
    },
    [bookingByIdMap, updateStatus]
  );

  const handleMarkPaid = useCallback(
    async (bookingId) => {
      const key = `paid:${bookingId}`;
      try {
        setActionLoadingKey(key);
        await updateBooking.mutateAsync({
          id: bookingId,
          data: { payment_status: "paid" },
        });
        toast.success("Payment marked as paid");
      } finally {
        setActionLoadingKey(null);
      }
    },
    [updateBooking]
  );

  const handleCollectPayment = useCallback((booking, amount) => {
    setCollectPaymentState({ booking, amount });
  }, []);

  const handleAssignBikeOpen = useCallback((booking) => {
    setAssignDialogBooking(booking);
  }, []);

  const handleExport = async () => {
    if (isExporting) return;
    try {
      setIsExporting(true);
      const exportSource = await fetchAllFilteredBookings({
        status: activeTab,
        search: debouncedSearch.trim(),
        paymentFilter,
      });

      if (!exportSource || exportSource.length === 0) {
        toast.error("No data to export");
        return;
      }

      const [{ utils, write }, { saveAs }] = await Promise.all([
        import("xlsx"),
        import("file-saver"),
      ]);

      const istFmt = new Intl.DateTimeFormat("en-IN", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      });
      const formatIstDate = (dt) => {
        if (!dt) return "";
        const parsed = new Date(dt);
        return isNaN(parsed.getTime()) ? "" : istFmt.format(parsed);
      };

      const exportData = exportSource.map((b) => {
        const fin = getBookingFinancials(b);
        const targetBikeId = b.bike_id?._id || b.bike_id;
        const matchingBike = bikeMap.get(String(targetBikeId));
        const bikeOwner =
          matchingBike?.bike_owner || b.bikes?.bike_owner || "";
        const bikeName =
          (
            b.bikes?.bike_name ||
            b.bikes?.model ||
            matchingBike?.bike_name ||
            matchingBike?.model ||
            b.vehicle_make_model ||
            b.cluster_id?.name ||
            ""
          )
            .replace(/^undefined\s*/i, "")
            .trim();
        const bikeAreaId = matchingBike?.area_id?._id || matchingBike?.area_id;
        const bookingSnapAreaId = b.area_id?._id || b.area_id;
        const hubArea =
          b.area_id?.name ||
          (bookingSnapAreaId ? areaMap.get(String(bookingSnapAreaId)) : "") ||
          b.bikes?.area_id?.name ||
          b.bike_id?.area_id?.name ||
          b.cluster_id?.area_id?.name ||
          matchingBike?.area_id?.name ||
          (bikeAreaId ? areaMap.get(String(bikeAreaId)) : "") ||
          "";

        const effectiveDeposit =
          (b.deposit_amount || 0) > 0
            ? b.deposit_amount
            : b.deposit_held_in?.deposit_amount ||
              b.parent_booking_id?.deposit_amount ||
              0;
        const deductions =
          (Number(b.fuel_amount) || 0) +
          (Number(b.extra_hours) || 0) +
          (Number(b.penalty_amount) || 0) +
          (Number(b.challan_amount) || 0) +
          (Number(b.damage_cost) || 0);
        const depositRefundAmount =
          b.deposit_refund_amount !== undefined &&
          b.deposit_refund_amount !== null
            ? Number(b.deposit_refund_amount)
            : b.status === "completed"
              ? Math.max(0, effectiveDeposit - deductions)
              : "";

        return {
          Booking_ID: b._id,
          Created_At: formatIstDate(b.createdAt),
          Customer_Name: b.customer_name || b.customers?.name || "",
          Phone: b.contact_number || b.customers?.phone || "",
          Email: b.customer_email || b.customers?.email || "",
          Customer_Location: b.customer_location || "",
          Hub_Area: hubArea,
          Bike: bikeName,
          Number_Plate: b.bikes?.number_plate || matchingBike?.number_plate || "",
          Owner: bikeOwner,
          Start_Date: formatIstDate(b.start_datetime),
          End_Date: formatIstDate(b.end_datetime),
          Activated_At: formatIstDate(b.activated_at),
          Completed_At: formatIstDate(b.completed_at),
          Status: b.status || "",
          Rental_Type: b.rental_type || "",
          Is_Extension: b.is_extension ? "Yes" : "No",
          Parent_Booking_ID: b.parent_booking_id?._id || b.parent_booking_id || "",
          Total_Amount: b.total_amount ?? 0,
          Extended_Amount: b.extended_amount || 0,
          Pickup_Drop_Charges: b.pickup_drop_charges || 0,
          Total_Due: fin.totalDue ?? b.total_amount ?? 0,
          Paid_Amount: fin.paidAmount ?? b.paid_amount ?? 0,
          Pending_Amount: fin.pendingAmount ?? b.pending_amount ?? 0,
          Payment_Status: b.payment_status || "",
          Payment_Method:
            Array.isArray(b.payments) && b.payments.length > 1
              ? b.payments
                  .map((p) => `${p.payment_method}: ₹${p.amount}`)
                  .join(" + ")
              : b.payment_method || "",
          Payment_Breakdown:
            Array.isArray(b.payments) && b.payments.length > 0
              ? b.payments
                  .map((p) => `${p.payment_method} ₹${p.amount}`)
                  .join(", ")
              : b.payment_method
                ? `${b.payment_method} ₹${fin.paidAmount ?? b.paid_amount ?? 0}`
                : "",
          Payment_Order_ID: b.payment_order_id || "",
          Fuel_Quantity: b.fuel_quantity ?? "",
          Fuel_Out: b.fuel_out_liters ?? "",
          Fuel_In: b.fuel_in_liters ?? "",
          KM_In: b.km_in ?? "",
          KM_Out: b.km_out ?? "",
          KM_Driven:
            b.km_in !== undefined &&
            b.km_in !== null &&
            b.km_out !== undefined &&
            b.km_out !== null &&
            b.km_out >= b.km_in
              ? b.km_out - b.km_in
              : "",
          Fuel_Amount: b.fuel_amount || 0,
          Extra_Hours: b.extra_hours || 0,
          Penalty: b.penalty_amount || 0,
          Challan: b.challan_amount || 0,
          Damage: b.damage_cost || 0,
          Deposit: effectiveDeposit,
          Deposit_Deductions: deductions,
          Deposit_Refund_Amount: depositRefundAmount,
          Deposit_Return_Method: b.deposit_return_method || "",
          Deposit_Return_Screenshot:
            b.deposit_return_screenshot || b.payment_screenshot || "",
          Reference_Partner_Share: b.reference_partner_share || 0,
          Provider_Partner_Share: b.provider_partner_share || 0,
          Source: b.booking_source || "",
          Lead_Source: b.lead_source || "",
          Source_Name: b.source_name || "",
          Account_Manager: b.account_manager || "",
          Notes: b.notes || "",
          Remarks: b.remarks || "",
        };
      });

      const worksheet = utils.json_to_sheet(exportData);
      if (exportData.length > 0) {
        const headers = Object.keys(exportData[0]);
        worksheet["!cols"] = headers.map((h) => {
          const maxCellLen = exportData.reduce((max, row) => {
            const valLen = row[h] !== undefined && row[h] !== null ? String(row[h]).length : 0;
            return Math.max(max, valLen);
          }, h.length);
          return { wch: Math.min(48, Math.max(12, maxCellLen + 2)) };
        });
      }
      const workbook = utils.book_new();
      utils.book_append_sheet(workbook, worksheet, "Bookings");

      const excelBuffer = write(workbook, {
        bookType: "xlsx",
        type: "array",
      });
      const fileData = new Blob([excelBuffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      saveAs(fileData, `Bookings_${Date.now()}.xlsx`);
      toast.success(`Exported ${exportData.length} bookings`);
    } catch (err) {
      console.error("Export failed:", err);
      toast.error("Failed to export bookings");
    } finally {
      setIsExporting(false);
    }
  };

  const isMultiArea = Boolean(selectedAreaIds && selectedAreaIds.length > 1);

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Bookings</h1>
          <p className="text-muted-foreground">Manage rental bookings</p>
        </div>

        <div className="flex gap-2">
          <LoadingButton
            variant="outline"
            loading={isExporting}
            loadingText="Exporting..."
            onClick={handleExport}
          >
            <Download className="w-4 h-4 mr-2" />
            Export
          </LoadingButton>

          <Button
            className="gradient-sunset text-primary-foreground"
            onClick={() => setFormModalState({ mode: "create", booking: null })}
          >
            <Plus className="w-4 h-4 mr-2" /> New Booking
          </Button>
        </div>
      </div>

      {/* Create / Edit Booking Modal */}
      <BookingFormModal
        mode={formModalState.mode}
        open={Boolean(formModalState.mode)}
        booking={formModalState.booking}
        bikes={bikes}
        isAdminOnly={isAdminOnly}
        createCustomerMutation={createCustomerMutation}
        updateCustomerMutation={updateCustomerMutation}
        adminCreateMutation={adminCreateMutation}
        updateBookingMutation={updateBooking}
        restoredKycRequestId={restoredKycRequestId}
        onClearRestoredKyc={() => setRestoredKycRequestId(null)}
        onClose={() => {
          setRestoredKycRequestId(null);
          setFormModalState({ mode: null, booking: null });
        }}
      />

      {/* Action Modals */}
      <StartRideDialog
        bookingId={startRideBookingId}
        booking={
          startRideBookingId
            ? bookingByIdMap.get(String(startRideBookingId)) || null
            : null
        }
        updateBookingMutation={updateBooking}
        onClose={() => setStartRideBookingId(null)}
      />

      <CompleteRideDialog
        booking={completionBooking}
        updateBookingMutation={updateBooking}
        onClose={() => setCompletionBooking(null)}
      />

      <CollectPaymentDialog
        booking={collectPaymentState.booking}
        initialAmount={collectPaymentState.amount}
        recordPaymentMutation={recordPaymentMutation}
        onClose={() => setCollectPaymentState({ booking: null, amount: 0 })}
      />

      <AssignBikeDialog
        booking={assignDialogBooking}
        bikes={bikes}
        assignBikeMutation={assignBikeMutation}
        onClose={() => setAssignDialogBooking(null)}
      />

      <ExtensionHistoryDialog
        chain={selectedExtensionChain}
        isGeneratingBill={isGeneratingBill}
        onTripBillClick={handleTripBillClick}
        onViewCard={(snippet) => {
          setSearchQuery(snippet);
          setDebouncedSearch(snippet);
          setActiveTab("all");
          setSelectedExtensionChain(null);
        }}
        onClose={() => setSelectedExtensionChain(null)}
      />

      <ExtendRentalDialog
        extendBookingTarget={extendDialogBooking}
        extendMutation={extendBookingMutation}
        onClose={() => setExtendDialogBooking(null)}
      />

      {/* Search, Payment Filter & Tabs */}
      <div className="flex flex-col gap-4">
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

          <div className="flex items-center gap-2 self-start sm:self-auto overflow-x-auto">
            {pendingDuesCount > 0 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  setPaymentFilter(
                    paymentFilter === "pending_due" ? "all" : "pending_due"
                  )
                }
                className={`h-9 px-3 text-xs font-semibold rounded-xl border transition-all flex items-center gap-1.5 cursor-pointer shrink-0 ${
                  paymentFilter === "pending_due"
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
                <SelectItem value="pending_due">
                  Pending Due ({pendingDuesCount})
                </SelectItem>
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

      {/* Bookings List */}
      {isLoading && !paginatedData ? (
        <div className="space-y-4">
          {[...Array(5)].map((_, i) => (
            <Card key={i} className="animate-pulse">
              <CardContent className="p-6">
                <div className="h-24 bg-muted rounded" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <div
          className={`space-y-3 transition-opacity duration-150 ${
            isFetching ? "opacity-80" : "opacity-100"
          }`}
        >
          {bookingsWithFinancials.map((booking) => (
            <BookingCard
              key={booking._id}
              booking={booking}
              areaName={getBookingAreaName(booking)}
              isMultiArea={isMultiArea}
              extensionChain={extensionChainsMap.get(String(booking._id))}
              isExpanded={expandedBookingId === booking._id}
              isAdminOnly={isAdminOnly}
              actionLoadingKey={actionLoadingKey}
              isGeneratingBill={isGeneratingBill}
              fetchingBillId={fetchingBillId}
              debouncedSearch={debouncedSearch}
              onToggleExpand={handleToggleExpand}
              onClearSearch={handleClearSearch}
              onOpenExtensionChain={handleOpenExtensionChain}
              onBillClick={handleBillClick}
              onTripBillClick={handleTripBillClick}
              onEditBooking={handleEditBooking}
              onOpenExtend={handleOpenExtend}
              onMarkPaid={handleMarkPaid}
              onStatusUpdate={handleStatusUpdate}
              onCollectPayment={handleCollectPayment}
              onAssignBike={handleAssignBikeOpen}
              onPreviewImage={setPreviewImage}
            />
          ))}

          {previewImage && (
            <div
              className="fixed inset-0 bg-black/80 flex items-center justify-center z-50"
              onClick={() => setPreviewImage(null)}
            >
              {typeof previewImage === "object" && previewImage?.endpointPath ? (
                <AuthenticatedImage
                  endpointPath={previewImage.endpointPath}
                  alt={previewImage.alt || "Preview"}
                  className="max-h-[90vh] max-w-[90vw] rounded-lg shadow-lg"
                />
              ) : (
                <img
                  src={previewImage}
                  alt="Preview"
                  className="max-h-[90vh] max-w-[90vw] rounded-lg shadow-lg"
                />
              )}
            </div>
          )}

          {bookingsWithFinancials.length === 0 && (
            <div className="text-center py-16">
              <Calendar className="w-16 h-16 text-muted-foreground mx-auto mb-4 opacity-50" />
              <p className="text-muted-foreground text-lg">No bookings found</p>
              <p className="text-sm text-muted-foreground mt-1">
                Try adjusting your search or filters
              </p>
            </div>
          )}

          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-border/60 pt-4 px-1 bg-background/50 rounded-lg p-2">
              <p className="text-sm text-muted-foreground">
                Showing {(currentPage - 1) * BOOKINGS_PER_PAGE + 1}–
                {Math.min(currentPage * BOOKINGS_PER_PAGE, totalCount)} of{" "}
                {totalCount} bookings
              </p>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={currentPage === 1 || isFetching}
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
                  disabled={currentPage === totalPages || isFetching}
                  onClick={() =>
                    setCurrentPage((p) => Math.min(p + 1, totalPages))
                  }
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Off-Screen Invoice Render Layer */}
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
            const matchingBike = bikeMap.get(String(targetBikeId));
            const rentalBikeModel =
              matchingBike?.model ||
              downloadingBooking.bike_id?.model ||
              downloadingBooking.cluster_id?.name ||
              "Scooter";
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
                    <div className="flex justify-between items-start text-sm">
                      <span className="text-black">Rental Period</span>
                      <div className="text-right text-black">
                        <p className="font-bold">
                          {downloadingBooking.start_datetime
                            ? new Date(
                                downloadingBooking.start_datetime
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
                                downloadingBooking.end_datetime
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
                          ₹
                          {getBookingFinancials(
                            downloadingBooking
                          ).totalDue.toLocaleString()}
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

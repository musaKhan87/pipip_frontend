import { useEffect, useMemo, useRef, useState } from "react";
import { format } from "date-fns";
import {
  AlertCircle,
  CheckCircle,
  CheckCircle2,
  Plus,
  Search,
  Upload,
  X,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "../../ui/dialog";
import { ScrollArea } from "../../ui/scroll-area";
import { Button } from "../../ui/button";
import { LoadingButton } from "../../ui/loading-button";
import { Input } from "../../ui/input";
import { Label } from "../../ui/label";
import { Textarea } from "../../ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../ui/select";
import { useBikeAvailability } from "../../../hooks/useBikeAvailability";
import { useCustomers } from "../../../hooks/useCustomer";
import {
  compressImageFile,
  emptyFormData,
  toLocalISO,
} from "./bookingConstants";

function RequiredLabel({ children, required = true, className = "" }) {
  return (
    <Label className={className}>
      {children}
      {required && <span className="text-red-500 ml-0.5">*</span>}
    </Label>
  );
}

export default function BookingFormModal({
  mode, // "create" | "edit" | null
  open,
  booking,
  bikes,
  isAdminOnly,
  createCustomerMutation,
  updateCustomerMutation,
  adminCreateMutation,
  updateBookingMutation,
  onClose,
}) {
  const isEdit = mode === "edit";
  const isCompletedAdminEdit =
    isEdit && booking?.status === "completed" && isAdminOnly;

  const [data, setData] = useState(emptyFormData);
  const [bikeSearch, setBikeSearch] = useState("");
  const [customerSearch, setCustomerSearch] = useState("");
  const [debouncedCustomerSearch, setDebouncedCustomerSearch] = useState("");
  const [hasEditedFields, setHasEditedFields] = useState(false);
  const [originalBookingData, setOriginalBookingData] = useState(null);

  const [isAvailable, setIsAvailable] = useState(null);
  const [availabilityMessage, setAvailabilityMessage] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formErrors, setFormErrors] = useState({});
  const [selectedCustomerSnapshot, setSelectedCustomerSnapshot] =
    useState(null);

  const clearError = (field) => {
    setFormErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const [aadhaarPreview, setAadhaarPreview] = useState(null);
  const [licensePreview, setLicensePreview] = useState(null);
  const [extraDocFiles, setExtraDocFiles] = useState([]);
  const [extraDocPreviews, setExtraDocPreviews] = useState([]);

  const aadhaarInputRef = useRef(null);
  const licenseInputRef = useRef(null);

  const { checkAvailability } = useBikeAvailability();

  const revokeUrl = (url) => {
    if (url && typeof url === "string" && url.startsWith("blob:")) {
      URL.revokeObjectURL(url);
    }
  };

  // Debounce server-side customer search inside modal
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedCustomerSearch(customerSearch.trim());
    }, 250);
    return () => clearTimeout(timer);
  }, [customerSearch]);

  const { data: customers } = useCustomers(
    { search: debouncedCustomerSearch, limit: 30 },
    { enabled: Boolean(open && !isEdit && !data.is_new_customer) }
  );

  // Initialize form state when modal opens
  useEffect(() => {
    if (!open) {
      setBikeSearch("");
      setCustomerSearch("");
      setDebouncedCustomerSearch("");
      setIsAvailable(null);
      setAvailabilityMessage(null);
      setHasEditedFields(false);
      setOriginalBookingData(null);
      setFormErrors({});
      setSelectedCustomerSnapshot(null);
      setAadhaarPreview((prev) => {
        revokeUrl(prev);
        return null;
      });
      setLicensePreview((prev) => {
        revokeUrl(prev);
        return null;
      });
      setExtraDocPreviews((prev) => {
        prev.forEach(revokeUrl);
        return [];
      });
      setExtraDocFiles([]);
      setData(emptyFormData);
      return;
    }

    if (isEdit && booking) {
      setFormErrors({});
      setSelectedCustomerSnapshot(null);
      const initBikeId = booking.bike_id?._id || booking.bike_id || "";
      const initStart = toLocalISO(booking.start_datetime);
      const initEnd = toLocalISO(booking.end_datetime);

      setOriginalBookingData({
        bike_id: initBikeId,
        start_datetime: initStart,
        end_datetime: initEnd,
      });
      setHasEditedFields(false);
      setData({
        ...emptyFormData,
        bike_id: initBikeId,
        customer_id: booking.customers?._id || booking.customer_id || "",
        start_datetime: initStart,
        end_datetime: initEnd,
        notes: booking.notes || "",
        customer_name: booking.customer_name || booking.customers?.name || "",
        customer_phone: booking.contact_number || booking.customers?.phone || "",
        customer_email: booking.customer_email || booking.customers?.email || "",
        customer_location: booking.customer_location || "",
        is_new_customer: false,
        partner_name: booking.source_name || "",
        lead_source: booking.lead_source || "other",
        source_name: booking.source_name || "",
        rental_type: booking.rental_type || "daily",
        total_amount:
          booking.total_amount !== undefined && booking.total_amount !== null
            ? String(booking.total_amount)
            : "",
        deposit_amount:
          booking.deposit_amount !== undefined && booking.deposit_amount !== null
            ? String(booking.deposit_amount)
            : "",
        pickup_drop_charges:
          booking.pickup_drop_charges !== undefined &&
          booking.pickup_drop_charges !== null
            ? String(booking.pickup_drop_charges)
            : "",
        reference_partner_share: String(booking.reference_partner_share || ""),
        provider_partner_share: String(booking.provider_partner_share || ""),
        fuel_quantity: String(booking.fuel_quantity || ""),
        fuel_out_liters:
          booking.fuel_out_liters !== undefined &&
          booking.fuel_out_liters !== null
            ? String(booking.fuel_out_liters)
            : "",
        fuel_in_liters:
          booking.fuel_in_liters !== undefined &&
          booking.fuel_in_liters !== null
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
          booking.penalty_amount !== undefined &&
          booking.penalty_amount !== null
            ? String(booking.penalty_amount)
            : "",
        challan_amount:
          booking.challan_amount !== undefined &&
          booking.challan_amount !== null
            ? String(booking.challan_amount)
            : "",
        damage_cost:
          booking.damage_cost !== undefined && booking.damage_cost !== null
            ? String(booking.damage_cost)
            : "",
        deposit_return_method: booking.deposit_return_method || "",
        deposit_refund_amount:
          booking.deposit_refund_amount !== undefined &&
          booking.deposit_refund_amount !== null
            ? String(booking.deposit_refund_amount)
            : "",
        account_manager: booking.account_manager || "",
        remarks: booking.remarks || "",
        payment_method: booking.payment_method || "cash",
      });
    } else if (!isEdit) {
      setFormErrors({});
      setSelectedCustomerSnapshot(null);
      setData(emptyFormData);
    }
  }, [open, isEdit, booking]);

  // Debounced + AbortController availability check
  useEffect(() => {
    if (!open) return;

    if (isEdit && !hasEditedFields) {
      setAvailabilityMessage(null);
      setIsAvailable(null);
      return;
    }

    if (!data.bike_id || !data.start_datetime || !data.end_datetime) {
      setAvailabilityMessage(null);
      setIsAvailable(null);
      return;
    }

    const start = new Date(data.start_datetime);
    const end = new Date(data.end_datetime);

    if (isNaN(start.getTime()) || isNaN(end.getTime()) || end <= start) {
      setAvailabilityMessage("⚠️ Return date must be after pickup date");
      setIsAvailable(false);
      return;
    }

    if (
      isEdit &&
      originalBookingData &&
      data.bike_id === originalBookingData.bike_id &&
      data.start_datetime === originalBookingData.start_datetime &&
      data.end_datetime === originalBookingData.end_datetime
    ) {
      setAvailabilityMessage(null);
      setIsAvailable(null);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      const result = await checkAvailability(
        data.bike_id,
        start,
        end,
        false,
        isEdit ? booking?._id : null,
        controller.signal
      );

      if (result?.cancelled || controller.signal.aborted) return;

      if (!result.isAvailable && isEdit && result.bookingId === booking?._id) {
        setAvailabilityMessage(null);
        setIsAvailable(true);
        return;
      }

      if (!result.isAvailable && result.bookedFrom) {
        const fromDate = format(
          new Date(result.bookedFrom),
          "dd/MM/yyyy hh:mm a"
        );
        const toDate = format(new Date(result.bookedTo), "dd/MM/yyyy hh:mm a");
        setAvailabilityMessage(`❌ Already booked: ${fromDate} to ${toDate}`);
        setIsAvailable(false);
      } else if (!result.isAvailable) {
        setAvailabilityMessage(result.message || "❌ Bike not available");
        setIsAvailable(false);
      } else {
        setAvailabilityMessage("✅ Bike is available");
        setIsAvailable(true);
      }
    }, 350);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [
    open,
    isEdit,
    booking?._id,
    data.bike_id,
    data.start_datetime,
    data.end_datetime,
    hasEditedFields,
    originalBookingData,
    checkAvailability,
  ]);

  const availableBikes = useMemo(
    () => (bikes || []).filter((b) => b.status !== "maintenance"),
    [bikes]
  );

  const filteredBikes = useMemo(() => {
    if (!bikeSearch) return availableBikes;
    const q = bikeSearch.toLowerCase();
    return availableBikes.filter(
      (bike) =>
        bike.model?.toLowerCase().includes(q) ||
        bike.number_plate?.toLowerCase().includes(q) ||
        bike.bike_name?.toLowerCase().includes(q)
    );
  }, [availableBikes, bikeSearch]);

  const handleAadhaarChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setData((prev) => ({ ...prev, aadhaar_file: file }));
    clearError("aadhaar_file");
    const nextUrl = URL.createObjectURL(file);
    setAadhaarPreview((prev) => {
      revokeUrl(prev);
      return nextUrl;
    });
  };

  const handleLicenseChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setData((prev) => ({ ...prev, license_file: file }));
    clearError("license_file");
    const nextUrl = URL.createObjectURL(file);
    setLicensePreview((prev) => {
      revokeUrl(prev);
      return nextUrl;
    });
  };

  const handleExtraDocsChange = (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    if (extraDocFiles.length + files.length > 5) {
      toast.error("You can upload a maximum of 5 additional documents");
      return;
    }
    setExtraDocFiles((prev) => [...prev, ...files]);
    const newPreviews = files.map((file) => URL.createObjectURL(file));
    setExtraDocPreviews((prev) => [...prev, ...newPreviews]);
  };

  const removeExtraDoc = (index) => {
    setExtraDocPreviews((prev) => {
      revokeUrl(prev[index]);
      return prev.filter((_, i) => i !== index);
    });
    setExtraDocFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const validateBookingForm = ({ isEditMode = false } = {}) => {
    const errors = {};
    const missingLabels = [];

    if (!data.bike_id) {
      errors.bike_id = "Please select a bike";
      missingLabels.push("Bike");
    }
    if (!data.rental_type) {
      errors.rental_type = "Please select rental type";
      missingLabels.push("Rental Type");
    }
    if (!data.start_datetime) {
      errors.start_datetime = "Start date & time is required";
      missingLabels.push("Start Date/Time");
    }
    if (!data.end_datetime) {
      errors.end_datetime = "End date & time is required";
      missingLabels.push("End Date/Time");
    } else if (data.start_datetime) {
      const start = new Date(data.start_datetime);
      const end = new Date(data.end_datetime);
      if (isNaN(start.getTime()) || isNaN(end.getTime()) || end <= start) {
        errors.end_datetime = "End date/time must be after start date/time";
        missingLabels.push("Valid Return Date/Time");
      }
    }

    const totalAmt = Number(data.total_amount);
    if (
      data.total_amount === "" ||
      data.total_amount === null ||
      data.total_amount === undefined ||
      Number.isNaN(totalAmt) ||
      totalAmt < 0
    ) {
      errors.total_amount = "Please enter a valid rental amount";
      missingLabels.push("Rental Amount");
    }

    if (!data.lead_source) {
      errors.lead_source = "Please select a lead source";
      missingLabels.push("Lead Source");
    }

    if (!isEditMode) {
      if (data.is_new_customer) {
        if (!data.customer_name?.trim()) {
          errors.customer_name = "Customer name is required";
          missingLabels.push("Customer Name");
        }
        const cleanPhone = (data.customer_phone || "").replace(/\D/g, "");
        if (!cleanPhone) {
          errors.customer_phone = "Phone number is required";
          missingLabels.push("Phone Number");
        } else if (cleanPhone.length < 10) {
          errors.customer_phone = "Enter a valid 10-digit phone number";
          missingLabels.push("Valid Phone Number");
        }
        if (!data.aadhaar_file) {
          errors.aadhaar_file = "Aadhaar Card photo is required";
          missingLabels.push("Aadhaar Photo");
        }
        if (!data.license_file) {
          errors.license_file = "License photo is required";
          missingLabels.push("License Photo");
        }
      } else {
        const matchedCustomer =
          customers?.find((c) => c._id === data.customer_id) ||
          (selectedCustomerSnapshot?._id === data.customer_id
            ? selectedCustomerSnapshot
            : null);
        if (!data.customer_id || !matchedCustomer) {
          errors.customer_id = "Please select an existing customer";
          missingLabels.push("Customer");
        }
      }
    } else {
      if (!data.customer_name?.trim()) {
        errors.customer_name = "Customer name is required";
        missingLabels.push("Customer Name");
      }
      if (!data.customer_phone?.trim()) {
        errors.customer_phone = "Phone number is required";
        missingLabels.push("Phone Number");
      }
    }

    setFormErrors(errors);

    const errorValues = Object.values(errors);
    if (errorValues.length > 0) {
      const firstMsg =
        errorValues.length > 1
          ? `Please fill required fields: ${missingLabels.join(", ")}`
          : errorValues[0];
      toast.error(firstMsg);
      requestAnimationFrame(() => {
        const el = document.querySelector('[data-error="true"]');
        el?.scrollIntoView({ behavior: "smooth", block: "center" });
      });
      return false;
    }

    return true;
  };

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    if (!validateBookingForm({ isEditMode: false })) return;

    try {
      setIsSubmitting(true);

      let finalCustomerId = data.customer_id;
      let finalCustomerName = data.customer_name.trim();
      let finalCustomerPhone = data.customer_phone.trim();
      let finalCustomerLocation = data.customer_location;

      if (data.is_new_customer) {
        const [compressedAadhaar, compressedLicense, ...compressedExtras] =
          await Promise.all([
            compressImageFile(data.aadhaar_file),
            compressImageFile(data.license_file),
            ...(extraDocFiles || []).map((f) => compressImageFile(f)),
          ]);

        const customerFormData = new FormData();
        customerFormData.append("name", finalCustomerName);
        customerFormData.append("phone", finalCustomerPhone);
        customerFormData.append("email", data.customer_email || "");
        customerFormData.append("aadhaar_image", compressedAadhaar);
        customerFormData.append("license_image", compressedLicense);
        compressedExtras.forEach((file) => {
          customerFormData.append("extra_documents", file);
        });

        const savedCustomer = await createCustomerMutation.mutateAsync(
          customerFormData
        );
        finalCustomerId = savedCustomer._id;
      } else {
        const selectedCust =
          customers?.find((c) => c._id === data.customer_id) ||
          (selectedCustomerSnapshot?._id === data.customer_id
            ? selectedCustomerSnapshot
            : null);
        if (!selectedCust) {
          toast.error("Please select a customer");
          return;
        }
        finalCustomerId = selectedCust._id;
        finalCustomerName = selectedCust.name;
        finalCustomerPhone = selectedCust.phone;
        finalCustomerLocation = selectedCust.address;
      }

      const bookingData = new FormData();
      const selectedBike = bikes?.find((b) => b._id === data.bike_id);

      bookingData.append("customer_id", finalCustomerId);
      bookingData.append("bike_id", data.bike_id);
      bookingData.append("customer_name", finalCustomerName);
      bookingData.append("contact_number", finalCustomerPhone);
      bookingData.append("customer_location", finalCustomerLocation || "");
      bookingData.append(
        "start_datetime",
        new Date(data.start_datetime).toISOString()
      );
      bookingData.append(
        "end_datetime",
        new Date(data.end_datetime).toISOString()
      );
      bookingData.append(
        "vehicle_make_model",
        selectedBike
          ? (selectedBike.bike_name &&
            selectedBike.model &&
            selectedBike.bike_name !== selectedBike.model
              ? `${selectedBike.bike_name} ${selectedBike.model}`
              : selectedBike.bike_name || selectedBike.model || "Bike"
            )
              .replace(/^undefined\s*/i, "")
              .trim()
          : "Bike"
      );
      bookingData.append("account_manager", data.account_manager || "Admin");
      bookingData.append("rental_type", data.rental_type || "daily");
      bookingData.append("lead_source", data.lead_source || "other");
      bookingData.append("source_name", data.source_name || "Direct");
      bookingData.append("deposit_amount", data.deposit_amount || 0);
      bookingData.append("pickup_drop_charges", data.pickup_drop_charges || 0);
      bookingData.append("total_amount", data.total_amount || 0);

      const baseSplits = Array.isArray(data.payment_splits)
        ? data.payment_splits
        : [];
      const pendingAmt =
        data.paid_amount !== undefined && data.paid_amount !== ""
          ? Number(data.paid_amount) || 0
          : 0;
      const finalSplits = [
        ...baseSplits
          .map((s) => ({
            payment_method: s.payment_method || "cash",
            amount: Number(s.amount) || 0,
          }))
          .filter((s) => s.amount > 0),
        ...(pendingAmt > 0
          ? [
              {
                payment_method: data.payment_method || "cash",
                amount: pendingAmt,
              },
            ]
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
          data.paid_amount !== undefined && data.paid_amount !== ""
            ? data.paid_amount
            : data.total_amount || 0
        );
        bookingData.append("payment_method", data.payment_method || "cash");
      }

      bookingData.append(
        "provider_partner_share",
        data.provider_partner_share || 0
      );
      bookingData.append(
        "reference_partner_share",
        data.reference_partner_share || 0
      );
      bookingData.append("fuel_quantity", data.fuel_quantity || 0);
      bookingData.append("notes", data.notes || "");
      bookingData.append("remarks", data.remarks || "");

      await adminCreateMutation.mutateAsync(bookingData);
      toast.success("Booking created successfully!");
      onClose();
    } catch (err) {
      console.error("Create booking error:", err);
      toast.error(
        err?.response?.data?.message || "Failed to create customer or booking"
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSaveEdit = async () => {
    if (!booking || isSubmitting) return;

    if (booking.status === "completed" && !isAdminOnly) {
      toast.error("Access denied: Only admins can edit completed bookings");
      return;
    }

    if (!validateBookingForm({ isEditMode: true })) return;

    const start = new Date(data.start_datetime);
    const end = new Date(data.end_datetime);

    if (isCompletedAdminEdit) {
      const numericFields = [
        { label: "KM In", val: data.km_in },
        { label: "KM Out", val: data.km_out },
        { label: "Fuel Out (L)", val: data.fuel_out_liters },
        { label: "Fuel In (L)", val: data.fuel_in_liters },
        { label: "Fuel Amount", val: data.fuel_amount },
        { label: "Extra Hours", val: data.extra_hours },
        { label: "Penalty", val: data.penalty_amount },
        { label: "Challan", val: data.challan_amount },
        { label: "Damage Cost", val: data.damage_cost },
        { label: "Deposit Refunded", val: data.deposit_refund_amount },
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
      setIsSubmitting(true);
      const selectedBike = bikes?.find((b) => b._id === data.bike_id);
      const syncedVehicleName = selectedBike
        ? (selectedBike.bike_name || selectedBike.model || "Bike")
            .replace(/^undefined\s*/i, "")
            .trim()
        : undefined;

      await updateBookingMutation.mutateAsync({
        id: booking._id,
        data: {
          bike_id: data.bike_id,
          ...(syncedVehicleName
            ? { vehicle_make_model: syncedVehicleName }
            : {}),
          start_datetime: start.toISOString(),
          end_datetime: end.toISOString(),
          total_amount: Number(data.total_amount),
          customer_name: data.customer_name || undefined,
          contact_number: data.customer_phone || undefined,
          customer_email: data.customer_email || undefined,
          customer_location: data.customer_location || undefined,
          lead_source: data.lead_source,
          source_name: data.source_name || undefined,
          rental_type: data.rental_type,
          deposit_amount: Number(data.deposit_amount) || 0,
          pickup_drop_charges: Number(data.pickup_drop_charges) || 0,
          ...(isCompletedAdminEdit
            ? {
                km_in:
                  data.km_in !== "" &&
                  data.km_in !== undefined &&
                  data.km_in !== null
                    ? Number(data.km_in)
                    : null,
                km_out:
                  data.km_out !== "" &&
                  data.km_out !== undefined &&
                  data.km_out !== null
                    ? Number(data.km_out)
                    : null,
                fuel_out_liters:
                  data.fuel_out_liters !== "" &&
                  data.fuel_out_liters !== undefined &&
                  data.fuel_out_liters !== null
                    ? Number(data.fuel_out_liters)
                    : null,
                fuel_in_liters:
                  data.fuel_in_liters !== "" &&
                  data.fuel_in_liters !== undefined &&
                  data.fuel_in_liters !== null
                    ? Number(data.fuel_in_liters)
                    : null,
                fuel_amount: Number(data.fuel_amount) || 0,
                extra_hours: Number(data.extra_hours) || 0,
                penalty_amount: Number(data.penalty_amount) || 0,
                challan_amount: Number(data.challan_amount) || 0,
                damage_cost: Number(data.damage_cost) || 0,
                deposit_return_method: data.deposit_return_method || "",
                deposit_refund_amount:
                  data.deposit_refund_amount !== "" &&
                  data.deposit_refund_amount !== undefined &&
                  data.deposit_refund_amount !== null
                    ? Number(data.deposit_refund_amount)
                    : null,
              }
            : {}),
          reference_partner_share:
            Number(data.reference_partner_share) || undefined,
          provider_partner_share:
            Number(data.provider_partner_share) || undefined,
          fuel_quantity: Number(data.fuel_quantity) || undefined,
          account_manager: data.account_manager || undefined,
          remarks: data.remarks || undefined,
          notes: data.notes || undefined,
          payment_method: data.payment_method,
        },
      });

      if (data.customer_id) {
        const customerFormData = new FormData();
        customerFormData.append("name", data.customer_name || "");
        customerFormData.append("phone", data.customer_phone || "");
        customerFormData.append("email", data.customer_email || "");
        customerFormData.append("address", data.customer_location || "");
        await updateCustomerMutation.mutateAsync({
          id: data.customer_id,
          formData: customerFormData,
        });
      }

      toast.success("Booking & customer updated successfully");
      onClose();
    } catch (err) {
      console.error("Save edit error:", err);
      toast.error(err?.response?.data?.message || "Failed to update booking");
    } finally {
      setIsSubmitting(false);
    }
  };

  const formFields = (
    <>
      <div className="space-y-4">
        <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
          Vehicle &amp; Rental
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div
            className="space-y-2"
            data-field="bike_id"
            data-error={formErrors.bike_id ? "true" : "false"}
          >
            <RequiredLabel>Select Bike</RequiredLabel>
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
                setData({ ...data, bike_id: value });
                setHasEditedFields(true);
                clearError("bike_id");
              }}
            >
              <SelectTrigger
                className={`h-11 ${
                  formErrors.bike_id
                    ? "border-red-500 ring-1 ring-red-500/30"
                    : ""
                }`}
              >
                <SelectValue placeholder="Choose a bike" />
              </SelectTrigger>
              <SelectContent className="max-h-[300px]">
                {filteredBikes.length > 0 ? (
                  filteredBikes.map((bike) => (
                    <SelectItem key={bike._id} value={bike._id}>
                      <div className="flex flex-col">
                        <span className="font-medium">{bike.model}</span>
                        <span className="text-xs text-muted-foreground">
                          {bike.number_plate}
                          {bike.bike_name ? ` (${bike.bike_name})` : ""}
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
            {formErrors.bike_id && (
              <p className="text-xs text-red-500 mt-1">{formErrors.bike_id}</p>
            )}
          </div>
          <div
            className="space-y-2"
            data-field="rental_type"
            data-error={formErrors.rental_type ? "true" : "false"}
          >
            <RequiredLabel>Rental Type</RequiredLabel>
            <Select
              value={data.rental_type}
              onValueChange={(v) => {
                setData({ ...data, rental_type: v });
                clearError("rental_type");
              }}
            >
              <SelectTrigger
                className={
                  formErrors.rental_type
                    ? "border-red-500 ring-1 ring-red-500/30"
                    : ""
                }
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="hourly">Hourly</SelectItem>
                <SelectItem value="daily">Daily</SelectItem>
                <SelectItem value="weekly">Weekly</SelectItem>
                <SelectItem value="monthly">Monthly</SelectItem>
              </SelectContent>
            </Select>
            {formErrors.rental_type && (
              <p className="text-xs text-red-500 mt-1">
                {formErrors.rental_type}
              </p>
            )}
          </div>
        </div>
      </div>

      <div className="space-y-2">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div
            className="space-y-2"
            data-field="start_datetime"
            data-error={formErrors.start_datetime ? "true" : "false"}
          >
            <RequiredLabel>Start Date/Time</RequiredLabel>
            <Input
              type="datetime-local"
              className={`[color-scheme:dark] ${
                formErrors.start_datetime
                  ? "border-red-500 ring-1 ring-red-500/30"
                  : ""
              }`}
              value={data.start_datetime}
              onChange={(e) => {
                setData({ ...data, start_datetime: e.target.value });
                setHasEditedFields(true);
                clearError("start_datetime");
                clearError("end_datetime");
              }}
            />
            {formErrors.start_datetime && (
              <p className="text-xs text-red-500 mt-1">
                {formErrors.start_datetime}
              </p>
            )}
          </div>
          <div
            className="space-y-2"
            data-field="end_datetime"
            data-error={formErrors.end_datetime ? "true" : "false"}
          >
            <RequiredLabel>End Date/Time</RequiredLabel>
            <Input
              type="datetime-local"
              className={`[color-scheme:dark] ${
                formErrors.end_datetime
                  ? "border-red-500 ring-1 ring-red-500/30"
                  : ""
              }`}
              value={data.end_datetime}
              onChange={(e) => {
                setData({ ...data, end_datetime: e.target.value });
                setHasEditedFields(true);
                clearError("end_datetime");
              }}
            />
            {formErrors.end_datetime && (
              <p className="text-xs text-red-500 mt-1">
                {formErrors.end_datetime}
              </p>
            )}
          </div>
        </div>

        {availabilityMessage && (
          <div
            className={`p-4 rounded-xl flex items-center gap-3 text-sm mt-2 border ${
              isAvailable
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
        <div
          className="space-y-2"
          data-field="total_amount"
          data-error={formErrors.total_amount ? "true" : "false"}
        >
          <RequiredLabel>Rental Amount (₹)</RequiredLabel>
          <Input
            type="number"
            min="0"
            placeholder="Enter rental amount"
            className={
              formErrors.total_amount
                ? "border-red-500 ring-1 ring-red-500/30"
                : ""
            }
            value={data.total_amount}
            onChange={(e) => {
              setData({ ...data, total_amount: e.target.value });
              clearError("total_amount");
            }}
          />
          {formErrors.total_amount && (
            <p className="text-xs text-red-500 mt-1">
              {formErrors.total_amount}
            </p>
          )}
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
              placeholder={
                data.total_amount ? `Default: ₹${data.total_amount}` : "0"
              }
              value={data.paid_amount ?? ""}
              onChange={(e) =>
                setData({ ...data, paid_amount: e.target.value })
              }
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
                  const currentSplits = Array.isArray(data.payment_splits)
                    ? data.payment_splits
                    : [];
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
          {data.total_amount &&
            (() => {
              const splitsTotal = (
                Array.isArray(data.payment_splits) ? data.payment_splits : []
              ).reduce((sum, s) => sum + (Number(s.amount) || 0), 0);
              const currentInput =
                data.paid_amount !== undefined && data.paid_amount !== ""
                  ? Number(data.paid_amount) || 0
                  : splitsTotal > 0
                    ? 0
                    : Number(data.total_amount) || 0;
              const totalPaidPreview = splitsTotal + currentInput;
              const remainingDue = Math.max(
                0,
                Number(data.total_amount || 0) - totalPaidPreview
              );
              return (
                <div className="text-[11px] text-muted-foreground flex items-center justify-between">
                  <span>
                    Remaining Due:{" "}
                    <span
                      className={
                        remainingDue > 0
                          ? "font-bold text-amber-500"
                          : "font-bold text-emerald-500"
                      }
                    >
                      ₹{remainingDue.toLocaleString()}
                    </span>
                  </span>
                  <button
                    type="button"
                    className="text-[11px] text-primary hover:underline font-semibold cursor-pointer"
                    onClick={() =>
                      setData({
                        ...data,
                        paid_amount: String(
                          Math.max(
                            0,
                            Number(data.total_amount || 0) - splitsTotal
                          )
                        ),
                      })
                    }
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

      {!isEdit &&
        Array.isArray(data.payment_splits) &&
        data.payment_splits.length > 0 && (
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" /> Payment Checklist (
                {data.payment_splits.length})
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
                        {methodLabels[split.payment_method] ||
                          split.payment_method}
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
                            payment_splits: data.payment_splits.filter(
                              (_, i) => i !== idx
                            ),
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
          <Label>Pick up &amp; Drop Charges (₹)</Label>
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
          <div
            className="space-y-2"
            data-field="lead_source"
            data-error={formErrors.lead_source ? "true" : "false"}
          >
            <RequiredLabel>Lead Source</RequiredLabel>
            <Select
              value={data.lead_source}
              onValueChange={(v) => {
                setData({ ...data, lead_source: v });
                clearError("lead_source");
              }}
            >
              <SelectTrigger
                className={
                  formErrors.lead_source
                    ? "border-red-500 ring-1 ring-red-500/30"
                    : ""
                }
              >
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
            {formErrors.lead_source && (
              <p className="text-xs text-red-500 mt-1">
                {formErrors.lead_source}
              </p>
            )}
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
                onChange={(e) => {
                  setData({
                    ...data,
                    is_new_customer: e.target.checked,
                    customer_id: "",
                  });
                  setSelectedCustomerSnapshot(null);
                  clearError("customer_id");
                  clearError("customer_name");
                  clearError("customer_phone");
                  clearError("aadhaar_file");
                  clearError("license_file");
                }}
              />
              New Customer
            </label>
          </div>

          {data.is_new_customer ? (
            <div className="space-y-4 p-4 bg-muted/50 rounded-xl border border-border/50">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div
                  className="space-y-2"
                  data-field="customer_name"
                  data-error={formErrors.customer_name ? "true" : "false"}
                >
                  <RequiredLabel>Customer Name</RequiredLabel>
                  <Input
                    placeholder="Enter full name"
                    className={
                      formErrors.customer_name
                        ? "border-red-500 ring-1 ring-red-500/30"
                        : ""
                    }
                    value={data.customer_name}
                    onChange={(e) => {
                      setData({ ...data, customer_name: e.target.value });
                      clearError("customer_name");
                    }}
                  />
                  {formErrors.customer_name && (
                    <p className="text-xs text-red-500 mt-1">
                      {formErrors.customer_name}
                    </p>
                  )}
                </div>
                <div
                  className="space-y-2"
                  data-field="customer_phone"
                  data-error={formErrors.customer_phone ? "true" : "false"}
                >
                  <RequiredLabel>Phone Number</RequiredLabel>
                  <Input
                    placeholder="10-digit mobile number"
                    className={
                      formErrors.customer_phone
                        ? "border-red-500 ring-1 ring-red-500/30"
                        : ""
                    }
                    value={data.customer_phone}
                    onChange={(e) => {
                      setData({ ...data, customer_phone: e.target.value });
                      clearError("customer_phone");
                    }}
                  />
                  {formErrors.customer_phone && (
                    <p className="text-xs text-red-500 mt-1">
                      {formErrors.customer_phone}
                    </p>
                  )}
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Email (optional)</Label>
                  <Input
                    type="email"
                    placeholder="customer@example.com"
                    value={data.customer_email}
                    onChange={(e) =>
                      setData({ ...data, customer_email: e.target.value })
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label>Location (optional)</Label>
                  <Input
                    placeholder="Area / address"
                    value={data.customer_location}
                    onChange={(e) =>
                      setData({ ...data, customer_location: e.target.value })
                    }
                  />
                </div>
              </div>
            </div>
          ) : (
            <div
              className="space-y-2"
              data-field="customer_id"
              data-error={formErrors.customer_id ? "true" : "false"}
            >
              <RequiredLabel>Select Customer</RequiredLabel>
              <Input
                placeholder="Search customer by name or phone..."
                value={customerSearch}
                onChange={(e) => setCustomerSearch(e.target.value)}
                className="mb-2"
              />
              <Select
                value={data.customer_id}
                onValueChange={(v) => {
                  const picked = (customers || []).find((c) => c._id === v);
                  setSelectedCustomerSnapshot(picked || null);
                  setData({ ...data, customer_id: v });
                  clearError("customer_id");
                }}
              >
                <SelectTrigger
                  className={`h-11 ${
                    formErrors.customer_id
                      ? "border-red-500 ring-1 ring-red-500/30"
                      : ""
                  }`}
                >
                  <SelectValue placeholder="Select existing customer" />
                </SelectTrigger>
                <SelectContent>
                  <ScrollArea className="h-[200px]">
                    {(customers || []).map((customer) => (
                      <SelectItem key={customer._id} value={customer._id}>
                        {customer.name} - {customer.phone}
                      </SelectItem>
                    ))}
                    {(!customers || customers.length === 0) && (
                      <div className="px-3 py-2 text-sm text-muted-foreground">
                        No customers found
                      </div>
                    )}
                  </ScrollArea>
                </SelectContent>
              </Select>
              {formErrors.customer_id && (
                <p className="text-xs text-red-500 mt-1">
                  {formErrors.customer_id}
                </p>
              )}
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
            <div
              className="space-y-2"
              data-field="customer_name"
              data-error={formErrors.customer_name ? "true" : "false"}
            >
              <RequiredLabel>Customer Name</RequiredLabel>
              <Input
                placeholder="Customer Name"
                className={
                  formErrors.customer_name
                    ? "border-red-500 ring-1 ring-red-500/30"
                    : ""
                }
                value={data.customer_name}
                onChange={(e) => {
                  setData({ ...data, customer_name: e.target.value });
                  clearError("customer_name");
                }}
              />
              {formErrors.customer_name && (
                <p className="text-xs text-red-500 mt-1">
                  {formErrors.customer_name}
                </p>
              )}
            </div>
            <div
              className="space-y-2"
              data-field="customer_phone"
              data-error={formErrors.customer_phone ? "true" : "false"}
            >
              <RequiredLabel>Phone Number</RequiredLabel>
              <Input
                placeholder="Phone Number"
                className={
                  formErrors.customer_phone
                    ? "border-red-500 ring-1 ring-red-500/30"
                    : ""
                }
                value={data.customer_phone}
                onChange={(e) => {
                  setData({ ...data, customer_phone: e.target.value });
                  clearError("customer_phone");
                }}
              />
              {formErrors.customer_phone && (
                <p className="text-xs text-red-500 mt-1">
                  {formErrors.customer_phone}
                </p>
              )}
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Email (optional)</Label>
              <Input
                type="email"
                placeholder="Email"
                value={data.customer_email}
                onChange={(e) =>
                  setData({ ...data, customer_email: e.target.value })
                }
              />
            </div>
            <div className="space-y-2">
              <Label>Location (optional)</Label>
              <Input
                placeholder="Location"
                value={data.customer_location}
                onChange={(e) =>
                  setData({ ...data, customer_location: e.target.value })
                }
              />
            </div>
          </div>
        </div>
      )}

      {!isEdit && data.is_new_customer && (
        <div className="space-y-4">
          <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
            Documents
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div
              className="space-y-2"
              data-field="aadhaar_file"
              data-error={formErrors.aadhaar_file ? "true" : "false"}
            >
              <RequiredLabel>Aadhaar Card Photo</RequiredLabel>
              <div
                onClick={() => aadhaarInputRef.current?.click()}
                className={`border-2 border-dashed rounded-xl p-4 text-center cursor-pointer hover:border-primary/50 transition-colors min-h-[100px] flex items-center justify-center ${
                  formErrors.aadhaar_file
                    ? "border-red-500 bg-red-500/5"
                    : "border-border"
                }`}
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
                  onChange={handleAadhaarChange}
                  className="hidden"
                />
              </div>
              {formErrors.aadhaar_file && (
                <p className="text-xs text-red-500 mt-1">
                  {formErrors.aadhaar_file}
                </p>
              )}
            </div>
            <div
              className="space-y-2"
              data-field="license_file"
              data-error={formErrors.license_file ? "true" : "false"}
            >
              <RequiredLabel>License Photo</RequiredLabel>
              <div
                onClick={() => licenseInputRef.current?.click()}
                className={`border-2 border-dashed rounded-xl p-4 text-center cursor-pointer hover:border-primary/50 transition-colors min-h-[100px] flex items-center justify-center ${
                  formErrors.license_file
                    ? "border-red-500 bg-red-500/5"
                    : "border-border"
                }`}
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
                  onChange={handleLicenseChange}
                  className="hidden"
                />
              </div>
              {formErrors.license_file && (
                <p className="text-xs text-red-500 mt-1">
                  {formErrors.license_file}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label>Additional Documents (optional, Max 5)</Label>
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
          Fuel &amp; Operations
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
                  Odometer:{" "}
                  <strong className="text-foreground">
                    {data.km_in} km → {data.km_out} km
                  </strong>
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
                onChange={(e) =>
                  setData({ ...data, fuel_out_liters: e.target.value })
                }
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
                onChange={(e) =>
                  setData({ ...data, fuel_in_liters: e.target.value })
                }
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
                onChange={(e) =>
                  setData({ ...data, fuel_amount: e.target.value })
                }
              />
            </div>
            <div className="space-y-2">
              <Label>Extra Hours (₹)</Label>
              <Input
                type="number"
                min="0"
                placeholder="0"
                value={data.extra_hours ?? ""}
                onChange={(e) =>
                  setData({ ...data, extra_hours: e.target.value })
                }
              />
            </div>
            <div className="space-y-2">
              <Label>Penalty (₹)</Label>
              <Input
                type="number"
                min="0"
                placeholder="0"
                value={data.penalty_amount ?? ""}
                onChange={(e) =>
                  setData({ ...data, penalty_amount: e.target.value })
                }
              />
            </div>
            <div className="space-y-2">
              <Label>Challan (₹)</Label>
              <Input
                type="number"
                min="0"
                placeholder="0"
                value={data.challan_amount ?? ""}
                onChange={(e) =>
                  setData({ ...data, challan_amount: e.target.value })
                }
              />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label>Damage Cost (₹)</Label>
              <Input
                type="number"
                min="0"
                placeholder="0"
                value={data.damage_cost ?? ""}
                onChange={(e) =>
                  setData({ ...data, damage_cost: e.target.value })
                }
              />
            </div>
            <div className="space-y-2">
              <Label>Deposit Return Method</Label>
              <Select
                value={data.deposit_return_method || "none"}
                onValueChange={(v) =>
                  setData({
                    ...data,
                    deposit_return_method: v === "none" ? "" : v,
                  })
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Not set" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Not Set</SelectItem>
                  <SelectItem value="cash">Cash</SelectItem>
                  <SelectItem value="online">Online</SelectItem>
                  <SelectItem value="upi">UPI</SelectItem>
                  <SelectItem value="bank_transfer">Bank Transfer</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Deposit Refunded (₹)</Label>
              <Input
                type="number"
                min="0"
                placeholder="Auto or custom refund amount"
                value={data.deposit_refund_amount ?? ""}
                onChange={(e) =>
                  setData({ ...data, deposit_refund_amount: e.target.value })
                }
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
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && !isSubmitting) {
          onClose();
        }
      }}
    >
      <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col overflow-hidden p-0">
        <DialogHeader className="flex-shrink-0 px-6 pt-6 pb-4 border-b border-border">
          <DialogTitle className="text-xl">
            {isEdit ? "Edit Booking" : "Create Manual Booking"}
          </DialogTitle>
        </DialogHeader>
        <ScrollArea className="flex-1 overflow-auto">
          {isEdit ? (
            <div className="space-y-6 p-6">
              {formFields}
              <div className="flex justify-end gap-3 pt-4 border-t border-border">
                <Button
                  type="button"
                  variant="outline"
                  disabled={isSubmitting}
                  onClick={onClose}
                >
                  Cancel
                </Button>
                <LoadingButton
                  type="button"
                  loading={isSubmitting}
                  loadingText="Saving..."
                  disabled={isAvailable === false}
                  onClick={handleSaveEdit}
                >
                  Save Changes
                </LoadingButton>
              </div>
            </div>
          ) : (
            <form onSubmit={handleCreateSubmit} noValidate className="space-y-6 p-6">
              {formFields}
              <div className="flex justify-end gap-3 pt-4 border-t border-border">
                <Button
                  type="button"
                  variant="outline"
                  disabled={isSubmitting}
                  onClick={onClose}
                >
                  Cancel
                </Button>
                <LoadingButton
                  type="submit"
                  className="gradient-sunset"
                  loading={isSubmitting}
                  loadingText="Creating..."
                  disabled={isAvailable === false}
                >
                  Create Booking
                </LoadingButton>
              </div>
            </form>
          )}
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}

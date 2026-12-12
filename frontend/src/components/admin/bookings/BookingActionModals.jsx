import { useEffect, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import {
  AlertCircle,
  ArrowRight,
  Bike,
  Calendar,
  CheckCircle,
  Clock,
  Copy,
  CreditCard,
  Download,
  ExternalLink,
  FileCheck2,
  Fuel,
  Loader2,
  RefreshCw,
  Repeat,
  Send,
  Shield,
  Wrench,
} from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../../ui/dialog";
import { ScrollArea } from "../../ui/scroll-area";
import { Button } from "../../ui/button";
import { LoadingButton } from "../../ui/loading-button";
import { Input } from "../../ui/input";
import { Label } from "../../ui/label";
import { Textarea } from "../../ui/textarea";
import { Badge } from "../../ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../ui/select";
import { getBookingFinancials } from "../../../lib/bookingFinancials";
import { useBikeAvailability } from "../../../hooks/useBikeAvailability";
import {
  checkEsignStatus,
  initiateEsign,
  openAuthenticatedPdf,
  resendEsignInvitation,
} from "../../../hooks/useSignCare";
import {
  calculateLegFinancials,
  compressImageFile,
  emptyCompletionData,
  statusColors,
  toLocalISO,
} from "./bookingConstants";

export function StartRideDialog({
  bookingId,
  booking = null,
  updateBookingMutation,
  onClose,
}) {
  const queryClient = useQueryClient();
  const [startRideData, setStartRideData] = useState({
    fuel_out_liters: "",
    km_in: "",
  });
  const [isStarting, setIsStarting] = useState(false);
  const [isInitiatingEsign, setIsInitiatingEsign] = useState(false);
  const [isCheckingEsign, setIsCheckingEsign] = useState(false);
  const [isResendingEsign, setIsResendingEsign] = useState(false);
  const [esignState, setEsignState] = useState({
    status: "not_initiated",
    documentId: null,
    referenceId: null,
    esignLink: null,
    signedDocumentUrl: null,
    failureReason: null,
    signedAt: null,
  });

  const isExtensionBooking = Boolean(booking?.is_extension);
  const canStartRental =
    isExtensionBooking || esignState.status === "completed";
  const lastInitBookingIdRef = useRef(null);

  useEffect(() => {
    if (!bookingId) {
      lastInitBookingIdRef.current = null;
      return;
    }

    const isNewDialogOpen = lastInitBookingIdRef.current !== bookingId;
    if (isNewDialogOpen) {
      lastInitBookingIdRef.current = bookingId;
      setStartRideData({
        fuel_out_liters:
          booking?.fuel_out_liters !== undefined &&
          booking?.fuel_out_liters !== null
            ? String(booking.fuel_out_liters)
            : "",
        km_in:
          booking?.km_in !== undefined && booking?.km_in !== null
            ? String(booking.km_in)
            : "",
      });
      setEsignState({
        status: booking?.esign?.status || "not_initiated",
        documentId: booking?.esign?.document_id || null,
        referenceId: booking?.esign?.reference_id || null,
        esignLink: booking?.esign?.esign_link || null,
        signedDocumentUrl: booking?.esign?.signed_document_url || null,
        failureReason: booking?.esign?.failure_reason || null,
        signedAt: booking?.esign?.signed_at || null,
      });
    } else if (booking?.esign?.status === "completed") {
      setEsignState((prev) => ({
        ...prev,
        status: "completed",
        documentId: booking.esign.document_id || prev.documentId,
        referenceId: booking.esign.reference_id || prev.referenceId,
        esignLink: booking.esign.esign_link || prev.esignLink,
        signedDocumentUrl:
          booking.esign.signed_document_url || prev.signedDocumentUrl,
        failureReason: null,
        signedAt: booking.esign.signed_at || prev.signedAt,
      }));
    }
  }, [bookingId, booking]);

  // Auto-poll SignCare eSign status & refresh on window focus while signature is pending
  useEffect(() => {
    if (!bookingId || isExtensionBooking || esignState.status !== "pending") {
      return;
    }

    let cancelled = false;
    const pollOnce = async () => {
      if (cancelled) return;
      try {
        const res = await checkEsignStatus(bookingId, true);
        if (cancelled || !res?.esign) return;
        setEsignState(res.esign);
        if (res.esign.status === "completed") {
          queryClient.invalidateQueries({ queryKey: ["bookings"] });
          queryClient.invalidateQueries({ queryKey: ["bookings-paginated"] });
          queryClient.invalidateQueries({ queryKey: ["customers"] });
          toast.success("Rental Agreement signed! You can now start the rental.");
        } else if (
          res.esign.status === "rejected" ||
          res.esign.status === "expired" ||
          res.esign.status === "failed"
        ) {
          queryClient.invalidateQueries({ queryKey: ["bookings"] });
          queryClient.invalidateQueries({ queryKey: ["bookings-paginated"] });
          toast.error(res.esign.failureReason || `eSign ${res.esign.status}`);
        }
      } catch {
        // Silent poll retry
      }
    };

    const intervalId = setInterval(pollOnce, 2500);
    window.addEventListener("focus", pollOnce);

    return () => {
      cancelled = true;
      clearInterval(intervalId);
      window.removeEventListener("focus", pollOnce);
    };
  }, [bookingId, isExtensionBooking, esignState.status, queryClient]);

  const handleInitiateEsign = async (forceReinitiate = false) => {
    if (!bookingId || isInitiatingEsign) return;
    const fuelValue =
      startRideData.fuel_out_liters !== ""
        ? Number(startRideData.fuel_out_liters)
        : undefined;
    const kmInValue =
      startRideData.km_in !== "" && startRideData.km_in !== undefined
        ? Number(startRideData.km_in)
        : undefined;

    if (kmInValue !== undefined && (isNaN(kmInValue) || kmInValue < 0)) {
      toast.error("KM In must be a valid non-negative odometer reading");
      return;
    }

    try {
      setIsInitiatingEsign(true);
      const res = await initiateEsign({
        bookingId,
        fuel_out_liters: fuelValue,
        km_in: kmInValue,
        returnUrl: `${window.location.origin}/`,
        forceReinitiate,
      });
      if (res?.esign) {
        setEsignState(res.esign);
        queryClient.invalidateQueries({ queryKey: ["bookings"] });
        queryClient.invalidateQueries({ queryKey: ["bookings-paginated"] });
        if (res.alreadyCompleted) {
          toast.success("Agreement is already signed!");
        } else {
          toast.success(
            "Rental Agreement sent for eSign. Ask the customer to sign using the link."
          );
        }
      }
    } catch (err) {
      toast.error(
        err?.response?.data?.message || "Failed to send agreement for eSign"
      );
    } finally {
      setIsInitiatingEsign(false);
    }
  };

  const handleCheckEsignStatus = async () => {
    if (!bookingId || isCheckingEsign) return;
    try {
      setIsCheckingEsign(true);
      const res = await checkEsignStatus(bookingId, true);
      if (res?.esign) {
        setEsignState(res.esign);
        queryClient.invalidateQueries({ queryKey: ["bookings"] });
        queryClient.invalidateQueries({ queryKey: ["bookings-paginated"] });
        queryClient.invalidateQueries({ queryKey: ["customers"] });
        if (res.esign.status === "completed") {
          toast.success("Agreement signed and saved to customer profile!");
        } else if (res.esign.status === "pending") {
          toast.info("Signature still pending. Waiting for customer.");
        } else {
          toast.error(res.esign.failureReason || `eSign ${res.esign.status}`);
        }
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to check eSign status");
    } finally {
      setIsCheckingEsign(false);
    }
  };

  const handleResendEsign = async () => {
    if (!bookingId || isResendingEsign) return;
    try {
      setIsResendingEsign(true);
      await resendEsignInvitation(bookingId);
      toast.success("eSign invitation resent to customer.");
    } catch (err) {
      toast.error(
        err?.response?.data?.message || "Failed to resend eSign invitation"
      );
    } finally {
      setIsResendingEsign(false);
    }
  };

  const handleConfirm = async () => {
    if (!bookingId || isStarting) return;
    if (!canStartRental) {
      toast.error("Customer must sign the Rental Agreement before starting the rental.");
      return;
    }
    const fuelValue =
      startRideData.fuel_out_liters !== ""
        ? Number(startRideData.fuel_out_liters)
        : null;
    const kmInValue =
      startRideData.km_in !== "" && startRideData.km_in !== undefined
        ? Number(startRideData.km_in)
        : undefined;

    if (kmInValue !== undefined && (isNaN(kmInValue) || kmInValue < 0)) {
      toast.error("KM In must be a valid non-negative odometer reading");
      return;
    }

    try {
      setIsStarting(true);
      await updateBookingMutation.mutateAsync({
        id: bookingId,
        data: {
          status: "active",
          fuel_out_liters: fuelValue,
          ...(kmInValue !== undefined ? { km_in: kmInValue } : {}),
        },
      });
      toast.success("Rental started");
      onClose();
    } catch (err) {
      console.error("Start ride error:", err);
      toast.error(err?.response?.data?.message || "Failed to start rental");
    } finally {
      setIsStarting(false);
    }
  };

  return (
    <Dialog
      open={!!bookingId}
      onOpenChange={(open) => {
        if (!open && !isStarting) onClose();
      }}
    >
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Fuel className="w-5 h-5 text-primary" /> Start Ride - Handover &amp;
            eSign
          </DialogTitle>
          <DialogDescription>
            Record fuel &amp; odometer readings, complete customer Rental Agreement
            eSign, then start the rental.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Fuel Out (Liters)</Label>
              <Input
                type="number"
                min="0"
                step="0.5"
                value={startRideData.fuel_out_liters}
                onChange={(e) =>
                  setStartRideData({
                    ...startRideData,
                    fuel_out_liters: e.target.value,
                  })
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

          {!isExtensionBooking && (
            <div
              className={`p-4 rounded-xl border space-y-3 ${
                esignState.status === "completed"
                  ? "bg-emerald-500/5 border-emerald-500/40"
                  : esignState.status === "pending"
                    ? "bg-amber-500/5 border-amber-500/30"
                    : esignState.status === "rejected" ||
                        esignState.status === "expired" ||
                        esignState.status === "failed"
                      ? "bg-red-500/5 border-red-500/40"
                      : "bg-muted/40 border-border"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <FileCheck2
                    className={`w-4 h-4 ${
                      esignState.status === "completed"
                        ? "text-emerald-500"
                        : "text-primary"
                    }`}
                  />
                  <span className="text-sm font-semibold">
                    Rental Agreement eSign{" "}
                    <span className="text-red-500">*</span>
                  </span>
                </div>
                <Badge
                  variant="outline"
                  className={`text-[11px] font-bold capitalize ${
                    esignState.status === "completed"
                      ? "bg-emerald-500/15 text-emerald-500 border-emerald-500/30"
                      : esignState.status === "pending"
                        ? "bg-amber-500/15 text-amber-500 border-amber-500/30"
                        : esignState.status === "rejected" ||
                            esignState.status === "expired" ||
                            esignState.status === "failed"
                          ? "bg-red-500/15 text-red-500 border-red-500/30"
                          : "bg-muted text-muted-foreground"
                  }`}
                >
                  {esignState.status === "completed"
                    ? "Signed ✓"
                    : esignState.status === "pending"
                      ? "Pending Signature"
                      : esignState.status === "not_initiated"
                        ? "Required"
                        : esignState.status}
                </Badge>
              </div>

              {esignState.status === "not_initiated" && (
                <div className="space-y-2">
                  <p className="text-xs text-muted-foreground">
                    Generate the Pipip Rental Agreement PDF and send an electronic
                    signing link to{" "}
                    <strong className="text-foreground">
                      {booking?.customer_name || "the customer"}
                    </strong>
                    .
                  </p>
                  <LoadingButton
                    type="button"
                    size="sm"
                    loading={isInitiatingEsign}
                    loadingText="Sending eSign..."
                    onClick={() => handleInitiateEsign(false)}
                    className="gradient-sunset text-primary-foreground"
                  >
                    <Send className="w-3.5 h-3.5 mr-1.5" />
                    Send Agreement for eSign
                  </LoadingButton>
                </div>
              )}

              {esignState.status === "pending" && (
                <div className="space-y-2.5">
                  <p className="text-xs text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
                    <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                    Waiting for customer to sign electronically. Open or share the
                    link below:
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    {esignState.esignLink && (
                      <>
                        <Button
                          type="button"
                          size="sm"
                          onClick={() =>
                            window.open(
                              esignState.esignLink,
                              "_blank",
                              "noopener,noreferrer"
                            )
                          }
                          className="gradient-sunset text-primary-foreground"
                        >
                          <ExternalLink className="w-3.5 h-3.5 mr-1" />
                          Open Signing Link
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            navigator.clipboard?.writeText(
                              esignState.esignLink
                            );
                            toast.success("Signing link copied");
                          }}
                        >
                          <Copy className="w-3.5 h-3.5 mr-1" />
                          Copy Link
                        </Button>
                      </>
                    )}
                    <LoadingButton
                      type="button"
                      size="sm"
                      variant="outline"
                      loading={isCheckingEsign}
                      loadingText="Checking..."
                      onClick={handleCheckEsignStatus}
                    >
                      <RefreshCw className="w-3.5 h-3.5 mr-1" />
                      Check Status
                    </LoadingButton>
                    <LoadingButton
                      type="button"
                      size="sm"
                      variant="outline"
                      loading={isResendingEsign}
                      loadingText="Resending..."
                      onClick={handleResendEsign}
                    >
                      <Send className="w-3.5 h-3.5 mr-1" />
                      Resend Invite
                    </LoadingButton>
                  </div>
                </div>
              )}

              {(esignState.status === "rejected" ||
                esignState.status === "expired" ||
                esignState.status === "failed") && (
                <div className="space-y-2">
                  <p className="text-xs text-red-500">
                    {esignState.failureReason ||
                      `Agreement ${esignState.status}. Please re-send for signature.`}
                  </p>
                  <LoadingButton
                    type="button"
                    size="sm"
                    loading={isInitiatingEsign}
                    loadingText="Re-sending..."
                    onClick={() => handleInitiateEsign(true)}
                    className="gradient-sunset text-primary-foreground"
                  >
                    <RefreshCw className="w-3.5 h-3.5 mr-1.5" />
                    Re-initiate eSign
                  </LoadingButton>
                </div>
              )}

              {esignState.status === "completed" && (
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1.5">
                    <CheckCircle className="w-4 h-4" />
                    Signed &amp; saved to customer profile
                  </span>
                  {esignState.signedDocumentUrl && (
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await openAuthenticatedPdf(
                            `/esign/document/${encodeURIComponent(bookingId)}`,
                            `Pipip_Agreement_${String(bookingId).slice(-8)}.pdf`
                          );
                        } catch (e) {
                          toast.error(e.message || "Could not open Signed PDF");
                        }
                      }}
                      className="inline-flex items-center gap-1 font-semibold text-primary hover:underline cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      View Signed PDF
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
        <DialogFooter>
          <Button
            variant="outline"
            disabled={isStarting}
            onClick={onClose}
          >
            Cancel
          </Button>
          <LoadingButton
            loading={isStarting}
            loadingText="Starting..."
            disabled={!canStartRental || isStarting}
            onClick={handleConfirm}
            className="gradient-sunset"
          >
            Start Rental
          </LoadingButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function CompleteRideDialog({
  booking,
  updateBookingMutation,
  onClose,
}) {
  const [completionData, setCompletionData] = useState(emptyCompletionData);
  const [paymentPreview, setPaymentPreview] = useState(null);
  const [isCompleting, setIsCompleting] = useState(false);

  const revokeUrl = (url) => {
    if (url && typeof url === "string" && url.startsWith("blob:")) {
      URL.revokeObjectURL(url);
    }
  };

  useEffect(() => {
    if (!booking) {
      setCompletionData(emptyCompletionData);
      setPaymentPreview((prev) => {
        revokeUrl(prev);
        return null;
      });
      return;
    }
    setCompletionData(emptyCompletionData);
    setPaymentPreview((prev) => {
      revokeUrl(prev);
      return null;
    });
  }, [booking]);

  const handlePaymentImageChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCompletionData((prev) => ({ ...prev, deposit_return_screenshot: file }));
    const nextUrl = URL.createObjectURL(file);
    setPaymentPreview((prev) => {
      revokeUrl(prev);
      return nextUrl;
    });
  };

  const handleConfirm = async () => {
    if (!booking || isCompleting) return;

    const fuelAmount = Number(completionData.fuel_amount) || 0;
    const extraHours = Number(completionData.extra_hours) || 0;
    const challan = Number(completionData.challan_amount) || 0;
    const damage = Number(completionData.damage_cost) || 0;

    if (
      completionData.km_out !== "" &&
      completionData.km_out !== undefined
    ) {
      const kmOutVal = Number(completionData.km_out);
      if (isNaN(kmOutVal) || kmOutVal < 0) {
        toast.error("KM Out must be a valid non-negative odometer reading");
        return;
      }
    }

    const totalDeductions = fuelAmount + extraHours + challan + damage;
    const effectiveDeposit =
      (booking.deposit_amount || 0) > 0
        ? booking.deposit_amount
        : booking.deposit_held_in?.deposit_amount ||
          booking.parent_booking_id?.deposit_amount ||
          0;
    const depositAfter = Math.max(0, effectiveDeposit - totalDeductions);

    try {
      setIsCompleting(true);
      const formData = new FormData();
      formData.append("status", "completed");
      formData.append(
        "fuel_in_liters",
        completionData.fuel_in_liters !== ""
          ? Number(completionData.fuel_in_liters) || 0
          : ""
      );
      if (
        completionData.km_out !== "" &&
        completionData.km_out !== undefined
      ) {
        formData.append("km_out", Number(completionData.km_out));
      }
      formData.append("fuel_amount", fuelAmount);
      formData.append("extra_hours", extraHours);
      formData.append("challan_amount", challan);
      formData.append("damage_cost", damage);
      formData.append(
        "deposit_return_method",
        completionData.deposit_return_method || "cash"
      );
      formData.append("deposit_refund_amount", depositAfter);
      formData.append(
        "remarks",
        completionData.remarks || booking.remarks || ""
      );

      if (completionData.deposit_return_screenshot) {
        const compressedShot = await compressImageFile(
          completionData.deposit_return_screenshot
        );
        formData.append("deposit_return_screenshot", compressedShot);
      }

      await updateBookingMutation.mutateAsync({
        id: booking._id,
        data: formData,
      });

      if (totalDeductions > 0) {
        toast.success(
          `Ride completed. ₹${totalDeductions} deducted. Refundable: ₹${depositAfter}`
        );
      } else {
        toast.success("Ride completed successfully");
      }
      onClose();
    } catch (err) {
      console.error("Complete ride error:", err);
      toast.error(err?.response?.data?.message || "Failed to complete ride");
    } finally {
      setIsCompleting(false);
    }
  };

  const parentId =
    booking?.deposit_held_in?._id ||
    booking?.deposit_held_in ||
    booking?.parent_booking_id?._id ||
    booking?.parent_booking_id;
  const effectiveDeposit = booking
    ? (booking.deposit_amount || 0) > 0
      ? booking.deposit_amount
      : booking.deposit_held_in?.deposit_amount ||
        booking.parent_booking_id?.deposit_amount ||
        0
    : 0;

  const fuelAmount = Number(completionData.fuel_amount) || 0;
  const extraHours = Number(completionData.extra_hours) || 0;
  const challan = Number(completionData.challan_amount) || 0;
  const damage = Number(completionData.damage_cost) || 0;
  const totalDeductions = fuelAmount + extraHours + challan + damage;
  const refund = Math.max(0, effectiveDeposit - totalDeductions);

  const kmOutVal =
    completionData.km_out !== "" ? Number(completionData.km_out) : null;
  const driven =
    booking?.km_in !== undefined &&
    booking?.km_in !== null &&
    kmOutVal !== null &&
    !isNaN(kmOutVal)
      ? kmOutVal - booking.km_in
      : null;

  return (
    <Dialog
      open={!!booking}
      onOpenChange={(open) => {
        if (!open && !isCompleting) onClose();
      }}
    >
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CheckCircle className="w-5 h-5 text-green-600" /> Complete Ride
          </DialogTitle>
        </DialogHeader>
        <ScrollArea className="max-h-[60vh]">
          <div className="space-y-5 py-4 pr-2">
            {booking && (
              <div className="p-3 rounded-lg bg-muted/50 border border-border">
                <p className="text-sm font-medium">
                  Security Deposit Held: ₹{effectiveDeposit.toLocaleString()}
                  {booking.is_extension && parentId && (
                    <span className="ml-2 text-xs text-indigo-400 font-normal">
                      (From original booking #{String(parentId).slice(-6).toUpperCase()})
                    </span>
                  )}
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  Deductions (fuel + extra hours + challan + damage) will be
                  subtracted from this deposit.
                </p>
              </div>
            )}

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
                  <Bike className="w-4 h-4 text-primary" /> KM Out (Odometer
                  End)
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

            {booking?.km_in !== undefined && booking?.km_in !== null && (
              <div className="text-xs text-muted-foreground bg-muted/40 border border-border rounded-lg px-3 py-2 flex items-center justify-between">
                <span>
                  KM In (Start):{" "}
                  <strong className="text-foreground">
                    {booking.km_in} km
                  </strong>
                </span>
                {driven !== null && (
                  <span
                    className={
                      driven < 0
                        ? "text-red-500 font-semibold"
                        : "text-emerald-600 dark:text-emerald-400 font-semibold"
                    }
                  >
                    {driven < 0 ? "KM Out < KM In" : `Driven: ${driven} km`}
                  </span>
                )}
              </div>
            )}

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

            {(effectiveDeposit > 0 || totalDeductions > 0) && (
              <div
                className={`p-3 rounded-lg border text-sm space-y-1 ${
                  totalDeductions > 0
                    ? "bg-red-500/10 border-red-200 dark:border-red-500/30"
                    : "bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/30"
                }`}
              >
                {totalDeductions > 0 && (
                  <p className="font-semibold text-red-700 dark:text-red-400">
                    Total Deductions: ₹{totalDeductions.toLocaleString()}
                  </p>
                )}
                <p
                  className={
                    totalDeductions > 0
                      ? "text-muted-foreground"
                      : "font-medium text-emerald-700 dark:text-emerald-400"
                  }
                >
                  Deposit Held: ₹{effectiveDeposit.toLocaleString()} → Refundable Deposit: ₹
                  {refund.toLocaleString()}
                </p>
              </div>
            )}

            <div className="space-y-2">
              <Label>Deposit Return Method</Label>
              <Select
                value={completionData.deposit_return_method || "cash"}
                onValueChange={(v) =>
                  setCompletionData({
                    ...completionData,
                    deposit_return_method: v,
                  })
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="cash">Cash</SelectItem>
                  <SelectItem value="online">Online (UPI / Bank)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Deposit Return Screenshot (Optional)</Label>
              <div className="border-2 border-dashed rounded-xl p-4 text-center">
                {paymentPreview ? (
                  <div>
                    <img
                      src={paymentPreview}
                      alt="Deposit Return Proof"
                      className="max-h-32 mx-auto rounded-lg"
                    />
                    <p className="text-xs text-muted-foreground mt-1">
                      Click below to replace
                    </p>
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    Upload Deposit Return UPI / Payment Proof
                  </p>
                )}
                <Input
                  type="file"
                  accept="image/*"
                  onChange={handlePaymentImageChange}
                  className="mt-2"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Remarks</Label>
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
          <Button
            variant="outline"
            disabled={isCompleting}
            onClick={onClose}
          >
            Cancel
          </Button>
          <LoadingButton
            loading={isCompleting}
            loadingText="Completing..."
            onClick={handleConfirm}
            className="gradient-sunset"
          >
            Complete Ride
          </LoadingButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function CollectPaymentDialog({
  booking,
  initialAmount,
  recordPaymentMutation,
  onClose,
}) {
  const [paymentAmountInput, setPaymentAmountInput] = useState("");
  const [paymentMethodInput, setPaymentMethodInput] = useState("cash");
  const [paymentNotesInput, setPaymentNotesInput] = useState("");
  const [isSubmittingPayment, setIsSubmittingPayment] = useState(false);

  useEffect(() => {
    if (booking) {
      setPaymentAmountInput(initialAmount ? String(initialAmount) : "");
      setPaymentMethodInput("cash");
      setPaymentNotesInput("");
    }
  }, [booking, initialAmount]);

  const financials = useMemo(
    () =>
      booking
        ? getBookingFinancials(booking)
        : { totalDue: 0, paidAmount: 0, pendingAmount: 0 },
    [booking]
  );

  return (
    <Dialog
      open={!!booking}
      onOpenChange={(open) => {
        if (!open && !isSubmittingPayment) onClose();
      }}
    >
      <DialogContent className="max-w-md w-full bg-card border-border shadow-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg font-bold text-foreground">
            <CreditCard className="w-5 h-5 text-primary" />
            Collect Payment
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            Record an installment for booking #
            {booking?._id?.slice(-6).toUpperCase()} (
            {booking?.customer_name || booking?.customers?.name || "Customer"})
          </DialogDescription>
        </DialogHeader>

        {booking && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (isSubmittingPayment) return;
              const amt = Number(paymentAmountInput);
              if (!amt || amt <= 0) {
                toast.error("Please enter a valid payment amount greater than 0");
                return;
              }
              if (amt > financials.pendingAmount) {
                toast.error(
                  `Amount cannot exceed remaining pending balance of ₹${financials.pendingAmount}`
                );
                return;
              }
              try {
                setIsSubmittingPayment(true);
                await recordPaymentMutation.mutateAsync({
                  bookingId: booking._id,
                  paymentData: {
                    amount: amt,
                    payment_method: paymentMethodInput,
                    notes: paymentNotesInput,
                  },
                });
                onClose();
              } catch {
                // handled by hook
              } finally {
                setIsSubmittingPayment(false);
              }
            }}
            className="space-y-4 pt-2"
          >
            <div className="grid grid-cols-3 gap-2.5 p-3 rounded-xl bg-muted/40 border border-border/80">
              <div className="text-center">
                <p className="text-[10px] uppercase font-semibold text-muted-foreground">
                  Total
                </p>
                <p className="text-sm font-bold text-foreground mt-0.5">
                  ₹{financials.totalDue.toLocaleString()}
                </p>
              </div>
              <div className="text-center border-x border-border/60">
                <p className="text-[10px] uppercase font-semibold text-emerald-500">
                  Paid
                </p>
                <p className="text-sm font-bold text-emerald-500 mt-0.5">
                  ₹{financials.paidAmount.toLocaleString()}
                </p>
              </div>
              <div className="text-center">
                <p className="text-[10px] uppercase font-semibold text-amber-500">
                  Due
                </p>
                <p className="text-sm font-bold text-amber-500 mt-0.5">
                  ₹{financials.pendingAmount.toLocaleString()}
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-semibold">
                  Payment Amount (₹) *
                </Label>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    setPaymentAmountInput(String(financials.pendingAmount))
                  }
                  className="h-6 px-2 text-[11px] font-semibold text-primary hover:bg-primary/10 cursor-pointer"
                >
                  Pay Full Remaining (₹
                  {financials.pendingAmount.toLocaleString()})
                </Button>
              </div>
              <Input
                type="number"
                min="1"
                max={financials.pendingAmount}
                step="any"
                placeholder={`Enter amount up to ₹${financials.pendingAmount}`}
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
                      ₹
                      {Math.max(
                        0,
                        financials.pendingAmount - Number(paymentAmountInput)
                      ).toLocaleString()}
                    </span>
                  </span>
                  <span
                    className={
                      financials.pendingAmount - Number(paymentAmountInput) <= 0
                        ? "text-emerald-500 font-bold"
                        : "text-amber-500 font-medium"
                    }
                  >
                    {financials.pendingAmount - Number(paymentAmountInput) <= 0
                      ? "✓ Full Settlement"
                      : "Partial Installment"}
                  </span>
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Payment Method</Label>
              <Select
                value={paymentMethodInput}
                onValueChange={setPaymentMethodInput}
              >
                <SelectTrigger className="h-10 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="cash">Cash</SelectItem>
                  <SelectItem value="upi">UPI / Online</SelectItem>
                  <SelectItem value="online">Online / Web</SelectItem>
                  <SelectItem value="card">Debit / Credit Card</SelectItem>
                  <SelectItem value="bank_transfer">
                    Bank Transfer / IMPS
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">
                Notes / Transaction Ref (Optional)
              </Label>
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
                onClick={onClose}
                disabled={isSubmittingPayment}
              >
                Cancel
              </Button>
              <LoadingButton
                type="submit"
                size="sm"
                loading={isSubmittingPayment}
                loadingText="Recording..."
                disabled={
                  !paymentAmountInput || Number(paymentAmountInput) <= 0
                }
                className="gradient-sunset text-white font-semibold"
              >
                {`Collect ₹${Number(paymentAmountInput || 0).toLocaleString()}`}
              </LoadingButton>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function AssignBikeDialog({
  booking,
  bikes,
  assignBikeMutation,
  onClose,
}) {
  const [assignBikeId, setAssignBikeId] = useState("");

  const handleClose = () => {
    setAssignBikeId("");
    onClose();
  };

  const assignableBikes = useMemo(() => {
    if (!booking || !booking.cluster_id || !bikes) return [];
    const clusterBikeIds =
      booking.cluster_id.bikes?.map((b) => String(b._id || b)) || [];
    return bikes.filter(
      (b) => clusterBikeIds.includes(String(b._id)) && b.status === "available"
    );
  }, [booking, bikes]);

  const handleAssignBike = async () => {
    if (!booking || !assignBikeId || assignBikeMutation.isPending) return;
    try {
      await assignBikeMutation.mutateAsync({
        id: booking._id,
        bike_id: assignBikeId,
      });
      handleClose();
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <Dialog
      open={!!booking}
      onOpenChange={(open) => {
        if (!open && !assignBikeMutation.isPending) handleClose();
      }}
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
              {booking?.cluster_id?.name || "Cluster Category"}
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
          <Button
            variant="outline"
            disabled={assignBikeMutation.isPending}
            onClick={handleClose}
          >
            Cancel
          </Button>
          <LoadingButton
            loading={assignBikeMutation.isPending}
            loadingText="Assigning..."
            onClick={handleAssignBike}
            className="gradient-sunset font-semibold text-primary-foreground"
            disabled={!assignBikeId}
          >
            Assign Vehicle
          </LoadingButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function ExtensionHistoryDialog({
  chain,
  isGeneratingBill,
  onTripBillClick,
  onViewCard,
  onClose,
}) {
  const rootBooking = chain?.[0];
  const originalFee = rootBooking
    ? calculateLegFinancials(rootBooking).fee
    : 0;
  const totalTripAmount = (chain || []).reduce(
    (acc, b) => acc + calculateLegFinancials(b).fee,
    0
  );
  const totalTripPaid = (chain || []).reduce(
    (acc, b) => acc + calculateLegFinancials(b).paid,
    0
  );
  const remainingDue = (chain || []).reduce(
    (acc, b) => acc + calculateLegFinancials(b).due,
    0
  );

  return (
    <Dialog
      open={!!chain}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg font-bold text-foreground">
            <Repeat className="w-5 h-5 text-indigo-400" />
            <span>Rental Extension History</span>
            {chain && (
              <Badge className="bg-indigo-500/15 text-indigo-400 border border-indigo-500/30 text-xs ml-auto">
                {chain.length - 1} Extension{chain.length - 1 > 1 ? "s" : ""}
              </Badge>
            )}
          </DialogTitle>
          <DialogDescription>
            All linked bookings and extensions for{" "}
            <span className="font-semibold text-foreground">
              {rootBooking?.customer_name ||
                rootBooking?.customers?.name ||
                "Customer"}
            </span>{" "}
            ·{" "}
            {rootBooking?.bikes?.bike_name ||
              rootBooking?.bikes?.model ||
              rootBooking?.vehicle_make_model ||
              "Vehicle"}
          </DialogDescription>
        </DialogHeader>

        {chain && (
          <div className="space-y-4 py-2">
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 p-3 rounded-xl bg-muted/40 border border-border/70 text-xs">
              <div>
                <span className="text-muted-foreground">Original Fee:</span>
                <p className="font-bold text-sm text-foreground">
                  ₹{originalFee.toLocaleString()}
                </p>
              </div>
              <div>
                <span className="text-muted-foreground">Trip Total:</span>
                <p className="font-bold text-sm text-foreground">
                  ₹{totalTripAmount.toLocaleString()}
                </p>
              </div>
              <div>
                <span className="text-muted-foreground">Total Paid:</span>
                <p className="font-bold text-sm text-emerald-400">
                  ₹{totalTripPaid.toLocaleString()}
                </p>
              </div>
              <div>
                <span className="text-muted-foreground">Trip Due:</span>
                <p
                  className={`font-bold text-sm ${
                    remainingDue > 0 ? "text-amber-400" : "text-emerald-400"
                  }`}
                >
                  {remainingDue > 0 ? `₹${remainingDue.toLocaleString()}` : "₹0"}
                </p>
              </div>
              <div>
                <span className="text-muted-foreground">Security Deposit:</span>
                <p className="font-bold text-sm text-indigo-400">
                  ₹{Number(rootBooking?.deposit_amount || 0).toLocaleString()}{" "}
                  (Held)
                </p>
              </div>
            </div>

            <div className="space-y-2.5">
              {chain.map((leg, index) => {
                const isRoot = index === 0;
                const { fee, paid, due, isPaid } = calculateLegFinancials(leg);

                return (
                  <div
                    key={leg._id}
                    className={`p-3.5 rounded-xl border transition-all ${
                      isRoot
                        ? "bg-card border-border/80"
                        : "bg-indigo-500/5 border-indigo-500/30"
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-bold text-foreground">
                            {isRoot
                              ? "📌 Original Booking"
                              : `↳ Extension #${index}`}
                          </span>
                          <span className="font-mono text-[11px] text-muted-foreground">
                            #{leg._id?.slice(-6).toUpperCase()}
                          </span>
                          <Badge
                            className={`${statusColors[leg.status]} border text-[10px]`}
                          >
                            {leg.status}
                          </Badge>
                          <Badge
                            className={`${
                              isPaid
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
                            {leg.start_datetime
                              ? format(
                                  new Date(leg.start_datetime),
                                  "dd MMM yyyy, h:mm a"
                                )
                              : "—"}{" "}
                            →{" "}
                            {leg.end_datetime
                              ? format(
                                  new Date(leg.end_datetime),
                                  "dd MMM yyyy, h:mm a"
                                )
                              : "—"}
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
                            {paid > 0 &&
                              !isPaid &&
                              ` (Paid: ₹${paid.toLocaleString()})`}
                          </p>
                        </div>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => onViewCard(leg._id.slice(-6))}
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
                <LoadingButton
                  size="sm"
                  variant="outline"
                  loading={isGeneratingBill}
                  loadingText="Generating..."
                  onClick={() => onTripBillClick(rootBooking)}
                  className="h-8 sm:h-9 px-3 rounded-xl text-xs font-semibold border-purple-500/40 text-purple-400 bg-purple-500/5 hover:bg-purple-500/15 gap-1.5 cursor-pointer w-full sm:w-auto"
                  title="Download combined receipt for original + all extensions"
                >
                  <Download className="w-3.5 h-3.5 text-purple-400" />
                  <span>Download Trip Bill</span>
                </LoadingButton>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={onClose}
                  className="h-8 sm:h-9 px-3 rounded-xl text-xs cursor-pointer"
                >
                  Close
                </Button>
              </div>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function ExtendRentalForm({ extendBookingTarget, extendMutation, onClose }) {
  const [extendData, setExtendData] = useState(() => ({
    new_end_datetime: toLocalISO(extendBookingTarget.end_datetime),
    extra_amount: "",
    payment_status: "pending",
    payment_method: "cash",
    notes: "",
  }));
  const [availabilityState, setAvailabilityState] = useState({
    checkedFor: "",
    message: "",
    isAvailable: null,
  });
  const [extendErrors, setExtendErrors] = useState({});
  const [isChecking, setIsChecking] = useState(false);
  const { checkAvailability } = useBikeAvailability();

  const isEndInvalid = useMemo(() => {
    if (!extendBookingTarget || !extendData.new_end_datetime) return true;
    const oldEnd = new Date(extendBookingTarget.end_datetime);
    const newEnd = new Date(extendData.new_end_datetime);
    return isNaN(newEnd.getTime()) || newEnd <= oldEnd;
  }, [extendBookingTarget, extendData.new_end_datetime]);

  useEffect(() => {
    if (!extendBookingTarget || !extendData.new_end_datetime || isEndInvalid) {
      return;
    }

    const targetEndValue = extendData.new_end_datetime;
    const bikeId =
      extendBookingTarget.bike_id?._id || extendBookingTarget.bike_id;
    const oldEnd = new Date(extendBookingTarget.end_datetime);
    const newEnd = new Date(targetEndValue);

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      const result = await checkAvailability(
        bikeId,
        oldEnd,
        newEnd,
        false,
        extendBookingTarget._id,
        controller.signal
      );

      if (result?.cancelled || controller.signal.aborted) return;

      if (!result.isAvailable) {
        let message = result.message || "❌ Bike not available";
        if (result.bookedFrom) {
          const from = format(
            new Date(result.bookedFrom),
            "dd/MM/yyyy hh:mm a"
          );
          const to = format(new Date(result.bookedTo), "dd/MM/yyyy hh:mm a");
          message = `❌ Already booked: ${from} to ${to}`;
        }
        setAvailabilityState({
          checkedFor: targetEndValue,
          message,
          isAvailable: false,
        });
      } else {
        setAvailabilityState({
          checkedFor: targetEndValue,
          message: "✅ Bike available",
          isAvailable: true,
        });
      }
    }, 350);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [
    extendBookingTarget,
    extendData.new_end_datetime,
    isEndInvalid,
    checkAvailability,
  ]);

  const isDirtyEnd =
    extendData.new_end_datetime === toLocalISO(extendBookingTarget.end_datetime);
  const extendMessage =
    isEndInvalid && !isDirtyEnd
      ? "⚠️ New end must be after current end"
      : availabilityState.checkedFor === extendData.new_end_datetime
      ? availabilityState.message
      : "";
  const isExtendAvailable =
    !isEndInvalid &&
    availabilityState.checkedFor === extendData.new_end_datetime &&
    availabilityState.isAvailable === true;

  const handleExtendRental = async () => {
    if (extendMutation.isPending || isChecking || !extendBookingTarget) return;

    const errors = {};
    if (!extendData.new_end_datetime) {
      errors.new_end_datetime = "Please select New End Date/Time";
    } else if (isEndInvalid) {
      errors.new_end_datetime = "New End Date/Time must be after current end";
    }

    const extraAmt = Number(extendData.extra_amount);
    if (
      extendData.extra_amount === "" ||
      extendData.extra_amount === null ||
      extendData.extra_amount === undefined
    ) {
      errors.extra_amount = "Please enter extra amount";
    } else if (Number.isNaN(extraAmt) || extraAmt < 0) {
      errors.extra_amount = "Extra amount cannot be negative";
    }

    setExtendErrors(errors);
    const firstError = Object.values(errors)[0];
    if (firstError) {
      toast.error(firstError);
      return;
    }

    if (
      availabilityState.checkedFor === extendData.new_end_datetime &&
      availabilityState.isAvailable === false
    ) {
      toast.error(extendMessage || "Cannot extend — bike not available");
      return;
    }

    const oldEnd = new Date(extendBookingTarget.end_datetime);
    const newEnd = new Date(extendData.new_end_datetime);
    const bikeId =
      extendBookingTarget.bike_id?._id || extendBookingTarget.bike_id;

    try {
      setIsChecking(true);
      const result = await checkAvailability(
        bikeId,
        oldEnd,
        newEnd,
        false,
        extendBookingTarget._id
      );

      if (!result.isAvailable) {
        if (result.bookedFrom) {
          const from = format(
            new Date(result.bookedFrom),
            "dd/MM/yyyy hh:mm a"
          );
          const to = format(new Date(result.bookedTo), "dd/MM/yyyy hh:mm a");
          toast.error(`Bike already booked: ${from} to ${to}`);
        } else {
          toast.error(result.message || "Bike not available");
        }
        return;
      }
    } finally {
      setIsChecking(false);
    }

    await extendMutation.mutateAsync({
      id: extendBookingTarget._id,
      data: {
        new_end_datetime: newEnd.toISOString(),
        extra_amount: extraAmt,
        payment_status: extendData.payment_status || "pending",
        payment_method: extendData.payment_method || "cash",
        notes: extendData.notes || "",
      },
    });
  };

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label>
          New End Date/Time <span className="text-red-500">*</span>
        </Label>
        <Input
          type="datetime-local"
          className={
            extendErrors.new_end_datetime
              ? "border-red-500 ring-1 ring-red-500/30"
              : ""
          }
          value={extendData.new_end_datetime}
          onChange={(e) => {
            setExtendData({
              ...extendData,
              new_end_datetime: e.target.value,
            });
            setExtendErrors((prev) => ({ ...prev, new_end_datetime: "" }));
          }}
        />
        {extendErrors.new_end_datetime && (
          <p className="text-xs text-red-500 mt-1">
            {extendErrors.new_end_datetime}
          </p>
        )}
      </div>

      <div className="space-y-2">
        <Label>
          Extra Amount (₹) <span className="text-red-500">*</span>
        </Label>
        <Input
          type="number"
          min="0"
          placeholder="Enter extra amount"
          className={
            extendErrors.extra_amount
              ? "border-red-500 ring-1 ring-red-500/30"
              : ""
          }
          value={extendData.extra_amount}
          onChange={(e) => {
            setExtendData({ ...extendData, extra_amount: e.target.value });
            setExtendErrors((prev) => ({ ...prev, extra_amount: "" }));
          }}
        />
        {extendErrors.extra_amount && (
          <p className="text-xs text-red-500 mt-1">
            {extendErrors.extra_amount}
          </p>
        )}

        <div className="space-y-2 pt-1">
          <Label>Extension Payment Option</Label>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() =>
                setExtendData({ ...extendData, payment_status: "pending" })
              }
              className={`px-3 py-2 text-xs rounded-lg border font-medium transition-all text-left ${
                extendData.payment_status === "pending"
                  ? "border-amber-500 bg-amber-500/10 text-amber-300"
                  : "border-border bg-card/50 text-muted-foreground hover:bg-muted/40"
              }`}
            >
              <div className="font-semibold">Collect Later</div>
              <div className="text-[10px] opacity-75">
                Add to pending due
              </div>
            </button>
            <button
              type="button"
              onClick={() =>
                setExtendData({ ...extendData, payment_status: "paid" })
              }
              className={`px-3 py-2 text-xs rounded-lg border font-medium transition-all text-left ${
                extendData.payment_status === "paid"
                  ? "border-emerald-500 bg-emerald-500/10 text-emerald-300"
                  : "border-border bg-card/50 text-muted-foreground hover:bg-muted/40"
              }`}
            >
              <div className="font-semibold">Paid Now</div>
              <div className="text-[10px] opacity-75">
                Collected upfront
              </div>
            </button>
          </div>
        </div>

        {extendData.payment_status === "paid" && (
          <div className="space-y-1.5 pt-1">
            <Label className="text-xs">Payment Mode</Label>
            <Select
              value={extendData.payment_method}
              onValueChange={(v) =>
                setExtendData({ ...extendData, payment_method: v })
              }
            >
              <SelectTrigger className="h-9 text-xs">
                <SelectValue />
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
        )}

        {extendMessage && (
          <div
            className={`p-3 rounded-lg text-sm border ${
              isExtendAvailable
                ? "bg-green-500/10 border-green-500 text-green-400"
                : "bg-red-500/10 border-red-500 text-red-400"
            }`}
          >
            {extendMessage}
          </div>
        )}
      </div>

      <div className="flex justify-end gap-2">
        <Button
          variant="outline"
          disabled={extendMutation.isPending || isChecking}
          onClick={onClose}
        >
          Cancel
        </Button>
        <LoadingButton
          className="bg-blue-600 hover:bg-blue-700"
          loading={extendMutation.isPending || isChecking}
          loadingText={isChecking ? "Checking..." : "Extending..."}
          onClick={handleExtendRental}
        >
          Extend Rental
        </LoadingButton>
      </div>
    </div>
  );
}

export function ExtendRentalDialog({
  extendBookingTarget,
  extendMutation,
  onClose,
}) {
  return (
    <Dialog
      open={!!extendBookingTarget}
      onOpenChange={(open) => {
        if (!open && !extendMutation.isPending) onClose();
      }}
    >
      <DialogContent className="max-w-md">
        <DialogTitle>Extend Rental</DialogTitle>
        {extendBookingTarget && (
          <ExtendRentalForm
            key={extendBookingTarget._id}
            extendBookingTarget={extendBookingTarget}
            extendMutation={extendMutation}
            onClose={onClose}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

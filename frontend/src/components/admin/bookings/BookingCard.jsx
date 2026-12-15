import { memo } from "react";
import { format } from "date-fns";
import { toast } from "sonner";
import { openAuthenticatedPdf } from "../../../hooks/useSignCare";
import AuthenticatedImage from "../../common/AuthenticatedImage";
import {
  Phone,
  Calendar,
  Clock,
  CheckCircle,
  XCircle,
  Play,
  Edit,
  Globe,
  Store,
  User,
  MapPin,
  CreditCard,
  IndianRupee,
  ChevronDown,
  ChevronUp,
  Bike,
  Repeat,
  ArrowLeft,
  Download,
  FileCheck2,
  ShieldCheck,
  ExternalLink,
} from "lucide-react";
import { Card, CardContent } from "../../ui/card";
import { Badge } from "../../ui/badge";
import { Button } from "../../ui/button";
import { LoadingButton } from "../../ui/loading-button";
import {
  statusColors,
  sourceColors,
  paymentStatusColors,
  statusActions,
  getSourceLabel,
} from "./bookingConstants";

const sourceIcons = {
  online: <Globe className="w-3 h-3" />,
  admin: <Store className="w-3 h-3" />,
  partner: <User className="w-3 h-3" />,
};

const BookingCard = memo(function BookingCard({
  booking,
  areaName,
  isMultiArea,
  extensionChain,
  isExpanded,
  isAdminOnly,
  actionLoadingKey,
  isGeneratingBill,
  fetchingBillId,
  debouncedSearch,
  onToggleExpand,
  onClearSearch,
  onOpenExtensionChain,
  onBillClick,
  onTripBillClick,
  onEditBooking,
  onOpenExtend,
  onMarkPaid,
  onStatusUpdate,
  onCollectPayment,
  onAssignBike,
  onPreviewImage,
}) {
  const isOnline = booking.booking_source === "online";
  const isPartner = booking.booking_source === "partner";
  const cardFinancials = booking._financials;
  const { isNew, totalDue, pendingAmount, paidAmount } = cardFinancials;

  const canCollectPayment =
    isNew && pendingAmount > 0 && booking.status !== "cancelled";
  const canMarkPaidOld =
    !isNew && booking.payment_status !== "paid" && booking.status !== "cancelled";

  const isCompleted = booking.status === "completed";
  const returnScreenshot =
    booking.deposit_return_screenshot || booking.payment_screenshot;
  const cardEffectiveDeposit =
    (booking.deposit_amount || 0) > 0
      ? booking.deposit_amount
      : booking.deposit_held_in?.deposit_amount ||
        booking.parent_booking_id?.deposit_amount ||
        0;
  const cardTotalDeductions =
    (Number(booking.fuel_amount) || 0) +
    (Number(booking.extra_hours) || 0) +
    (Number(booking.penalty_amount) || 0) +
    (Number(booking.challan_amount) || 0) +
    (Number(booking.damage_cost) || 0);
  const cardRefundedAmount =
    booking.deposit_refund_amount !== undefined &&
    booking.deposit_refund_amount !== null
      ? Number(booking.deposit_refund_amount)
      : Math.max(0, cardEffectiveDeposit - cardTotalDeductions);

  const rawBikeName =
    booking.bikes?.bike_name ||
    booking.bikes?.model ||
    booking.vehicle_make_model ||
    (booking.cluster_id ? booking.cluster_id.name : "—");
  const cleanedBikeName =
    (rawBikeName ? rawBikeName.replace(/^undefined\s*/i, "").trim() : "") ||
    (booking.cluster_id ? booking.cluster_id.name : "Bike");

  const isLegChain = Array.isArray(extensionChain) && extensionChain.length > 1;
  const legIndex = isLegChain
    ? extensionChain.findIndex((b) => String(b._id) === String(booking._id))
    : -1;

  const isThisBillLoading = isGeneratingBill && fetchingBillId === booking._id;
  const isThisTripBillLoading =
    isGeneratingBill && fetchingBillId === `trip:${booking._id}`;
  const isPaidLoading = actionLoadingKey === `paid:${booking._id}`;

  const utilityButtons = (
    <>
      <LoadingButton
        size="sm"
        variant="outline"
        loading={isThisBillLoading}
        loadingText="Saving..."
        disabled={isGeneratingBill}
        onClick={() => onBillClick(booking)}
        className="h-8 sm:h-9 px-2.5 sm:px-3.5 rounded-xl text-xs font-medium border-border/80 text-muted-foreground hover:text-foreground hover:bg-muted/50 gap-1.5 cursor-pointer"
      >
        <Download className="w-3.5 h-3.5" />
        <span>Bill</span>
      </LoadingButton>

      {(booking.status === "active" ||
        booking.status === "confirmed" ||
        booking.status === "pending" ||
        (booking.status === "completed" && isAdminOnly)) && (
        <Button
          size="sm"
          variant="outline"
          onClick={() => onEditBooking(booking)}
          className="h-8 sm:h-9 px-2.5 sm:px-3.5 rounded-xl text-xs font-medium border-border/80 text-muted-foreground hover:text-foreground hover:bg-muted/50 gap-1.5 cursor-pointer"
        >
          <Edit className="w-3.5 h-3.5" />
          <span>Edit</span>
        </Button>
      )}

      {(booking.status === "active" ||
        booking.status === "confirmed" ||
        booking.status === "pending") &&
        !booking.has_extension && (
          <Button
            size="sm"
            variant="outline"
            className="h-8 sm:h-9 px-2.5 sm:px-3.5 rounded-xl text-xs font-medium border-blue-500/40 text-blue-400 bg-blue-500/5 hover:bg-blue-500/15 gap-1.5 cursor-pointer"
            onClick={() => onOpenExtend(booking)}
          >
            <Clock className="w-3.5 h-3.5 text-blue-400" />
            <span>Extend</span>
          </Button>
        )}

      {(booking.is_extension || booking.has_extension) && (
        <LoadingButton
          size="sm"
          variant="outline"
          loading={isThisTripBillLoading}
          loadingText="Saving..."
          disabled={isGeneratingBill}
          onClick={() => onTripBillClick(booking)}
          className="h-8 sm:h-9 px-2.5 sm:px-3.5 rounded-xl text-xs font-medium border-purple-500/40 text-purple-400 bg-purple-500/5 hover:bg-purple-500/15 gap-1.5 cursor-pointer"
          title="Combined receipt for original booking + extensions"
        >
          <Download className="w-3.5 h-3.5 text-purple-400" />
          <span>Trip Bill</span>
        </LoadingButton>
      )}

      {debouncedSearch && (
        <Button
          size="sm"
          variant="outline"
          onClick={onClearSearch}
          className="h-8 sm:h-9 px-2.5 sm:px-3.5 rounded-xl text-xs font-semibold border-primary/40 text-primary bg-primary/5 hover:bg-primary/15 gap-1.5 cursor-pointer shadow-sm"
          title="Back to all bookings"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>All Bookings</span>
        </Button>
      )}

      {canMarkPaidOld && (
        <LoadingButton
          size="sm"
          variant="outline"
          loading={isPaidLoading}
          loadingText="Saving..."
          onClick={() => onMarkPaid(booking._id)}
          className="h-8 sm:h-9 px-2.5 sm:px-3.5 rounded-xl text-xs font-medium border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/10 gap-1.5 cursor-pointer"
        >
          <CreditCard className="w-3.5 h-3.5" />
          <span>Paid</span>
        </LoadingButton>
      )}

      {statusActions[booking.status]
        ?.filter((a) => a.next === "cancelled")
        .map((action) => {
          const isCancelLoading =
            actionLoadingKey === `${action.next}:${booking._id}`;
          return (
            <LoadingButton
              key={action.next}
              size="sm"
              variant="outline"
              loading={isCancelLoading}
              loadingText="Cancelling..."
              disabled={Boolean(actionLoadingKey)}
              onClick={() => onStatusUpdate(booking._id, action.next)}
              className="h-8 sm:h-9 px-2 sm:px-3.5 rounded-full sm:rounded-xl text-xs font-medium border-red-500/40 text-red-400 bg-red-500/5 hover:bg-red-500/15 gap-1.5 cursor-pointer"
              title="Cancel Booking"
            >
              <XCircle className="w-3.5 h-3.5 text-red-400" />
              <span className="hidden sm:inline">Cancel</span>
            </LoadingButton>
          );
        })}
    </>
  );

  const primaryButtons = (
    <>
      {canCollectPayment && (
        <Button
          size="sm"
          onClick={() => onCollectPayment(booking, pendingAmount)}
          className="h-9 sm:h-9 px-4 rounded-xl text-xs font-bold bg-[#261c0d] hover:bg-[#332512] text-[#facc15] border border-[#facc15]/40 hover:border-[#facc15]/70 flex items-center justify-center gap-1.5 shadow-sm transition-all cursor-pointer flex-1 sm:flex-initial"
        >
          <IndianRupee className="w-3.5 h-3.5 text-[#facc15]" />
          <span>Collect ₹{pendingAmount.toLocaleString()}</span>
        </Button>
      )}

      {!booking.bike_id && booking.cluster_id && (
        <Button
          size="sm"
          onClick={() => onAssignBike(booking)}
          className="h-9 sm:h-9 px-4 rounded-xl text-xs font-bold bg-orange-500 hover:bg-orange-600 text-white flex items-center justify-center gap-1.5 shadow-md shadow-orange-500/25 transition-all cursor-pointer flex-1 sm:flex-initial"
        >
          <Bike className="w-3.5 h-3.5" />
          <span>Assign Bike</span>
        </Button>
      )}

      {statusActions[booking.status]
        ?.filter((a) => a.next !== "cancelled")
        .map((action) => {
          const isActionLoading =
            actionLoadingKey === `${action.next}:${booking._id}`;
          return (
            <LoadingButton
              key={action.next}
              size="sm"
              loading={isActionLoading}
              loadingText={
                action.next === "confirmed" ? "Confirming..." : "Updating..."
              }
              disabled={Boolean(actionLoadingKey)}
              onClick={() => onStatusUpdate(booking._id, action.next)}
              className="h-9 sm:h-9 px-4 rounded-xl text-xs font-bold gradient-sunset text-primary-foreground flex items-center justify-center gap-1.5 shadow-sm transition-all cursor-pointer flex-1 sm:flex-initial"
            >
              {action.next === "active" ? (
                <Play className="w-3.5 h-3.5 fill-current" />
              ) : (
                <CheckCircle className="w-3.5 h-3.5" />
              )}
              <span>{action.label}</span>
            </LoadingButton>
          );
        })}
    </>
  );

  return (
    <Card
      className={`group overflow-hidden border transition-all duration-200 hover:shadow-lg ${
        isOnline
          ? "border-l-4 border-l-blue-500 border-border"
          : isPartner
            ? "border-l-4 border-l-purple-500 border-border"
            : "border-l-4 border-l-orange-500 border-border"
      }`}
    >
      <CardContent className="p-0">
        {/* Card Header */}
        <div className="flex items-center justify-between px-4 py-2 bg-muted/30 border-b border-border/50">
          <div className="flex items-center gap-2 flex-wrap">
            {areaName && (
              <Badge
                variant="outline"
                className={`text-[11px] font-semibold gap-1 px-2.5 py-0.5 rounded-full shadow-sm transition-all ${
                  isMultiArea
                    ? "bg-amber-500/25 text-amber-300 border-amber-500/70 ring-2 ring-amber-500/40 font-bold"
                    : "bg-amber-500/10 text-amber-400 border-amber-500/30"
                }`}
              >
                <MapPin className="w-3 h-3 text-amber-400 shrink-0" />
                <span>{areaName}</span>
              </Badge>
            )}

            <Badge
              className={`${
                sourceColors[booking.booking_source] ||
                "bg-muted text-muted-foreground"
              } border text-[11px] gap-1`}
            >
              {sourceIcons[booking.booking_source]}
              {getSourceLabel(booking.booking_source)}
            </Badge>

            {booking.lead_source && booking.lead_source !== "other" && (
              <span className="text-[11px] text-muted-foreground capitalize hidden sm:inline">
                via {booking.lead_source.replace("_", " ")}
                {booking.source_name ? ` · ${booking.source_name}` : ""}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {booking.esign?.signed_document_url && (
              <button
                type="button"
                onClick={async () => {
                  try {
                    await openAuthenticatedPdf(
                      `/esign/document/${encodeURIComponent(booking._id)}`,
                      `Pipip_Agreement_${String(booking._id).slice(-8)}.pdf`
                    );
                  } catch (e) {
                    toast.error(e.message || "Could not open Agreement PDF");
                  }
                }}
                className="inline-flex items-center gap-1 h-8 sm:h-9 px-2.5 sm:px-3.5 rounded-xl text-xs font-medium border border-emerald-500/40 text-emerald-500 bg-emerald-500/5 hover:bg-emerald-500/15 transition-colors cursor-pointer"
                title="View Signed Rental Agreement PDF"
              >
                <FileCheck2 className="w-3.5 h-3.5" />
                <span>Agreement</span>
              </button>
            )}

            <Badge className={`${statusColors[booking.status]} border text-[11px]`}>
              {booking.status}
            </Badge>

            {(isLegChain || booking.is_extension || booking.has_extension) && (
              <Badge
                className="bg-indigo-500/15 text-indigo-400 border border-indigo-500/30 text-[11px] gap-1 cursor-pointer hover:bg-indigo-500/25 transition-all shadow-sm"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenExtensionChain(booking, extensionChain);
                }}
                title="Click to view all extensions in this rental"
              >
                <Repeat className="w-3 h-3 text-indigo-400" />
                <span>
                  {isLegChain
                    ? booking.is_extension
                      ? `Ext Leg ${legIndex > 0 ? legIndex : 1}/${extensionChain.length - 1}`
                      : `${extensionChain.length - 1} Extension${extensionChain.length - 1 > 1 ? "s" : ""}`
                    : booking.is_extension
                      ? "Extension"
                      : "Extended"}
                </span>
              </Badge>
            )}

            {!booking.is_extension &&
              !booking.has_extension &&
              booking.is_extended && (
                <Badge className="bg-blue-500 text-white">Extended</Badge>
              )}

            {!isNew ? (
              <Badge
                className={`${
                  paymentStatusColors[booking.payment_status || "pending"]
                } border text-[11px] gap-1`}
              >
                <CreditCard className="w-3 h-3" />
                {booking.payment_status === "paid"
                  ? "Paid"
                  : booking.payment_status === "failed"
                    ? "Failed"
                    : "Pending"}
              </Badge>
            ) : pendingAmount > 0 ? (
              <Badge className="bg-amber-500/15 text-amber-400 border-amber-500/40 text-[11px] gap-1 font-semibold">
                <CreditCard className="w-3 h-3" />
                <span className="hidden sm:inline">
                  {paidAmount > 0 ? "Partial · " : "Pending · "}₹
                  {pendingAmount.toLocaleString()} Due
                </span>
                <span className="inline sm:hidden">
                  ₹{pendingAmount.toLocaleString()} Due
                </span>
              </Badge>
            ) : (
              <Badge className="bg-emerald-500/15 text-emerald-400 border-emerald-500/40 text-[11px] gap-1 font-semibold">
                <CreditCard className="w-3 h-3" />
                Paid
              </Badge>
            )}

            {debouncedSearch && (
              <Button
                size="sm"
                variant="ghost"
                onClick={(e) => {
                  e.stopPropagation();
                  onClearSearch();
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
          {/* Row 1: 4 Data Columns */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-y-4 gap-x-4 sm:gap-6">
            {/* 1. CUSTOMER */}
            <div className="space-y-0.5">
              <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                Customer
              </p>
              <p className="font-bold text-foreground text-sm sm:text-base truncate">
                {booking.customer_name || booking.customers?.name || "—"}
              </p>
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground mt-0.5">
                <Phone className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">
                  {booking.contact_number || booking.customers?.phone || "—"}
                </span>
              </div>
              <div className="flex items-center gap-1.5 flex-wrap pt-1">
                {(booking.customers?.aadhaar_kyc?.status === "verified" ||
                  booking.customer_id?.aadhaar_kyc?.status === "verified") && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500 border border-emerald-500/30">
                    <ShieldCheck className="w-2.5 h-2.5" />{" "}
                    {booking.customers?.aadhaar_kyc?.masked_aadhaar ||
                      booking.customer_id?.aadhaar_kyc?.masked_aadhaar ||
                      "Aadhaar KYC"}{" "}
                    ✓
                  </span>
                )}
                {(booking.customers?.dl_kyc?.status === "verified" ||
                  booking.customer_id?.dl_kyc?.status === "verified") && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 border border-cyan-500/30">
                    DL:{" "}
                    {booking.customers?.dl_kyc?.dl_number ||
                      booking.customer_id?.dl_kyc?.dl_number ||
                      "Verified"}{" "}
                    ✓
                  </span>
                )}
                {booking.esign?.status === "completed" ? (
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-500/15 text-blue-500 border border-blue-500/30">
                    <FileCheck2 className="w-2.5 h-2.5" /> eSign ✓
                  </span>
                ) : booking.esign?.status === "pending" ? (
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-500 border border-amber-500/30">
                    <FileCheck2 className="w-2.5 h-2.5" /> eSign Pending
                  </span>
                ) : null}
              </div>
            </div>

            {/* 2. BIKE */}
            <div className="space-y-0.5">
              <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                Bike
              </p>
              <p className="font-bold text-foreground text-sm sm:text-base truncate">
                {cleanedBikeName}
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">
                {booking.bikes?.number_plate ||
                  (booking.cluster_id ? "Not Assigned" : "—")}
              </p>
              {areaName && (
                <p className="text-[11px] text-amber-400 flex items-center gap-1 font-medium mt-0.5">
                  <MapPin className="w-2.5 h-2.5 shrink-0 text-amber-400" />
                  <span className="truncate">{areaName}</span>
                </p>
              )}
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
              {!isNew ? (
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
              ) : (
                <>
                  <p className="text-lg sm:text-xl font-bold text-foreground">
                    ₹ {totalDue || booking.total_amount}
                  </p>
                  {pendingAmount > 0 ? (
                    <div className="pt-0.5">
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#261c0d] text-[#facc15] border border-[#facc15]/40 shadow-sm">
                        <IndianRupee className="w-3 h-3 text-[#facc15]" /> Due: ₹
                        {pendingAmount.toLocaleString()}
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
              )}
            </div>
          </div>

          {/* Row 2: Actions Bar */}
          <div className="w-full pt-3.5 mt-3 border-t border-border/40">
            <div className="hidden sm:flex items-center justify-between w-full gap-2">
              <Button
                size="sm"
                variant="ghost"
                onClick={() => onToggleExpand(booking._id)}
                className="text-muted-foreground hover:text-foreground text-xs font-semibold gap-1.5 px-2 h-9 cursor-pointer"
              >
                {isExpanded ? (
                  <ChevronUp className="w-4 h-4" />
                ) : (
                  <ChevronDown className="w-4 h-4" />
                )}
                <span>{isExpanded ? "Collapse" : "View"}</span>
              </Button>

              <div className="flex items-center gap-2 flex-wrap">
                {utilityButtons}
                {primaryButtons}
              </div>
            </div>

            <div className="flex sm:hidden flex-col w-full gap-2.5">
              <div className="flex items-center justify-between gap-1 w-full">
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => onToggleExpand(booking._id)}
                  className="h-8 px-2 text-xs font-semibold text-muted-foreground hover:text-foreground gap-1 cursor-pointer"
                >
                  {isExpanded ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                  <span>{isExpanded ? "Collapse" : "View"}</span>
                </Button>
                <div className="flex items-center gap-1.5">{utilityButtons}</div>
              </div>

              {(canCollectPayment ||
                (!booking.bike_id && booking.cluster_id) ||
                statusActions[booking.status]?.some(
                  (a) => a.next !== "cancelled"
                )) && (
                <div className="flex items-center gap-2.5 w-full pt-0.5">
                  {primaryButtons}
                </div>
              )}
            </div>
          </div>

          {/* Expanded Details */}
          {isExpanded && (
            <div className="overflow-hidden">
              <div className="mt-4 pt-4 border-t border-border/50 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 text-sm">
                <div className="col-span-2 sm:col-span-1 min-w-0">
                  <span className="text-xs text-muted-foreground uppercase">
                    Email
                  </span>
                  <p className="font-medium text-xs sm:text-sm break-all">
                    {booking.customer_email || booking.customers?.email || "—"}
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
                    {Array.isArray(booking.payments) &&
                    booking.payments.length > 1
                      ? booking.payments
                          .map(
                            (p) =>
                              `${p.payment_method} ₹${Number(
                                p.amount
                              ).toLocaleString()}`
                          )
                          .join(" + ")
                      : booking.payment_method || "—"}{" "}
                    · {booking.payment_status || "pending"}
                  </p>
                </div>
                <div>
                  <span className="text-xs text-muted-foreground uppercase">
                    Lead Source
                  </span>
                  <p className="font-medium capitalize">
                    {booking.lead_source?.replace("_", " ") || "—"}
                  </p>
                </div>
                <div>
                  <span className="text-xs text-muted-foreground uppercase">
                    Source Name
                  </span>
                  <p className="font-medium">{booking.source_name || "—"}</p>
                </div>
                <div>
                  <span className="text-xs text-muted-foreground uppercase">
                    Account Manager
                  </span>
                  <p className="font-medium">{booking.account_manager || "—"}</p>
                </div>
                <div>
                  <span className="text-xs text-muted-foreground uppercase">
                    Deposit
                  </span>
                  <p className="font-medium">
                    ₹{booking.deposit_amount?.toLocaleString() || 0}
                  </p>
                </div>
                <div>
                  <span className="text-xs text-muted-foreground uppercase">
                    Fuel Qty
                  </span>
                  <p className="font-medium">{booking.fuel_quantity} L</p>
                </div>

                {(isCompleted ||
                  (booking.fuel_out_liters !== undefined &&
                    booking.fuel_out_liters !== null)) && (
                  <div>
                    <span className="text-xs text-muted-foreground uppercase">
                      Fuel Out
                    </span>
                    <p className="font-medium">
                      {booking.fuel_out_liters !== undefined &&
                      booking.fuel_out_liters !== null
                        ? `${booking.fuel_out_liters} L`
                        : "—"}
                    </p>
                  </div>
                )}

                {(isCompleted ||
                  (booking.fuel_in_liters !== undefined &&
                    booking.fuel_in_liters !== null)) && (
                  <div>
                    <span className="text-xs text-muted-foreground uppercase">
                      Fuel In
                    </span>
                    <p className="font-medium">
                      {booking.fuel_in_liters !== undefined &&
                      booking.fuel_in_liters !== null
                        ? `${booking.fuel_in_liters} L`
                        : "—"}
                    </p>
                  </div>
                )}

                {(isCompleted ||
                  (booking.km_in !== undefined && booking.km_in !== null)) && (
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

                {(isCompleted ||
                  (booking.km_out !== undefined && booking.km_out !== null)) && (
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

                {(isCompleted ||
                  (booking.km_in !== undefined &&
                    booking.km_in !== null &&
                    booking.km_out !== undefined &&
                    booking.km_out !== null &&
                    booking.km_out >= booking.km_in)) && (
                  <div>
                    <span className="text-xs text-muted-foreground uppercase">
                      KM Driven
                    </span>
                    <p className="font-medium text-primary">
                      {booking.km_in !== undefined &&
                      booking.km_in !== null &&
                      booking.km_out !== undefined &&
                      booking.km_out !== null
                        ? booking.km_out >= booking.km_in
                          ? `${booking.km_out - booking.km_in} km`
                          : "Invalid"
                        : "—"}
                    </p>
                  </div>
                )}

                {(() => {
                  const cust = booking.customers || booking.customer_id || {};
                  const aadhaarKyc = cust.aadhaar_kyc;
                  const aadhaarPhoto =
                    aadhaarKyc?.photo_url || cust.aadhaar_image_url || null;
                  const licensePhoto =
                    cust.dl_kyc?.photo_url || cust.license_image_url || null;
                  const hasAadhaarVerified = aadhaarKyc?.status === "verified";
                  const hasPanVerified = cust.pan_kyc?.status === "verified";
                  const hasDlVerified = cust.dl_kyc?.status === "verified";
                  if (
                    !hasAadhaarVerified &&
                    !aadhaarPhoto &&
                    !licensePhoto &&
                    !hasPanVerified &&
                    !hasDlVerified
                  ) {
                    return null;
                  }
                  return (
                    <div className="col-span-2 sm:col-span-3 lg:col-span-4 rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-3 space-y-2">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                          <ShieldCheck className="w-3.5 h-3.5" />
                          Aadhaar &amp; KYC Documents
                        </span>
                        <div className="flex items-center gap-3 flex-wrap">
                          {aadhaarKyc?.aadhaar_pdf_url && (
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  const path = cust._id
                                    ? `/kyc/aadhaar/pdf/customer/${encodeURIComponent(cust._id)}`
                                    : `/kyc/aadhaar/pdf/transaction/${encodeURIComponent(aadhaarKyc.transaction_id)}`;
                                  await openAuthenticatedPdf(path, "aadhaar_kyc.pdf");
                                } catch (e) {
                                  toast.error(e.message || "Could not open Aadhaar PDF");
                                }
                              }}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
                            >
                              <ExternalLink className="w-3 h-3" /> Aadhaar PDF
                            </button>
                          )}
                          {(cust.dl_kyc?.dl_pdf_url || hasDlVerified) && (
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  const path = cust._id
                                    ? `/kyc/aadhaar/dl-pdf/customer/${encodeURIComponent(cust._id)}`
                                    : `/kyc/aadhaar/dl-pdf/transaction/${encodeURIComponent(cust.dl_kyc?.transaction_id || aadhaarKyc?.transaction_id)}`;
                                  await openAuthenticatedPdf(path, "driving_licence_kyc.pdf");
                                } catch (e) {
                                  toast.error(e.message || "Could not open Driving Licence PDF");
                                }
                              }}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                            >
                              <ExternalLink className="w-3 h-3" /> License PDF
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="flex flex-col sm:flex-row gap-3 items-start text-xs">
                        <div className="flex items-center gap-2 shrink-0">
                          {aadhaarPhoto && (
                            <button
                              type="button"
                              onClick={() =>
                                onPreviewImage(
                                  cust._id
                                    ? {
                                        endpointPath: `/kyc/aadhaar/photo/customer/${encodeURIComponent(cust._id)}?doc=aadhaar`,
                                        alt: "Aadhaar",
                                      }
                                    : aadhaarPhoto
                                )
                              }
                              className="group relative rounded-lg overflow-hidden border border-emerald-500/30 bg-background cursor-pointer"
                              title="Click to enlarge Aadhaar image"
                            >
                              <AuthenticatedImage
                                endpointPath={
                                  cust._id
                                    ? `/kyc/aadhaar/photo/customer/${encodeURIComponent(cust._id)}?doc=aadhaar`
                                    : null
                                }
                                fallbackSrc={aadhaarPhoto}
                                alt="Aadhaar"
                                className="w-16 h-20 object-cover group-hover:scale-105 transition-transform"
                              />
                              <span className="block text-[9px] font-semibold text-center bg-muted/80 py-0.5 px-1">
                                Aadhaar
                              </span>
                            </button>
                          )}
                          {licensePhoto && (
                            <button
                              type="button"
                              onClick={() =>
                                onPreviewImage(
                                  cust._id
                                    ? {
                                        endpointPath: `/kyc/aadhaar/photo/customer/${encodeURIComponent(cust._id)}?doc=dl`,
                                        alt: "License",
                                      }
                                    : licensePhoto
                                )
                              }
                              className="group relative rounded-lg overflow-hidden border border-border bg-background cursor-pointer"
                              title="Click to enlarge License image"
                            >
                              <AuthenticatedImage
                                endpointPath={
                                  cust._id
                                    ? `/kyc/aadhaar/photo/customer/${encodeURIComponent(cust._id)}?doc=dl`
                                    : null
                                }
                                fallbackSrc={licensePhoto}
                                alt="License"
                                className="w-16 h-20 object-cover group-hover:scale-105 transition-transform"
                              />
                              <span className="block text-[9px] font-semibold text-center bg-muted/80 py-0.5 px-1">
                                License
                              </span>
                            </button>
                          )}
                        </div>
                        <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-4 gap-y-1 w-full">
                          {hasAadhaarVerified && (
                            <>
                              <div>
                                <span className="text-muted-foreground">Aadhaar No:</span>{" "}
                                <strong className="font-mono text-emerald-600 dark:text-emerald-400">
                                  {aadhaarKyc.masked_aadhaar || "Verified"}
                                </strong>
                              </div>
                              {aadhaarKyc.verified_name && (
                                <div>
                                  <span className="text-muted-foreground">Name:</span>{" "}
                                  <strong>{aadhaarKyc.verified_name}</strong>
                                </div>
                              )}
                              {aadhaarKyc.verified_dob && (
                                <div>
                                  <span className="text-muted-foreground">DOB:</span>{" "}
                                  <strong>{aadhaarKyc.verified_dob}</strong>
                                </div>
                              )}
                              {aadhaarKyc.verified_gender && (
                                <div>
                                  <span className="text-muted-foreground">Gender:</span>{" "}
                                  <strong>{aadhaarKyc.verified_gender}</strong>
                                </div>
                              )}
                              {(aadhaarKyc.verified_care_of ||
                                aadhaarKyc.address_parts?.care_of) && (
                                <div>
                                  <span className="text-muted-foreground">Care Of:</span>{" "}
                                  <strong>
                                    {aadhaarKyc.verified_care_of ||
                                      aadhaarKyc.address_parts?.care_of}
                                  </strong>
                                </div>
                              )}
                              {aadhaarKyc.verified_address && (
                                <div className="sm:col-span-2 lg:col-span-3">
                                  <span className="text-muted-foreground">Aadhaar Address:</span>{" "}
                                  <strong>{aadhaarKyc.verified_address}</strong>
                                </div>
                              )}
                            </>
                          )}
                          {hasPanVerified && (
                            <div>
                              <span className="text-muted-foreground">PAN:</span>{" "}
                              <strong className="font-mono">
                                {cust.pan_kyc.pan_number || "Verified"}
                              </strong>
                            </div>
                          )}
                          {hasDlVerified && (
                            <>
                              <div>
                                <span className="text-muted-foreground">DL Number:</span>{" "}
                                <strong className="font-mono text-blue-600 dark:text-blue-400">
                                  {cust.dl_kyc.dl_number || "Verified"}
                                </strong>
                              </div>
                              {cust.dl_kyc.issue_date && (
                                <div>
                                  <span className="text-muted-foreground">DL Issue:</span>{" "}
                                  <strong>{cust.dl_kyc.issue_date}</strong>
                                </div>
                              )}
                              {cust.dl_kyc.valid_till && (
                                <div>
                                  <span className="text-muted-foreground">DL Valid Till:</span>{" "}
                                  <strong>{cust.dl_kyc.valid_till}</strong>
                                </div>
                              )}
                              {cust.dl_kyc.rto_name && (
                                <div className="sm:col-span-2 lg:col-span-3">
                                  <span className="text-muted-foreground">DL Authority:</span>{" "}
                                  <strong>{cust.dl_kyc.rto_name}</strong>
                                </div>
                              )}
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })()}

                {booking.esign?.status &&
                  booking.esign.status !== "not_initiated" && (
                    <div>
                      <span className="text-xs text-muted-foreground uppercase">
                        Agreement eSign
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="font-medium capitalize text-xs sm:text-sm">
                          {booking.esign.status}
                        </span>
                        {booking.esign.signed_document_url && (
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await openAuthenticatedPdf(
                                  `/esign/document/${encodeURIComponent(booking._id)}`,
                                  `Pipip_Agreement_${String(booking._id).slice(-8)}.pdf`
                                );
                              } catch (e) {
                                toast.error(e.message || "Could not open Agreement PDF");
                              }
                            }}
                            className="text-xs text-primary font-semibold hover:underline inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Download className="w-3 h-3" /> PDF
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                <div>
                  <span className="text-xs text-muted-foreground uppercase">
                    Ref Share
                  </span>
                  <p className="font-medium">
                    ₹{booking.reference_partner_share}
                  </p>
                </div>
                <div>
                  <span className="text-xs text-muted-foreground uppercase">
                    Provider Share
                  </span>
                  <p className="font-medium">
                    ₹{booking.provider_partner_share}
                  </p>
                </div>

                {(isCompleted || (booking.pickup_drop_charges ?? 0) > 0) && (
                  <div>
                    <span className="text-xs text-muted-foreground uppercase">
                      Pick up & Drop
                    </span>
                    <p className="font-medium">
                      ₹{booking.pickup_drop_charges ?? 0}
                    </p>
                  </div>
                )}

                {(isCompleted || (booking.fuel_amount ?? 0) > 0) && (
                  <div>
                    <span className="text-xs text-muted-foreground uppercase">
                      Fuel Amount
                    </span>
                    <p
                      className={`font-medium ${
                        (booking.fuel_amount ?? 0) > 0 ? "text-red-600" : ""
                      }`}
                    >
                      ₹{booking.fuel_amount ?? 0}
                    </p>
                  </div>
                )}

                {(isCompleted || (booking.extra_hours ?? 0) > 0) && (
                  <div>
                    <span className="text-xs text-muted-foreground uppercase">
                      Extra Hours
                    </span>
                    <p
                      className={`font-medium ${
                        (booking.extra_hours ?? 0) > 0 ? "text-red-600" : ""
                      }`}
                    >
                      ₹{booking.extra_hours ?? 0}
                    </p>
                  </div>
                )}

                {(isCompleted || (booking.penalty_amount ?? 0) > 0) && (
                  <div>
                    <span className="text-xs text-muted-foreground uppercase">
                      Penalty
                    </span>
                    <p
                      className={`font-medium ${
                        (booking.penalty_amount ?? 0) > 0 ? "text-red-600" : ""
                      }`}
                    >
                      ₹{booking.penalty_amount ?? 0}
                    </p>
                  </div>
                )}

                {(isCompleted || (booking.challan_amount ?? 0) > 0) && (
                  <div>
                    <span className="text-xs text-muted-foreground uppercase">
                      Challan
                    </span>
                    <p
                      className={`font-medium ${
                        (booking.challan_amount ?? 0) > 0 ? "text-red-600" : ""
                      }`}
                    >
                      ₹{booking.challan_amount ?? 0}
                    </p>
                  </div>
                )}

                {(isCompleted || (booking.damage_cost ?? 0) > 0) && (
                  <div>
                    <span className="text-xs text-muted-foreground uppercase">
                      Damage
                    </span>
                    <p
                      className={`font-medium ${
                        (booking.damage_cost ?? 0) > 0 ? "text-red-600" : ""
                      }`}
                    >
                      ₹{booking.damage_cost ?? 0}
                    </p>
                  </div>
                )}

                {(isCompleted ||
                  Boolean(booking.deposit_return_method) ||
                  (booking.deposit_refund_amount !== undefined &&
                    booking.deposit_refund_amount !== null)) && (
                  <>
                    <div>
                      <span className="text-xs text-muted-foreground uppercase">
                        Deposit Return Method
                      </span>
                      <p className="font-medium capitalize">
                        {booking.deposit_return_method
                          ? booking.deposit_return_method.replace("_", " ")
                          : "—"}
                      </p>
                    </div>
                    <div>
                      <span className="text-xs text-muted-foreground uppercase">
                        Deposit Refunded
                      </span>
                      <p className="font-medium text-emerald-600 dark:text-emerald-400">
                        ₹{cardRefundedAmount.toLocaleString()}
                        {cardTotalDeductions > 0 && (
                          <span className="text-[11px] text-muted-foreground ml-1 font-normal">
                            (-₹{cardTotalDeductions.toLocaleString()})
                          </span>
                        )}
                      </p>
                    </div>
                  </>
                )}
              </div>

              {(returnScreenshot || isCompleted) && (
                <div className="mt-3">
                  <span className="text-xs text-muted-foreground uppercase block">
                    Deposit Return Screenshot
                  </span>
                  {returnScreenshot ? (
                    <AuthenticatedImage
                      endpointPath={
                        booking._id
                          ? `/bookings/${encodeURIComponent(booking._id)}/screenshot?field=${
                              booking.deposit_return_screenshot
                                ? "deposit_return_screenshot"
                                : "payment_screenshot"
                            }`
                          : null
                      }
                      fallbackSrc={returnScreenshot}
                      alt="Deposit Return Screenshot"
                      className="w-20 h-20 object-cover rounded mt-1 cursor-pointer hover:scale-105 transition border border-border/70"
                      onClick={() =>
                        onPreviewImage(
                          booking._id
                            ? {
                                endpointPath: `/bookings/${encodeURIComponent(booking._id)}/screenshot?field=${
                                  booking.deposit_return_screenshot
                                    ? "deposit_return_screenshot"
                                    : "payment_screenshot"
                                }`,
                                alt: "Deposit Return Screenshot",
                              }
                            : returnScreenshot
                        )
                      }
                    />
                  ) : (
                    <p className="text-xs text-muted-foreground mt-1">
                      No screenshot uploaded
                    </p>
                  )}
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

              {Array.isArray(booking.payments) &&
                booking.payments.length > 0 && (
                  <div className="mt-4 pt-3 border-t border-border/60 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                        <CreditCard className="w-3.5 h-3.5 text-primary" />
                        Payment Installments History ({booking.payments.length})
                      </span>
                      {pendingAmount > 0 && booking.status !== "cancelled" && (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            onCollectPayment(booking, pendingAmount)
                          }
                          className="h-6 px-2 text-[11px] text-primary hover:bg-primary/10 font-semibold cursor-pointer"
                        >
                          + Collect Due (₹{pendingAmount.toLocaleString()})
                        </Button>
                      )}
                    </div>
                    <div className="rounded-xl border border-border/70 overflow-hidden bg-card/60">
                      <div className="divide-y divide-border/60">
                        {booking.payments.map((p, idx) => (
                          <div
                            key={idx}
                            className="p-2.5 sm:px-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                          >
                            <div className="flex items-center gap-2.5">
                              <span className="w-5 h-5 rounded-full bg-primary/15 text-primary flex items-center justify-center text-[10px] font-bold">
                                {idx + 1}
                              </span>
                              <div>
                                <div className="flex items-center gap-2">
                                  <span className="font-bold text-emerald-400 text-sm">
                                    ₹{Number(p.amount || 0).toLocaleString()}
                                  </span>
                                  <Badge
                                    variant="outline"
                                    className="text-[10px] uppercase font-semibold py-0 px-1.5"
                                  >
                                    {p.payment_method || "cash"}
                                  </Badge>
                                </div>
                                {p.notes && (
                                  <p className="text-[11px] text-muted-foreground italic mt-0.5">
                                    {p.notes}
                                  </p>
                                )}
                              </div>
                            </div>
                            <div className="text-right text-[11px] text-muted-foreground flex sm:flex-col justify-between sm:justify-center items-center sm:items-end">
                              <span>
                                {p.paid_at
                                  ? format(
                                      new Date(p.paid_at),
                                      "dd MMM yyyy, hh:mm a"
                                    )
                                  : "—"}
                              </span>
                              {p.recorded_by && (
                                <span className="text-[10px] text-muted-foreground/80">
                                  by {p.recorded_by}
                                </span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
});

export default BookingCard;

import { useState, useEffect, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { Card, CardContent } from "../../components/ui/card";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "../../components/ui/dialog";
import {
  useCustomers,
  useCreateCustomer,
  useCustomerBookings,
} from "../../hooks/useCustomer";
import {
  Plus,
  Search,
  Phone,
  Mail,
  User,
  History,
  MapPin,
  CreditCard,
  FileImage,
  Eye,
  X,
  Users,
  ShieldCheck,
  CheckCircle2,
  Calendar,
  FileCheck2,
  ExternalLink,
  RefreshCw,
  Download,
} from "lucide-react";
import {
  getCustomerAadhaarStatus,
  initiateAadhaarKyc,
  openAuthenticatedAsset,
  openAuthenticatedPdf,
} from "../../hooks/useSignCare";
import AuthenticatedImage from "../../components/common/AuthenticatedImage";
import { Badge } from "../../components/ui/badge";
import { format } from "date-fns";
import { toast } from "sonner";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "../../components/ui/tabs";
import { ScrollArea } from "../../components/ui/scroll-area";
import { useAuth } from "../../lib/AuthProvider";
import { useAdminArea } from "../../lib/AreaContext";

const initialFormData = {
  name: "",
  phone: "",
  email: "",
  id_proof_type: "",
  id_proof_number: "",
  address: "",
};

function CustomerBookingsPanel({ customerId }) {
  const { data: bookings, isLoading } = useCustomerBookings(customerId);

  if (isLoading) return <p className="text-muted-foreground text-center py-4 text-xs">Loading rental history...</p>;

  return (
    <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
      {bookings?.map((booking) => (
        <div
          key={booking._id}
          className="p-3 bg-card border border-border/70 rounded-xl flex items-center justify-between shadow-2xs"
        >
          <div>
            <p className="font-bold text-sm text-foreground">
              {booking.bike_id?.model || booking.bikes?.model || booking.cluster_id?.name || "Rental Vehicle"}
            </p>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              {format(new Date(booking.start_datetime), "dd MMM yyyy, HH:mm")} -{" "}
              {format(new Date(booking.end_datetime), "dd MMM yyyy, HH:mm")}
            </p>
          </div>
          <Badge variant="outline" className="text-[10px] font-bold capitalize">
            {booking.status}
          </Badge>
        </div>
      ))}
      {bookings?.length === 0 && (
        <p className="text-muted-foreground text-center py-6 text-xs">No bookings recorded yet</p>
      )}
    </div>
  );
}

function DocumentImageViewer({ url, endpointPath = null, label }) {
  const [isOpen, setIsOpen] = useState(false);

  if (!url && !endpointPath) {
    return (
      <div className="flex items-center gap-2 p-2.5 bg-muted/40 rounded-xl text-muted-foreground text-xs">
        <FileImage className="w-4 h-4 opacity-50 shrink-0" />
        <span>{label} not uploaded</span>
      </div>
    );
  }

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <div className="flex items-center gap-2.5 p-2.5 bg-primary/10 hover:bg-primary/15 rounded-xl cursor-pointer transition-colors border border-primary/20">
          <FileImage className="w-4 h-4 text-primary shrink-0" />
          <span className="text-primary font-semibold text-xs">{label}</span>
          <Eye className="w-3.5 h-3.5 ml-auto text-primary shrink-0" />
        </div>
      </DialogTrigger>
      <DialogContent className="w-[95vw] max-w-2xl bg-card border-border rounded-2xl p-4">
        <DialogHeader className="flex flex-row items-center justify-between gap-2 pr-6">
          <DialogTitle className="text-foreground text-base font-bold">{label}</DialogTitle>
          {endpointPath && (
            <button
              type="button"
              onClick={async () => {
                try {
                  await openAuthenticatedAsset(endpointPath, label);
                } catch (e) {
                  toast.error(e.message || `Could not open ${label}`);
                }
              }}
              className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Open / Download
            </button>
          )}
        </DialogHeader>
        <div className="mt-2 flex items-center justify-center bg-muted/30 rounded-xl p-2 max-h-[70vh] overflow-hidden">
          {isOpen && (
            <AuthenticatedImage
              endpointPath={endpointPath}
              fallbackSrc={url}
              alt={label}
              className="w-full h-auto max-h-[65vh] object-contain rounded-lg"
            />
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function Customers() {
  const { user } = useAuth();
  const { areas, selectedAreaIds } = useAdminArea();

  const getCustomerAreaName = (cust) => {
    if (!cust) return null;
    if (cust.area_id?.name) return cust.area_id.name;
    const aId = typeof cust.area_id === "object" ? cust.area_id?._id : cust.area_id;
    if (aId && areas && areas.length > 0) {
      const match = areas.find((a) => a._id === aId || String(a._id) === String(aId));
      if (match?.name) return match.name;
    }
    if (cust.area_name && areas && areas.length > 0) {
      const match = areas.find((a) => a.name?.trim().toLowerCase() === cust.area_name?.trim().toLowerCase());
      if (match?.name) return match.name;
    }
    return null;
  };

  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [viewingCustomer, setViewingCustomer] = useState(null);
  const [isInitiatingCustKyc, setIsInitiatingCustKyc] = useState(false);
  const [isCheckingCustKyc, setIsCheckingCustKyc] = useState(false);
  const [custKycDocs, setCustKycDocs] = useState(["ADHAR"]);
  const [formData, setFormData] = useState(initialFormData);
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 24;

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const { data: customers, isLoading } = useCustomers(debouncedSearch, {
    staleTime: 1000 * 60 * 2,
  });
  const createCustomer = useCreateCustomer();

  // Handle return from DigiLocker redirectUrl (?kyc_return=1&customer_id=...)
  useEffect(() => {
    const kycReturn = searchParams.get("kyc_return");
    const custId = searchParams.get("customer_id");
    if (kycReturn === "1" && custId) {
      const next = new URLSearchParams(searchParams);
      next.delete("kyc_return");
      next.delete("request_id");
      next.delete("customer_id");
      setSearchParams(next, { replace: true });

      const matched = (customers || []).find((c) => c._id === custId);
      if (matched) setViewingCustomer(matched);

      getCustomerAadhaarStatus(custId, true)
        .then((res) => {
          queryClient.invalidateQueries({ queryKey: ["customers"] });
          if (res?.aadhaarKyc) {
            setViewingCustomer((prev) =>
              prev && prev._id === custId
                ? {
                    ...prev,
                    aadhaar_kyc: res.aadhaarKyc,
                    ...(res.panKyc ? { pan_kyc: res.panKyc } : {}),
                    ...(res.dlKyc ? { dl_kyc: res.dlKyc } : {}),
                  }
                : prev
            );
            if (res.aadhaarKyc.status === "verified") {
              toast.success("DigiLocker KYC verified!");
            }
          }
        })
        .catch(() => {});
    }
  }, [searchParams, customers, queryClient, setSearchParams]);

  const handleSearchChange = (e) => {
    setSearchQuery(e.target.value);
    setCurrentPage(1);
  };

  const totalPages = Math.ceil((customers?.length || 0) / ITEMS_PER_PAGE) || 1;
  const paginatedCustomers = useMemo(() => {
    const start = (currentPage - 1) * ITEMS_PER_PAGE;
    return (customers || []).slice(start, start + ITEMS_PER_PAGE);
  }, [customers, currentPage]);

  const verifiedKycCount = useMemo(() => {
    return (customers || []).filter(
      (c) =>
        c.aadhaar_kyc?.status === "verified" ||
        c.aadhaar_image_url ||
        c.license_image_url
    ).length;
  }, [customers]);

  const handleStartCustomerKyc = async (customerId, forceReinitiate = false, overrideDocs = null) => {
    if (!customerId || isInitiatingCustKyc) return;
    try {
      setIsInitiatingCustKyc(true);
      const docsToSend = overrideDocs || custKycDocs;
      const res = await initiateAadhaarKyc({
        customerId,
        usingAadhaar: true,
        docs: docsToSend.includes("ADHAR") ? docsToSend : ["ADHAR", ...docsToSend],
        returnUrl: `${window.location.origin}/admin/panel/customers`,
        forceReinitiate,
      });
      if (res.alreadyVerified) {
        setViewingCustomer((prev) =>
          prev
            ? {
                ...prev,
                aadhaar_kyc: res.aadhaarKyc,
                ...(res.panKyc ? { pan_kyc: res.panKyc } : {}),
                ...(res.dlKyc ? { dl_kyc: res.dlKyc } : {}),
              }
            : prev
        );
        queryClient.invalidateQueries({ queryKey: ["customers"] });
        toast.success("Customer Aadhaar is already verified!");
        return;
      }
      if (res.requestUrl) {
        window.open(res.requestUrl, "_blank", "noopener,noreferrer");
      }
      setViewingCustomer((prev) =>
        prev
          ? {
              ...prev,
              aadhaar_kyc: {
                ...(prev.aadhaar_kyc || {}),
                status: "pending",
                transaction_id: res.transactionId,
                verification_ref_id: res.requestId,
              },
            }
          : prev
      );
      toast.success("DigiLocker link opened. Refresh status once completed.");
    } catch (err) {
      toast.error(
        err?.response?.data?.message || "Failed to initiate DigiLocker KYC"
      );
    } finally {
      setIsInitiatingCustKyc(false);
    }
  };

  const handleRefreshCustomerKyc = async (customerId) => {
    if (!customerId || isCheckingCustKyc) return;
    try {
      setIsCheckingCustKyc(true);
      const res = await getCustomerAadhaarStatus(customerId, true);
      if (res?.aadhaarKyc) {
        setViewingCustomer((prev) =>
          prev
            ? {
                ...prev,
                aadhaar_kyc: res.aadhaarKyc,
                ...(res.panKyc ? { pan_kyc: res.panKyc } : {}),
                ...(res.dlKyc ? { dl_kyc: res.dlKyc } : {}),
              }
            : prev
        );
        queryClient.invalidateQueries({ queryKey: ["customers"] });
        if (res.aadhaarKyc.status === "verified") {
          toast.success("DigiLocker KYC verified!");
        } else {
          toast.info(`KYC status: ${res.aadhaarKyc.status}`);
        }
      }
    } catch (err) {
      toast.error(
        err?.response?.data?.message || "Failed to refresh KYC status"
      );
    } finally {
      setIsCheckingCustKyc(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!formData.name || !formData.phone) {
      toast.error("Please fill in name and phone");
      return;
    }

    const assignedAreaId =
      user?.areaId?._id ||
      user?.areaId ||
      user?.assigned_areas?.[0]?._id ||
      user?.assigned_areas?.[0] ||
      null;

    const dataToSend = {
      ...formData,
      ...(assignedAreaId ? { area_id: assignedAreaId } : {}),
    };

    await createCustomer.mutateAsync(dataToSend);
    setIsAddOpen(false);
    setFormData(initialFormData);
  };

  // Helper to get initials
  const getInitials = (name) => {
    if (!name) return "U";
    return name
      .split(" ")
      .map((n) => n[0])
      .slice(0, 2)
      .join("")
      .toUpperCase();
  };

  return (
    <div className="space-y-4 sm:space-y-6 pb-8">
      {/* ── Top Header ────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold font-display text-foreground tracking-tight">
            Customer Directory
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
            Rider profiles, KYC verification documents, and rental transaction history
          </p>
        </div>
      </div>

      {/* ── KPI Stats Strip ───────────────────────────────────────── */}
      {customers && (
        <div className="grid grid-cols-3 gap-2 sm:gap-4">
          {/* Total Customers */}
          <div className="bg-blue-50/70 dark:bg-blue-950/20 border border-blue-200/80 dark:border-blue-900/60 rounded-2xl p-2.5 sm:p-3.5 flex flex-col justify-between shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-[10px] sm:text-[11px] font-extrabold uppercase tracking-wider text-blue-900/70 dark:text-blue-300 truncate">
                Total Riders
              </span>
              <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-blue-100 dark:bg-blue-900/60 flex items-center justify-center text-blue-600 dark:text-blue-400 shrink-0">
                <Users className="w-3 sm:w-3.5 h-3 sm:h-3.5" />
              </div>
            </div>
            <div className="mt-2 flex items-baseline justify-between">
              <span className="text-xl sm:text-3xl font-extrabold text-blue-950 dark:text-blue-100 truncate">
                {customers.length}
              </span>
              <span className="text-[10px] sm:text-[11px] font-semibold text-blue-700/80 dark:text-blue-300">
                Registered
              </span>
            </div>
          </div>

          {/* KYC Verified */}
          <div className="bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200/80 dark:border-emerald-900/60 rounded-2xl p-2.5 sm:p-3.5 flex flex-col justify-between shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-[10px] sm:text-[11px] font-extrabold uppercase tracking-wider text-emerald-900/70 dark:text-emerald-300 flex items-center gap-1 truncate">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                Verified KYC
              </span>
              <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-emerald-100 dark:bg-emerald-900/60 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
                <ShieldCheck className="w-3 sm:w-3.5 h-3 sm:h-3.5" />
              </div>
            </div>
            <div className="mt-2 flex items-baseline justify-between">
              <span className="text-xl sm:text-3xl font-extrabold text-emerald-950 dark:text-emerald-100 truncate">
                {verifiedKycCount}
              </span>
              <span className="text-[10px] sm:text-[11px] font-semibold text-emerald-700/80 dark:text-emerald-300">
                On File
              </span>
            </div>
          </div>

          {/* Operating Hubs */}
          <div className="bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-900/60 rounded-2xl p-2.5 sm:p-3.5 flex flex-col justify-between shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-[10px] sm:text-[11px] font-extrabold uppercase tracking-wider text-amber-900/70 dark:text-amber-300 truncate">
                Active Hubs
              </span>
              <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-amber-100 dark:bg-amber-900/60 flex items-center justify-center text-amber-600 dark:text-amber-400 shrink-0">
                <MapPin className="w-3 sm:w-3.5 h-3 sm:h-3.5" />
              </div>
            </div>
            <div className="mt-2 flex items-baseline justify-between">
              <span className="text-xl sm:text-3xl font-extrabold text-amber-950 dark:text-amber-100 truncate">
                {areas?.length || 0}
              </span>
              <span className="text-[10px] sm:text-[11px] font-semibold text-amber-700/80 dark:text-amber-300">
                Active
              </span>
            </div>
          </div>
        </div>
      )}

      {/* ── Search Bar ────────────────────────────────────────────── */}
      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input
          placeholder="Search by name, phone, or email..."
          value={searchQuery}
          onChange={handleSearchChange}
          className="pl-9 pr-8 bg-card border-border/80 rounded-xl text-sm h-10"
        />
        {searchQuery && (
          <button
            onClick={() => {
              setSearchQuery("");
              setCurrentPage(1);
            }}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded-full hover:bg-muted text-muted-foreground"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* ── Customer Cards ────────────────────────────────────────── */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <Card key={i} className="animate-pulse bg-card border-border/70 rounded-2xl p-4 space-y-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-muted" />
                <div className="space-y-1.5 flex-1">
                  <div className="h-4 bg-muted rounded w-2/3" />
                  <div className="h-3 bg-muted rounded w-1/3" />
                </div>
              </div>
              <div className="h-8 bg-muted rounded w-full" />
            </Card>
          ))}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
            {paginatedCustomers?.map((customer, index) => {
              const areaName = getCustomerAreaName(customer);
              const hasAadhaar = !!customer.aadhaar_image_url;
              const hasDl = !!customer.license_image_url;

              return (
                <motion.div
                  key={customer._id}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: Math.min(index, 8) * 0.02 }}
                >
                  <Card
                    className="bg-card border border-border/80 hover:border-slate-400 dark:hover:border-slate-600 rounded-2xl shadow-2xs hover:shadow-xs transition-all p-3.5 sm:p-4 cursor-pointer flex flex-col justify-between"
                    onClick={() => setViewingCustomer(customer)}
                  >
                    <div>
                      {/* Top Header: Avatar + Name + Phone + One-tap Call */}
                      <div className="flex items-start justify-between gap-2 mb-2.5">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-blue-600 to-indigo-500 text-white font-extrabold text-xs flex items-center justify-center shrink-0 shadow-xs">
                            {getInitials(customer.name)}
                          </div>
                          <div className="min-w-0">
                            <h3 className="font-bold text-foreground text-sm truncate leading-tight">
                              {customer.name}
                            </h3>
                            <div className="flex items-center gap-1 text-xs text-muted-foreground mt-0.5">
                              <span className="font-mono font-medium">{customer.phone}</span>
                            </div>
                          </div>
                        </div>

                        {/* One-tap Call Button */}
                        {customer.phone && (
                          <a
                            href={`tel:${customer.phone}`}
                            onClick={(e) => e.stopPropagation()}
                            className="w-8 h-8 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 flex items-center justify-center shrink-0 transition-transform active:scale-95"
                            title="Call customer directly"
                          >
                            <Phone className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>

                      {/* Info lines: Email & Area */}
                      <div className="space-y-1 text-xs text-muted-foreground">
                        {customer.email && (
                          <div className="flex items-center gap-1.5 truncate">
                            <Mail className="w-3 h-3 text-muted-foreground shrink-0" />
                            <span className="truncate">{customer.email}</span>
                          </div>
                        )}
                        {areaName && (
                          <div className="flex items-center gap-1.5">
                            <MapPin className="w-3 h-3 text-amber-500 shrink-0" />
                            <span className="font-semibold text-foreground/80 truncate">
                              {areaName}
                            </span>
                          </div>
                        )}
                      </div>

                      {/* KYC Badges */}
                      <div className="flex items-center gap-1.5 mt-3 flex-wrap">
                        {customer.aadhaar_kyc?.status === "verified" ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/40">
                            <ShieldCheck className="w-2.5 h-2.5" /> DigiLocker KYC ✓
                          </span>
                        ) : hasAadhaar ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                            <ShieldCheck className="w-2.5 h-2.5" /> Aadhaar ✓
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-full bg-muted/60 text-muted-foreground border border-border/50">
                            Aadhaar —
                          </span>
                        )}

                        {customer.pan_kyc?.status === "verified" && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-teal-500/15 text-teal-600 dark:text-teal-400 border border-teal-500/30">
                            <ShieldCheck className="w-2.5 h-2.5" /> PAN ✓
                          </span>
                        )}

                        {customer.signed_agreements?.length > 0 && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border border-indigo-500/30">
                            <FileCheck2 className="w-2.5 h-2.5" /> eSign ({customer.signed_agreements.length})
                          </span>
                        )}

                        {customer.dl_kyc?.status === "verified" ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-600 dark:text-blue-400 border border-blue-500/40">
                            <ShieldCheck className="w-2.5 h-2.5" /> DigiLocker DL ✓
                          </span>
                        ) : hasDl ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-500/15 text-blue-600 dark:text-blue-400 border border-blue-500/30">
                            <ShieldCheck className="w-2.5 h-2.5" /> DL ✓
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-full bg-muted/60 text-muted-foreground border border-border/50">
                            DL —
                          </span>
                        )}

                        {customer.id_proof_type && (
                          <span className="text-[10px] text-muted-foreground ml-auto font-mono">
                            {customer.id_proof_type}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Bottom Action Footer */}
                    <div className="pt-3 mt-3 border-t border-border/50 flex items-center justify-between">
                      <Button
                        size="xs"
                        variant="outline"
                        onClick={(e) => {
                          e.stopPropagation();
                          setViewingCustomer(customer);
                        }}
                        className="w-full h-7 text-xs font-semibold rounded-lg border-border hover:border-primary"
                      >
                        <History className="w-3 h-3 mr-1.5" /> View Profile & Bookings
                      </Button>
                    </div>
                  </Card>
                </motion.div>
              );
            })}

            {customers?.length === 0 && (
              <div className="col-span-full text-center py-12 border border-dashed border-border rounded-2xl bg-card/20">
                <Users className="w-10 h-10 text-muted-foreground mx-auto mb-2 opacity-30" />
                <p className="text-muted-foreground text-sm font-medium">No matching customers found</p>
              </div>
            )}
          </div>

          {/* ── Pagination Controls ─────────────────────────────────── */}
          {totalPages > 1 && (
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-border/60 pt-4 px-1">
              <p className="text-xs text-muted-foreground">
                Showing {(currentPage - 1) * ITEMS_PER_PAGE + 1}–
                {Math.min(currentPage * ITEMS_PER_PAGE, customers?.length || 0)} of{" "}
                {customers?.length || 0} registered riders
              </p>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 text-xs rounded-xl"
                  disabled={currentPage === 1}
                  onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
                >
                  Previous
                </Button>
                <span className="text-xs font-bold px-2">
                  {currentPage} / {totalPages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 text-xs rounded-xl"
                  disabled={currentPage === totalPages}
                  onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </>
      )}

      {/* ── Customer Details Modal ────────────────────────────────── */}
      <Dialog
        open={!!viewingCustomer}
        onOpenChange={(open) => {
          if (!open) setViewingCustomer(null);
        }}
      >
        <DialogContent className="w-[95vw] max-w-lg max-h-[90vh] bg-card border-border rounded-2xl p-4 sm:p-5 flex flex-col overflow-hidden">
          <DialogHeader>
            <DialogTitle className="text-foreground text-lg font-bold">Rider Profile</DialogTitle>
          </DialogHeader>
          {viewingCustomer && (
            <ScrollArea className="flex-1 overflow-auto pr-2 mt-2">
              <div className="space-y-4">
                {/* Rider Header Card */}
                <div className="flex items-center gap-3 p-3.5 bg-muted/40 rounded-2xl border border-border/60">
                  <div className="w-12 h-12 rounded-full bg-gradient-to-tr from-blue-600 to-indigo-500 text-white font-extrabold text-sm flex items-center justify-center shrink-0 shadow-xs">
                    {getInitials(viewingCustomer.name)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-base text-foreground leading-tight truncate">
                      {viewingCustomer.name}
                    </p>
                    <p className="text-xs text-muted-foreground font-mono mt-0.5">
                      {viewingCustomer.phone}
                    </p>
                  </div>
                  {viewingCustomer.phone && (
                    <a
                      href={`tel:${viewingCustomer.phone}`}
                      className="p-2 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 flex items-center justify-center shrink-0 active:scale-95"
                    >
                      <Phone className="w-4 h-4" />
                    </a>
                  )}
                </div>

                <Tabs defaultValue="details">
                  <TabsList className="w-full grid grid-cols-3 bg-muted/60 p-1 rounded-xl">
                    <TabsTrigger value="details" className="text-xs rounded-lg font-bold">
                      Details
                    </TabsTrigger>
                    <TabsTrigger value="documents" className="text-xs rounded-lg font-bold">
                      Documents
                    </TabsTrigger>
                    <TabsTrigger value="bookings" className="text-xs rounded-lg font-bold">
                      Rentals
                    </TabsTrigger>
                  </TabsList>

                  <TabsContent value="details" className="mt-3 space-y-2.5">
                    {viewingCustomer.email && (
                      <div className="flex items-center gap-2.5 p-2.5 bg-muted/30 rounded-xl border border-border/50">
                        <Mail className="w-4 h-4 text-muted-foreground shrink-0" />
                        <div className="min-w-0">
                          <p className="text-[10px] text-muted-foreground uppercase font-bold">Email</p>
                          <p className="font-semibold text-xs text-foreground truncate">{viewingCustomer.email}</p>
                        </div>
                      </div>
                    )}

                    {(() => {
                      const areaName = getCustomerAreaName(viewingCustomer);
                      if (!areaName) return null;
                      return (
                        <div className="flex items-center gap-2.5 p-2.5 bg-amber-500/10 border border-amber-500/20 rounded-xl">
                          <MapPin className="w-4 h-4 text-amber-500 shrink-0" />
                          <div className="min-w-0">
                            <p className="text-[10px] text-amber-500 font-bold uppercase">Operating Station</p>
                            <p className="font-semibold text-xs text-foreground truncate">
                              {areaName}
                              {viewingCustomer.area_id?.city ? ` (${viewingCustomer.area_id.city})` : ""}
                            </p>
                          </div>
                        </div>
                      );
                    })()}

                    {viewingCustomer.address && (
                      <div className="flex items-center gap-2.5 p-2.5 bg-muted/30 rounded-xl border border-border/50">
                        <MapPin className="w-4 h-4 text-muted-foreground shrink-0" />
                        <div className="min-w-0">
                          <p className="text-[10px] text-muted-foreground uppercase font-bold">Address</p>
                          <p className="font-semibold text-xs text-foreground">{viewingCustomer.address}</p>
                        </div>
                      </div>
                    )}

                    {viewingCustomer.id_proof_type && (
                      <div className="flex items-center gap-2.5 p-2.5 bg-muted/30 rounded-xl border border-border/50">
                        <CreditCard className="w-4 h-4 text-muted-foreground shrink-0" />
                        <div className="min-w-0">
                          <p className="text-[10px] text-muted-foreground uppercase font-bold">
                            {viewingCustomer.id_proof_type}
                          </p>
                          <p className="font-semibold text-xs text-foreground font-mono">
                            {viewingCustomer.id_proof_number}
                          </p>
                        </div>
                      </div>
                    )}

                    <div className="p-3 bg-muted/30 rounded-xl border border-border/60 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[10px] text-muted-foreground uppercase font-bold flex items-center gap-1">
                          <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
                          DigiLocker Aadhaar KYC
                        </p>
                        <Badge
                          variant="outline"
                          className={`text-[10px] font-bold capitalize ${
                            viewingCustomer.aadhaar_kyc?.status === "verified"
                              ? "bg-emerald-500/15 text-emerald-500 border-emerald-500/30"
                              : viewingCustomer.aadhaar_kyc?.status === "pending"
                                ? "bg-amber-500/15 text-amber-500 border-amber-500/30"
                                : "bg-muted text-muted-foreground"
                          }`}
                        >
                          {viewingCustomer.aadhaar_kyc?.status || "unverified"}
                        </Badge>
                      </div>

                      {viewingCustomer.aadhaar_kyc?.status === "verified" ? (
                        <div className="space-y-2 text-xs">
                          <div className="flex flex-col sm:flex-row gap-3 items-start">
                            {(viewingCustomer.aadhaar_kyc.photo_url ||
                              viewingCustomer.aadhaar_image_url) && (
                              <AuthenticatedImage
                                endpointPath={`/kyc/aadhaar/photo/customer/${encodeURIComponent(viewingCustomer._id)}?doc=aadhaar`}
                                alt="Aadhaar Photo"
                                className="w-16 h-20 object-cover rounded-lg border border-emerald-500/30 shrink-0 bg-muted"
                              />
                            )}
                            <div className="flex-1 grid grid-cols-2 gap-1.5 w-full">
                            <div>
                              <span className="text-muted-foreground">Aadhaar:</span>{" "}
                              <span className="font-mono font-semibold">
                                {viewingCustomer.aadhaar_kyc.masked_aadhaar || "Verified"}
                              </span>
                            </div>
                            {viewingCustomer.aadhaar_kyc.verified_dob && (
                              <div>
                                <span className="text-muted-foreground">DOB:</span>{" "}
                                <span className="font-semibold">
                                  {viewingCustomer.aadhaar_kyc.verified_dob}
                                </span>
                              </div>
                            )}
                            {viewingCustomer.aadhaar_kyc.verified_name && (
                              <div>
                                <span className="text-muted-foreground">Name:</span>{" "}
                                <span className="font-semibold">
                                  {viewingCustomer.aadhaar_kyc.verified_name}
                                </span>
                              </div>
                            )}
                            {viewingCustomer.aadhaar_kyc.verified_gender && (
                              <div>
                                <span className="text-muted-foreground">Gender:</span>{" "}
                                <span className="font-semibold">
                                  {viewingCustomer.aadhaar_kyc.verified_gender}
                                </span>
                              </div>
                            )}
                            {(viewingCustomer.aadhaar_kyc.verified_care_of ||
                              viewingCustomer.aadhaar_kyc.address_parts?.care_of) && (
                              <div className="col-span-2">
                                <span className="text-muted-foreground">Care Of:</span>{" "}
                                <span className="font-semibold">
                                  {viewingCustomer.aadhaar_kyc.verified_care_of ||
                                    viewingCustomer.aadhaar_kyc.address_parts?.care_of}
                                </span>
                              </div>
                            )}
                            {viewingCustomer.aadhaar_kyc.verified_address && (
                              <div className="col-span-2">
                                <span className="text-muted-foreground">Complete Address:</span>{" "}
                                <span className="font-semibold leading-relaxed">
                                  {viewingCustomer.aadhaar_kyc.verified_address}
                                </span>
                              </div>
                            )}
                            {(viewingCustomer.aadhaar_kyc.address_parts?.district ||
                              viewingCustomer.aadhaar_kyc.address_parts?.state ||
                              viewingCustomer.aadhaar_kyc.address_parts?.pincode) && (
                              <div className="col-span-2 text-[11px] text-muted-foreground">
                                {[
                                  viewingCustomer.aadhaar_kyc.address_parts?.vtc,
                                  viewingCustomer.aadhaar_kyc.address_parts?.district,
                                  viewingCustomer.aadhaar_kyc.address_parts?.state,
                                  viewingCustomer.aadhaar_kyc.address_parts?.pincode,
                                ]
                                  .filter(Boolean)
                                  .join(", ")}
                              </div>
                            )}
                            {viewingCustomer.aadhaar_kyc.verified_at && (
                              <div className="col-span-2 text-[10px] text-muted-foreground">
                                Verified At:{" "}
                                {format(
                                  new Date(viewingCustomer.aadhaar_kyc.verified_at),
                                  "dd MMM yyyy, hh:mm a"
                                )}
                              </div>
                            )}
                            {viewingCustomer.aadhaar_kyc.verification_ref_id && (
                              <div className="col-span-2 text-[10px] text-muted-foreground font-mono">
                                Ref: {viewingCustomer.aadhaar_kyc.verification_ref_id}
                              </div>
                            )}
                            {viewingCustomer.aadhaar_kyc.aadhaar_pdf_url && (
                              <div className="col-span-2 pt-0.5">
                                <button
                                  type="button"
                                  onClick={async () => {
                                    try {
                                      await openAuthenticatedPdf(
                                        `/kyc/aadhaar/pdf/customer/${encodeURIComponent(viewingCustomer._id)}`,
                                        `aadhaar_${viewingCustomer._id.slice(-8)}.pdf`
                                      );
                                    } catch (e) {
                                      toast.error(e.message || "Could not open Aadhaar PDF");
                                    }
                                  }}
                                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
                                >
                                  <Download className="w-3 h-3" />
                                  Open Official DigiLocker Aadhaar PDF
                                </button>
                              </div>
                            )}
                          </div>
                          </div>

                          {(viewingCustomer.pan_kyc?.status !== "verified" ||
                            viewingCustomer.dl_kyc?.status !== "verified") && (
                            <div className="pt-2 border-t border-border/50 space-y-2">
                              <div className="flex flex-wrap items-center gap-3 text-[11px]">
                                {viewingCustomer.pan_kyc?.status !== "verified" && (
                                  <label className="flex items-center gap-1 cursor-pointer">
                                    <input
                                      type="checkbox"
                                      checked={custKycDocs.includes("PANCR")}
                                      onChange={(e) =>
                                        setCustKycDocs((prev) =>
                                          e.target.checked
                                            ? [...new Set([...prev, "PANCR"])]
                                            : prev.filter((d) => d !== "PANCR")
                                        )
                                      }
                                    />
                                    <span>PAN Card (Optional)</span>
                                  </label>
                                )}
                                {viewingCustomer.dl_kyc?.status !== "verified" && (
                                  <label className="flex items-center gap-1 cursor-pointer">
                                    <input
                                      type="checkbox"
                                      checked={custKycDocs.includes("DRVLC")}
                                      onChange={(e) =>
                                        setCustKycDocs((prev) =>
                                          e.target.checked
                                            ? [...new Set([...prev, "DRVLC"])]
                                            : prev.filter((d) => d !== "DRVLC")
                                        )
                                      }
                                    />
                                    <span>Driving Licence (Optional)</span>
                                  </label>
                                )}
                              </div>
                              {(custKycDocs.includes("PANCR") || custKycDocs.includes("DRVLC")) && (
                                <Button
                                  type="button"
                                  size="xs"
                                  variant="outline"
                                  disabled={isInitiatingCustKyc}
                                  onClick={() =>
                                    handleStartCustomerKyc(viewingCustomer._id, true, custKycDocs)
                                  }
                                  className="h-7 text-[11px] font-semibold"
                                >
                                  <ExternalLink className="w-3 h-3 mr-1" />
                                  {isInitiatingCustKyc
                                    ? "Opening..."
                                    : "Fetch Selected Optional Docs via DigiLocker"}
                                </Button>
                              )}
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="space-y-2 pt-1">
                          <div className="flex flex-wrap items-center gap-3 text-[11px]">
                            <label className="flex items-center gap-1 opacity-90">
                              <input type="checkbox" checked disabled />
                              <span>Aadhaar (Required)</span>
                            </label>
                            <label className="flex items-center gap-1 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={custKycDocs.includes("PANCR")}
                                onChange={(e) =>
                                  setCustKycDocs((prev) =>
                                    e.target.checked
                                      ? [...new Set([...prev, "PANCR"])]
                                      : prev.filter((d) => d !== "PANCR")
                                  )
                                }
                              />
                              <span>PAN (Optional)</span>
                            </label>
                            <label className="flex items-center gap-1 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={custKycDocs.includes("DRVLC")}
                                onChange={(e) =>
                                  setCustKycDocs((prev) =>
                                    e.target.checked
                                      ? [...new Set([...prev, "DRVLC"])]
                                      : prev.filter((d) => d !== "DRVLC")
                                  )
                                }
                              />
                              <span>DL (Optional)</span>
                            </label>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                          <Button
                            type="button"
                            size="xs"
                            variant="outline"
                            disabled={isInitiatingCustKyc}
                            onClick={() =>
                              handleStartCustomerKyc(viewingCustomer._id, false)
                            }
                            className="h-7 text-xs font-semibold"
                          >
                            <ExternalLink className="w-3 h-3 mr-1" />
                            {isInitiatingCustKyc
                              ? "Opening..."
                              : "Verify via DigiLocker"}
                          </Button>
                          {viewingCustomer.aadhaar_kyc?.transaction_id && (
                            <Button
                              type="button"
                              size="xs"
                              variant="outline"
                              disabled={isCheckingCustKyc}
                              onClick={() =>
                                handleRefreshCustomerKyc(viewingCustomer._id)
                              }
                              className="h-7 text-xs font-semibold"
                            >
                              <RefreshCw className="w-3 h-3 mr-1" />
                              {isCheckingCustKyc ? "Checking..." : "Refresh KYC"}
                            </Button>
                          )}
                          </div>
                        </div>
                      )}
                    </div>

                    {viewingCustomer.pan_kyc?.status === "verified" && (
                      <div className="p-3 bg-teal-500/5 rounded-xl border border-teal-500/30 space-y-1.5 text-xs">
                        <div className="flex items-center justify-between">
                          <p className="text-[10px] text-teal-600 dark:text-teal-400 uppercase font-bold">
                            PAN Card (DigiLocker)
                          </p>
                          <Badge variant="outline" className="text-[10px] bg-teal-500/15 text-teal-500 border-teal-500/30">
                            Verified ✓
                          </Badge>
                        </div>
                        <div className="grid grid-cols-2 gap-1.5">
                          <div>
                            <span className="text-muted-foreground">PAN:</span>{" "}
                            <span className="font-mono font-semibold">
                              {viewingCustomer.pan_kyc.pan_number || "—"}
                            </span>
                          </div>
                          {viewingCustomer.pan_kyc.verified_dob && (
                            <div>
                              <span className="text-muted-foreground">DOB:</span>{" "}
                              <span className="font-semibold">
                                {viewingCustomer.pan_kyc.verified_dob}
                              </span>
                            </div>
                          )}
                          {viewingCustomer.pan_kyc.verified_name && (
                            <div className="col-span-2">
                              <span className="text-muted-foreground">Name:</span>{" "}
                              <span className="font-semibold">
                                {viewingCustomer.pan_kyc.verified_name}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {viewingCustomer.dl_kyc?.status === "verified" && (
                      <div className="p-3 bg-blue-500/5 rounded-xl border border-blue-500/30 space-y-1.5 text-xs">
                        <div className="flex items-center justify-between">
                          <p className="text-[10px] text-blue-600 dark:text-blue-400 uppercase font-bold">
                            Driving Licence (DigiLocker)
                          </p>
                          <Badge variant="outline" className="text-[10px] bg-blue-500/15 text-blue-500 border-blue-500/30">
                            Verified ✓
                          </Badge>
                        </div>
                        <div className="flex flex-col sm:flex-row gap-3 items-start">
                          {(viewingCustomer.dl_kyc.photo_url ||
                            viewingCustomer.license_image_url ||
                            viewingCustomer.aadhaar_kyc?.photo_url) && (
                            <AuthenticatedImage
                              endpointPath={`/kyc/aadhaar/photo/customer/${encodeURIComponent(viewingCustomer._id)}?doc=dl`}
                              alt="Driver Photo"
                              className="w-16 h-20 object-cover rounded-lg border border-blue-500/30 shrink-0 bg-muted"
                            />
                          )}
                          <div className="flex-1 grid grid-cols-2 gap-1.5 w-full">
                          <div className="col-span-2">
                            <span className="text-muted-foreground">DL Number:</span>{" "}
                            <span className="font-mono font-semibold">
                              {viewingCustomer.dl_kyc.dl_number || "—"}
                            </span>
                          </div>
                          {viewingCustomer.dl_kyc.verified_name && (
                            <div>
                              <span className="text-muted-foreground">Name:</span>{" "}
                              <span className="font-semibold">
                                {viewingCustomer.dl_kyc.verified_name}
                              </span>
                            </div>
                          )}
                          {viewingCustomer.dl_kyc.issue_date && (
                            <div>
                              <span className="text-muted-foreground">Issue Date:</span>{" "}
                              <span className="font-semibold">
                                {viewingCustomer.dl_kyc.issue_date}
                              </span>
                            </div>
                          )}
                          {viewingCustomer.dl_kyc.valid_till && (
                            <div>
                              <span className="text-muted-foreground">Valid Till:</span>{" "}
                              <span className="font-semibold">
                                {viewingCustomer.dl_kyc.valid_till}
                              </span>
                            </div>
                          )}
                          {viewingCustomer.dl_kyc.vehicle_classes?.length > 0 && (
                            <div className="col-span-2">
                              <span className="text-muted-foreground">Vehicle Classes:</span>{" "}
                              <span className="font-semibold">
                                {viewingCustomer.dl_kyc.vehicle_classes.join(", ")}
                              </span>
                            </div>
                          )}
                          {viewingCustomer.dl_kyc.rto_name && (
                            <div className="col-span-2">
                              <span className="text-muted-foreground">RTO / Authority:</span>{" "}
                              <span className="font-semibold">
                                {viewingCustomer.dl_kyc.rto_name}
                              </span>
                            </div>
                          )}
                          {viewingCustomer.dl_kyc.verified_address && (
                            <div className="col-span-2">
                              <span className="text-muted-foreground">Address:</span>{" "}
                              <span className="font-semibold">
                                {viewingCustomer.dl_kyc.verified_address}
                              </span>
                            </div>
                          )}
                          {(viewingCustomer.dl_kyc.dl_pdf_url ||
                            viewingCustomer.dl_kyc.transaction_id ||
                            viewingCustomer.aadhaar_kyc?.transaction_id) && (
                            <div className="col-span-2 pt-0.5">
                              <button
                                type="button"
                                onClick={async () => {
                                  try {
                                    await openAuthenticatedPdf(
                                      `/kyc/aadhaar/dl-pdf/customer/${encodeURIComponent(viewingCustomer._id)}`,
                                      `driving_licence_${viewingCustomer._id.slice(-8)}.pdf`
                                    );
                                  } catch (e) {
                                    toast.error(e.message || "Could not open Driving Licence PDF");
                                  }
                                }}
                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                              >
                                <Download className="w-3 h-3" />
                                Open Official DigiLocker Driving Licence PDF
                              </button>
                            </div>
                          )}
                        </div>
                        </div>
                      </div>
                    )}

                    <div className="text-[11px] text-muted-foreground pt-1">
                      Registered on{" "}
                      {viewingCustomer.createdAt || viewingCustomer.created_at
                        ? format(
                            new Date(
                              viewingCustomer.createdAt || viewingCustomer.created_at
                            ),
                            "dd MMM yyyy"
                          )
                        : "N/A"}
                    </div>
                  </TabsContent>

                  <TabsContent value="documents" className="mt-3 space-y-3">
                    <div className="space-y-2">
                      <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
                        Primary Verification IDs
                      </p>

                      {(viewingCustomer.aadhaar_kyc?.aadhaar_pdf_url ||
                        viewingCustomer.aadhaar_kyc?.transaction_id) ? (
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await openAuthenticatedPdf(
                                `/kyc/aadhaar/pdf/customer/${encodeURIComponent(viewingCustomer._id)}`,
                                `aadhaar_${viewingCustomer._id.slice(-8)}.pdf`
                              );
                            } catch (e) {
                              toast.error(e.message || "Could not open Aadhaar PDF");
                            }
                          }}
                          className="w-full flex items-center justify-between p-3 rounded-xl border border-emerald-500/30 bg-emerald-500/5 hover:bg-emerald-500/10 transition-colors text-left cursor-pointer"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-8 h-8 rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                              <FileCheck2 className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-emerald-700 dark:text-emerald-400 truncate">
                                Aadhaar Card (DigiLocker PDF)
                              </p>
                              <p className="text-[10px] text-muted-foreground font-mono truncate">
                                {viewingCustomer.aadhaar_kyc?.masked_aadhaar || "Verified Official PDF"}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0 text-emerald-600 dark:text-emerald-400 text-xs font-semibold">
                            <Eye className="w-4 h-4" />
                            <span>View PDF</span>
                          </div>
                        </button>
                      ) : (
                        <DocumentImageViewer
                          url={viewingCustomer.aadhaar_image_url}
                          endpointPath={
                            viewingCustomer.aadhaar_image_url
                              ? `/kyc/aadhaar/photo/customer/${encodeURIComponent(viewingCustomer._id)}?doc=aadhaar_upload`
                              : null
                          }
                          label="Aadhaar Card"
                        />
                      )}

                      {(viewingCustomer.dl_kyc?.dl_pdf_url ||
                        viewingCustomer.dl_kyc?.status === "verified") ? (
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await openAuthenticatedPdf(
                                `/kyc/aadhaar/dl-pdf/customer/${encodeURIComponent(viewingCustomer._id)}`,
                                `driving_licence_${viewingCustomer._id.slice(-8)}.pdf`
                              );
                            } catch (e) {
                              toast.error(e.message || "Could not open Driving Licence PDF");
                            }
                          }}
                          className="w-full flex items-center justify-between p-3 rounded-xl border border-blue-500/30 bg-blue-500/5 hover:bg-blue-500/10 transition-colors text-left cursor-pointer"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-8 h-8 rounded-lg bg-blue-500/15 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                              <FileCheck2 className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-blue-700 dark:text-blue-400 truncate">
                                Driving Licence (DigiLocker PDF)
                              </p>
                              <p className="text-[10px] text-muted-foreground font-mono truncate">
                                {viewingCustomer.dl_kyc?.dl_number || "Verified Official PDF"}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0 text-blue-600 dark:text-blue-400 text-xs font-semibold">
                            <Eye className="w-4 h-4" />
                            <span>View PDF</span>
                          </div>
                        </button>
                      ) : (
                        <DocumentImageViewer
                          url={viewingCustomer.license_image_url}
                          endpointPath={
                            viewingCustomer.license_image_url
                              ? `/kyc/aadhaar/photo/customer/${encodeURIComponent(viewingCustomer._id)}?doc=license_upload`
                              : null
                          }
                          label="Driving License"
                        />
                      )}
                    </div>

                    {viewingCustomer.extra_documents?.length > 0 && (
                      <div className="space-y-2 pt-2 border-t border-border">
                        <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
                          Additional Documents
                        </p>
                        <div className="grid grid-cols-1 gap-2">
                          {viewingCustomer.extra_documents.map((url, index) => (
                            <DocumentImageViewer
                              key={index}
                              url={url}
                              endpointPath={
                                url
                                  ? `/kyc/aadhaar/photo/customer/${encodeURIComponent(viewingCustomer._id)}?doc=extra&index=${index}`
                                  : null
                              }
                              label={`Document ${index + 1}`}
                            />
                          ))}
                        </div>
                      </div>
                    )}

                    {viewingCustomer.signed_agreements?.length > 0 && (
                      <div className="space-y-2 pt-2 border-t border-border">
                        <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
                          Signed Rental Agreements (eSign)
                        </p>
                        <div className="space-y-2">
                          {viewingCustomer.signed_agreements.map((ag, idx) => (
                            <div
                              key={ag.document_id || idx}
                              className="flex items-center justify-between p-2.5 bg-emerald-500/5 border border-emerald-500/20 rounded-xl text-xs"
                            >
                              <div className="min-w-0">
                                <p className="font-bold text-foreground truncate flex items-center gap-1.5">
                                  <FileCheck2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                                  {ag.document_name || "Rental Agreement"}
                                </p>
                                <p className="text-[10px] text-muted-foreground font-mono">
                                  {ag.signed_at
                                    ? format(new Date(ag.signed_at), "dd MMM yyyy, hh:mm a")
                                    : "Signed"}{" "}
                                  {ag.reference_id ? `• ${ag.reference_id}` : ""}
                                </p>
                              </div>
                              {ag.signed_document_url && (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    try {
                                      if (ag.booking_id) {
                                        await openAuthenticatedPdf(
                                          `/esign/document/${encodeURIComponent(ag.booking_id)}`,
                                          ag.document_name || "Rental_Agreement.pdf"
                                        );
                                      } else {
                                        window.open(ag.signed_document_url, "_blank", "noopener,noreferrer");
                                      }
                                    } catch (e) {
                                      toast.error(e.message || "Could not open Signed Agreement PDF");
                                    }
                                  }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 font-semibold hover:bg-emerald-500/25 shrink-0 cursor-pointer"
                                >
                                  <Download className="w-3 h-3" /> PDF
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {!viewingCustomer.aadhaar_image_url &&
                      !viewingCustomer.aadhaar_kyc?.aadhaar_pdf_url &&
                      !viewingCustomer.aadhaar_kyc?.transaction_id &&
                      !viewingCustomer.license_image_url &&
                      !viewingCustomer.dl_kyc?.dl_pdf_url &&
                      viewingCustomer.dl_kyc?.status !== "verified" &&
                      (!viewingCustomer.extra_documents ||
                        viewingCustomer.extra_documents.length === 0) &&
                      (!viewingCustomer.signed_agreements ||
                        viewingCustomer.signed_agreements.length === 0) && (
                        <div className="flex flex-col items-center justify-center py-6 text-center bg-muted/20 rounded-xl border border-dashed border-border">
                          <FileImage className="w-8 h-8 text-muted-foreground mb-1.5 opacity-30" />
                          <p className="text-xs text-muted-foreground">
                            No documents uploaded for this rider
                          </p>
                        </div>
                      )}
                  </TabsContent>

                  <TabsContent value="bookings" className="mt-3">
                    <CustomerBookingsPanel customerId={viewingCustomer._id} />
                  </TabsContent>
                </Tabs>
              </div>
            </ScrollArea>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

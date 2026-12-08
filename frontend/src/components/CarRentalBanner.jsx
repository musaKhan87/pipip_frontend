import { useState } from "react";
import {
  Car,
  Users,
  KeyRound,
  UserCheck,
  ArrowRight,
  Calendar,
  MapPin,
  Gauge,
  Phone,
  Mail,
  User,
  CheckCircle2,
  MessageCircle,
  Sparkles,
  Loader2,
  AlertCircle,
} from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "./ui/dialog";
import { Button } from "./ui/button";
import axios from "axios";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { API_BASE_URL } from "../config/api";

const INITIAL_FORM = {
  startDate: "",
  endDate: "",
  preference: "",
  distance: "",
  startLocation: "",
  endLocation: "",
  withDriver: null,
  name: "",
  phone: "",
  email: "",
};

export default function CarRentalBanner() {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(INITIAL_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [submittedData, setSubmittedData] = useState(null);

  const handleOpenModal = () => {
    setForm(INITIAL_FORM);
    setError("");
    setSubmittedData(null);
    setOpen(true);
  };

  const handleOpenChange = (nextOpen) => {
    setOpen(nextOpen);
    if (!nextOpen) {
      setForm(INITIAL_FORM);
      setError("");
      setSubmittedData(null);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!form.startDate || !form.endDate) {
      setError("Please select both pickup and return date & time.");
      return;
    }
    if (new Date(form.endDate) <= new Date(form.startDate)) {
      setError("Return date & time must be after pickup date & time.");
      return;
    }
    if (!form.preference) {
      setError("Please choose a 5-Seater or 7-Seater car preference.");
      return;
    }
    const distNum = Number(form.distance);
    if (!Number.isFinite(distNum) || distNum < 1) {
      setError("Please enter a valid estimated distance in kms.");
      return;
    }
    if (!form.startLocation.trim() || !form.endLocation.trim()) {
      setError("Please enter both pickup and return locations.");
      return;
    }
    if (form.withDriver === null) {
      setError("Please select Self-Drive or With Driver.");
      return;
    }
    if (!form.name.trim()) {
      setError("Please enter your full name.");
      return;
    }
    const cleanPhone = form.phone.replace(/\D/g, "");
    if (cleanPhone.length !== 10) {
      setError("Please enter a valid 10-digit phone number.");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        name: form.name.trim(),
        phone: cleanPhone,
        email: form.email.trim() || undefined,
        startDate: form.startDate,
        endDate: form.endDate,
        preference: form.preference,
        distance: distNum,
        startLocation: form.startLocation.trim(),
        endLocation: form.endLocation.trim(),
        withDriver: Boolean(form.withDriver),
      };

      const res = await axios.post(`${API_BASE_URL}/car-rentals`, payload);
      setSubmittedData(res.data?.data || payload);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Could not submit your inquiry right now. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="py-10 sm:py-14 bg-gradient-to-b from-[#F8FAFC] to-white border-t border-slate-200/80">
      <div className="container mx-auto px-4 lg:px-8">
        <div className="max-w-6xl mx-auto rounded-3xl overflow-hidden bg-slate-950 border border-slate-800/80 shadow-2xl shadow-slate-900/15">
          {/* MOBILE VIEW: Uncropped 16:9 visual window on top + clean card below */}
          <div className="lg:hidden">
            <div className="relative aspect-video w-full overflow-hidden bg-slate-900">
              <picture>
                <source srcSet="/Car_Bg2.webp" type="image/webp" />
                <img
                  src="/Car_Bg2.png"
                  alt="Luxury Car Rental Fleet"
                  width="1200"
                  height="675"
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover"
                />
              </picture>
            </div>

            <div className="p-5 sm:p-6 bg-slate-950 text-white space-y-4">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-teal-500/15 text-teal-300 border border-teal-400/30 text-[11px] font-black uppercase tracking-wider">
                <Sparkles className="w-3.5 h-3.5" />
                <span>New Fleet Launch</span>
              </div>

              <div className="space-y-1.5">
                <h2 className="font-display text-2xl font-black tracking-tight text-white leading-tight">
                  We Have Started Car Rentals Too!
                </h2>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  Comfortable 5-seater &amp; 7-seater cars available for Self-Drive or With Driver.
                </p>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-1">
                <div className="p-2.5 rounded-xl bg-white/5 border border-white/10 text-center">
                  <Users className="w-4 h-4 text-teal-400 mx-auto mb-1" />
                  <span className="text-[11px] font-bold text-slate-200 block">5 &amp; 7 Seater</span>
                </div>
                <div className="p-2.5 rounded-xl bg-white/5 border border-white/10 text-center">
                  <KeyRound className="w-4 h-4 text-teal-400 mx-auto mb-1" />
                  <span className="text-[11px] font-bold text-slate-200 block">Self-Drive</span>
                </div>
                <div className="p-2.5 rounded-xl bg-white/5 border border-white/10 text-center">
                  <UserCheck className="w-4 h-4 text-teal-400 mx-auto mb-1" />
                  <span className="text-[11px] font-bold text-slate-200 block">Chauffeur</span>
                </div>
              </div>

              <Button
                onClick={handleOpenModal}
                className="w-full h-12 rounded-2xl bg-gradient-to-r from-teal-400 to-emerald-400 hover:from-teal-300 hover:to-emerald-300 text-slate-950 font-black text-sm shadow-lg shadow-teal-500/20 flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition-all"
              >
                <Car className="w-4 h-4" />
                <span>Inquire for Car Rental</span>
                <ArrowRight className="w-4 h-4" />
              </Button>
            </div>
          </div>

          {/* DESKTOP / BIG SCREEN VIEW: Cinematic widescreen layout */}
          <div className="hidden lg:grid lg:grid-cols-12 min-h-[380px] relative">
            <div className="lg:col-span-6 p-10 xl:p-12 flex flex-col justify-center relative z-10 bg-gradient-to-r from-slate-950 via-slate-950 to-slate-950/90">
              <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-teal-500/15 text-teal-300 border border-teal-400/30 text-xs font-black uppercase tracking-wider w-fit mb-4">
                <Sparkles className="w-3.5 h-3.5" />
                <span>New Fleet Launch • Car Rentals</span>
              </div>

              <h2 className="font-display text-3xl xl:text-4xl font-black tracking-tight text-white leading-[1.15] mb-3">
                We Have Started{" "}
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-teal-300 via-emerald-300 to-cyan-300">
                  Car Rentals Too!
                </span>
              </h2>

              <p className="text-sm xl:text-base text-slate-300 leading-relaxed mb-6 max-w-lg">
                Travel in comfort with our 5-seater &amp; 7-seater cars — choose flexible Self-Drive freedom or relax with a professional Chauffeur.
              </p>

              <div className="flex flex-wrap items-center gap-3 mb-7">
                <span className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/5 border border-white/10 text-xs font-bold text-slate-200">
                  <Users className="w-4 h-4 text-teal-400" />
                  5 &amp; 7 Seater Fleet
                </span>
                <span className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/5 border border-white/10 text-xs font-bold text-slate-200">
                  <KeyRound className="w-4 h-4 text-teal-400" />
                  Self-Drive Freedom
                </span>
                <span className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/5 border border-white/10 text-xs font-bold text-slate-200">
                  <UserCheck className="w-4 h-4 text-teal-400" />
                  Chauffeur Available
                </span>
              </div>

              <div>
                <Button
                  onClick={handleOpenModal}
                  size="lg"
                  className="h-12 px-7 rounded-2xl bg-gradient-to-r from-teal-400 to-emerald-400 hover:from-teal-300 hover:to-emerald-300 text-slate-950 font-black text-sm shadow-xl shadow-teal-500/20 inline-flex items-center gap-2.5 cursor-pointer active:scale-95 transition-all"
                >
                  <Car className="w-4 h-4" />
                  <span>Inquire for Car Rental</span>
                  <ArrowRight className="w-4 h-4" />
                </Button>
              </div>
            </div>

            <div className="lg:col-span-6 relative overflow-hidden">
              <div className="absolute inset-y-0 left-0 w-24 bg-gradient-to-r from-slate-950 to-transparent z-10 pointer-events-none" />
              <picture>
                <source srcSet="/Car_Bg2.webp" type="image/webp" />
                <img
                  src="/Car_Bg2.png"
                  alt="Luxury Car Rental Fleet"
                  width="1200"
                  height="675"
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover object-center"
                />
              </picture>
            </div>
          </div>
        </div>
      </div>

      {/* CAR RENTAL INQUIRY MODAL */}
      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent className="sm:max-w-xl max-h-[90vh] overflow-y-auto bg-white text-slate-900 border border-slate-200 rounded-3xl p-5 sm:p-7 shadow-2xl [color-scheme:light]">
          {submittedData ? (
            <div className="py-4 text-center space-y-5">
              <div className="w-16 h-16 mx-auto rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center">
                <CheckCircle2 className="w-9 h-9" />
              </div>

              <div className="space-y-1.5">
                <h3 className="font-display text-xl sm:text-2xl font-black text-slate-900">
                  Car Rental Inquiry Submitted!
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 max-w-md mx-auto">
                  Thank you, <strong className="text-slate-900">{submittedData.name}</strong>. Our fleet team has received your request and will reach out shortly.
                </p>
              </div>

              <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-4 text-left text-xs space-y-2">
                <div className="flex justify-between">
                  <span className="text-slate-500">Car Preference</span>
                  <span className="font-bold text-slate-900 capitalize">{submittedData.preference}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Driver Option</span>
                  <span className="font-bold text-slate-900">
                    {submittedData.withDriver ? "With Driver" : "Self-Drive"}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-slate-500 shrink-0">Route</span>
                  <span className="font-bold text-slate-900 text-right">
                    {submittedData.startLocation} → {submittedData.endLocation}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Estimated Distance</span>
                  <span className="font-bold text-slate-900">{submittedData.distance} kms</span>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                <a
                  href={`https://wa.me/919137858573?text=${encodeURIComponent(
                    `Hi Pipip Rentals! I just submitted a Car Rental Inquiry (${submittedData.preference}, ${
                      submittedData.withDriver ? "With Driver" : "Self-Drive"
                    }) from ${submittedData.startLocation} to ${submittedData.endLocation} (${
                      submittedData.distance
                    } kms). Name: ${submittedData.name}, Phone: ${submittedData.phone}`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1"
                >
                  <Button
                    type="button"
                    className="w-full h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>WhatsApp Support</span>
                  </Button>
                </a>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => handleOpenChange(false)}
                  className="h-11 px-6 rounded-xl font-bold text-xs sm:text-sm border-slate-300 text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Done
                </Button>
              </div>
            </div>
          ) : (
            <>
              <DialogHeader className="space-y-1.5 text-left">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-teal-50 text-teal-800 border border-teal-200 text-[11px] font-black w-fit">
                  <Car className="w-3.5 h-3.5 text-teal-600" />
                  <span>CAR RENTAL INQUIRY</span>
                </div>
                <DialogTitle className="font-display text-xl sm:text-2xl font-black text-slate-900">
                  Request Your Car Rental
                </DialogTitle>
                <DialogDescription className="text-xs sm:text-sm text-slate-500">
                  Share your trip schedule and preferences. We will confirm availability and share the best quote.
                </DialogDescription>
              </DialogHeader>

              <form onSubmit={handleSubmit} className="space-y-4 mt-2">
                {error && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                {/* 1 & 2. Start & End Date & Time */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="car-start-date" className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-blue-600" />
                      <span>Start Date &amp; Time *</span>
                    </Label>
                    <Input
                      id="car-start-date"
                      type="datetime-local"
                      required
                      value={form.startDate}
                      onChange={(e) => setForm((p) => ({ ...p, startDate: e.target.value }))}
                      className="h-10 rounded-xl bg-white border-slate-200 text-slate-900 text-xs sm:text-sm [color-scheme:light]"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="car-end-date" className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-blue-600" />
                      <span>End Date &amp; Time *</span>
                    </Label>
                    <Input
                      id="car-end-date"
                      type="datetime-local"
                      required
                      min={form.startDate || undefined}
                      value={form.endDate}
                      onChange={(e) => setForm((p) => ({ ...p, endDate: e.target.value }))}
                      className="h-10 rounded-xl bg-white border-slate-200 text-slate-900 text-xs sm:text-sm [color-scheme:light]"
                    />
                  </div>
                </div>

                {/* 3. Car Preference: 5-Seater or 7-Seater */}
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold text-slate-700">Car Preference *</Label>
                  <div className="grid grid-cols-2 gap-3">
                    {[
                      { value: "5 seater", label: "5-Seater", sub: "Sedan / Compact SUV" },
                      { value: "7 seater", label: "7-Seater", sub: "MPV / Family SUV" },
                    ].map((opt) => {
                      const active = form.preference === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setForm((p) => ({ ...p, preference: opt.value }))}
                          className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                            active
                              ? "border-blue-600 bg-blue-50/70 ring-2 ring-blue-500/20"
                              : "border-slate-200 bg-white hover:border-slate-300"
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-sm font-black text-slate-900">{opt.label}</span>
                            <Users className={`w-4 h-4 ${active ? "text-blue-600" : "text-slate-400"}`} />
                          </div>
                          <span className="text-[11px] text-slate-500 block mt-0.5">{opt.sub}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 4. Estimated Distance */}
                <div className="space-y-1.5">
                  <Label htmlFor="car-distance" className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                    <Gauge className="w-3.5 h-3.5 text-blue-600" />
                    <span>Estimated Distance (in kms) *</span>
                  </Label>
                  <Input
                    id="car-distance"
                    type="number"
                    min="1"
                    required
                    placeholder="e.g. 150"
                    value={form.distance}
                    onChange={(e) => setForm((p) => ({ ...p, distance: e.target.value }))}
                    className="h-10 rounded-xl bg-white border-slate-200 text-slate-900"
                  />
                </div>

                {/* 5 & 6. Start & End Locations */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="car-start-loc" className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Pickup Location *</span>
                    </Label>
                    <Input
                      id="car-start-loc"
                      type="text"
                      required
                      placeholder="Enter pickup address"
                      value={form.startLocation}
                      onChange={(e) => setForm((p) => ({ ...p, startLocation: e.target.value }))}
                      className="h-10 rounded-xl bg-white border-slate-200 text-slate-900"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="car-end-loc" className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-rose-500" />
                      <span>Return Location *</span>
                    </Label>
                    <Input
                      id="car-end-loc"
                      type="text"
                      required
                      placeholder="Enter return address"
                      value={form.endLocation}
                      onChange={(e) => setForm((p) => ({ ...p, endLocation: e.target.value }))}
                      className="h-10 rounded-xl bg-white border-slate-200 text-slate-900"
                    />
                  </div>
                </div>

                {/* 7. Driver Option */}
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold text-slate-700">Driver Option *</Label>
                  <div className="grid grid-cols-2 gap-3">
                    {[
                      { value: false, label: "Self-Drive", icon: KeyRound },
                      { value: true, label: "With Driver", icon: UserCheck },
                    ].map((opt) => {
                      const active = form.withDriver === opt.value;
                      const Icon = opt.icon;
                      return (
                        <button
                          key={opt.label}
                          type="button"
                          onClick={() => setForm((p) => ({ ...p, withDriver: opt.value }))}
                          className={`p-3 rounded-2xl border flex items-center justify-center gap-2 transition-all cursor-pointer ${
                            active
                              ? "border-blue-600 bg-blue-50/70 text-blue-900 ring-2 ring-blue-500/20"
                              : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
                          }`}
                        >
                          <Icon className={`w-4 h-4 ${active ? "text-blue-600" : "text-slate-400"}`} />
                          <span className="text-xs sm:text-sm font-bold">{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 8. Customer Details */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 border-t border-slate-100">
                  <div className="space-y-1.5">
                    <Label htmlFor="car-name" className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                      <User className="w-3.5 h-3.5 text-slate-500" />
                      <span>Full Name *</span>
                    </Label>
                    <Input
                      id="car-name"
                      type="text"
                      required
                      placeholder="Your full name"
                      value={form.name}
                      onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                      className="h-10 rounded-xl bg-white border-slate-200 text-slate-900"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="car-phone" className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                      <Phone className="w-3.5 h-3.5 text-slate-500" />
                      <span>10-Digit Phone *</span>
                    </Label>
                    <Input
                      id="car-phone"
                      type="tel"
                      required
                      maxLength={10}
                      placeholder="9876543210"
                      value={form.phone}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, phone: e.target.value.replace(/\D/g, "").slice(0, 10) }))
                      }
                      className="h-10 rounded-xl bg-white border-slate-200 text-slate-900"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="car-email" className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5 text-slate-500" />
                    <span>Email (Optional)</span>
                  </Label>
                  <Input
                    id="car-email"
                    type="email"
                    placeholder="you@example.com"
                    value={form.email}
                    onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                    className="h-10 rounded-xl bg-white border-slate-200 text-slate-900"
                  />
                </div>

                <Button
                  type="submit"
                  disabled={submitting}
                  className="w-full h-11 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-black text-sm shadow-md shadow-blue-500/20 cursor-pointer"
                >
                  {submitting ? (
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Submitting Inquiry...
                    </span>
                  ) : (
                    "Submit Car Rental Inquiry"
                  )}
                </Button>
              </form>
            </>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}

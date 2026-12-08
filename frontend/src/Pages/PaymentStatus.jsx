import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { format } from "date-fns";
import {
  CheckCircle2,
  XCircle,
  Loader2,
  Phone,
  MessageCircle,
  ArrowRight,
  Calendar,
  Bike,
} from "lucide-react";
import Header from "../components/Header";
import Footer from "../components/Footer";
import { Button } from "../components/ui/button";
import { API_BASE_URL } from "../config/api";
import useSEO from "../hooks/useSEO";

export default function PaymentStatus() {
  useSEO({
    title: "Payment Status | Pipip Services",
    description: "Booking payment verification status.",
    canonicalPath: "/payment-status",
    noindex: true,
  });
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const orderId = searchParams.get("order_id");

  const [status, setStatus] = useState("loading"); // "loading" | "paid" | "failed"
  const [booking, setBooking] = useState(null);

  useEffect(() => {
    if (!orderId) {
      setStatus("failed");
      return;
    }

    let cancelled = false;

    const verifyOrder = async () => {
      for (let attempt = 0; attempt < 5; attempt++) {
        if (cancelled) return;
        try {
          const res = await fetch(`${API_BASE_URL}/payment/verify/${encodeURIComponent(orderId)}`);
          const data = await res.json();
          if (data?.status === "PAID") {
            if (!cancelled) {
              setBooking(data.booking || null);
              setStatus("paid");
            }
            return;
          }
        } catch (err) {
          console.error("PaymentStatus verification attempt failed:", err);
        }

        if (attempt < 4) {
          await new Promise((r) => setTimeout(r, 1500));
        }
      }

      if (!cancelled) {
        setStatus("failed");
      }
    };

    verifyOrder();
    return () => {
      cancelled = true;
    };
  }, [orderId]);

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      <Header />
      <main className="flex-1 flex items-center justify-center px-4 pt-24 pb-16">
        <div className="w-full max-w-md bg-white border border-slate-200/90 rounded-3xl shadow-xl shadow-slate-900/5 overflow-hidden">
          {status === "loading" && (
            <div className="p-8 text-center space-y-4">
              <div className="w-16 h-16 mx-auto rounded-2xl bg-blue-50 border border-blue-200 text-blue-600 flex items-center justify-center">
                <Loader2 className="w-8 h-8 animate-spin" />
              </div>
              <h1 className="font-display text-xl font-black text-slate-900">
                Verifying Your Payment...
              </h1>
              <p className="text-xs sm:text-sm text-slate-500">
                Please wait a moment while we confirm your reservation with Cashfree.
              </p>
            </div>
          )}

          {status === "paid" && (
            <div>
              <div className="bg-gradient-to-br from-emerald-600 to-teal-700 p-6 text-center text-white">
                <div className="w-14 h-14 mx-auto rounded-2xl bg-white/15 flex items-center justify-center mb-3">
                  <CheckCircle2 className="w-8 h-8 text-white" />
                </div>
                <h1 className="font-display text-2xl font-black">
                  Booking Confirmed!
                </h1>
                <p className="text-xs text-emerald-100 mt-1">
                  {booking?._id
                    ? `Order #${String(booking._id).slice(-8).toUpperCase()}`
                    : `Reference: ${orderId}`}
                </p>
              </div>

              <div className="p-6 space-y-4 text-xs">
                {booking ? (
                  <>
                    <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                      <span className="text-slate-500 flex items-center gap-1.5">
                        <Bike className="w-4 h-4 text-blue-600" />
                        Vehicle
                      </span>
                      <span className="font-bold text-slate-900">
                        {booking.vehicle_make_model || "Two-Wheeler"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                      <span className="text-slate-500 flex items-center gap-1.5">
                        <Calendar className="w-4 h-4 text-blue-600" />
                        Pickup
                      </span>
                      <span className="font-bold text-slate-900">
                        {format(new Date(booking.start_datetime), "dd MMM yyyy, hh:mm a")}
                      </span>
                    </div>
                    <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                      <span className="text-slate-500">Return</span>
                      <span className="font-bold text-slate-900">
                        {format(new Date(booking.end_datetime), "dd MMM yyyy, hh:mm a")}
                      </span>
                    </div>
                    <div className="flex items-center justify-between bg-emerald-50 border border-emerald-200/80 rounded-xl p-3">
                      <span className="font-bold text-emerald-900">Paid Online</span>
                      <span className="text-base font-black text-emerald-700">
                        ₹{booking.paid_amount || 0}
                      </span>
                    </div>
                  </>
                ) : (
                  <p className="text-slate-600 text-center">
                    Your payment for order <strong>{orderId}</strong> has been confirmed! Our hub team will reach out shortly.
                  </p>
                )}

                <div className="pt-2 flex flex-col sm:flex-row gap-2.5">
                  <Button
                    onClick={() => navigate("/")}
                    className="flex-1 h-11 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold cursor-pointer"
                  >
                    <span>Back to Home</span>
                    <ArrowRight className="w-4 h-4 ml-1.5" />
                  </Button>
                  <a
                    href={`https://wa.me/919137858573?text=${encodeURIComponent(
                      `Hi Pipip Rentals! My payment is complete for order ${orderId}.`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1"
                  >
                    <Button
                      variant="outline"
                      className="w-full h-11 rounded-xl border-emerald-300 text-emerald-700 hover:bg-emerald-50 font-bold cursor-pointer"
                    >
                      <MessageCircle className="w-4 h-4 mr-1.5" />
                      WhatsApp Hub
                    </Button>
                  </a>
                </div>
              </div>
            </div>
          )}

          {status === "failed" && (
            <div className="p-7 text-center space-y-4">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center">
                <XCircle className="w-8 h-8" />
              </div>
              <h1 className="font-display text-xl font-black text-slate-900">
                Payment Not Confirmed
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                We could not confirm payment for{" "}
                <strong className="text-slate-900">{orderId || "this order"}</strong>. If money was deducted from your bank, please contact our hub team right away — we will verify and confirm your ride immediately.
              </p>
              <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
                <a href="tel:9967406205" className="flex-1">
                  <Button className="w-full h-11 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold cursor-pointer">
                    <Phone className="w-4 h-4 mr-1.5" />
                    Call +91 9967406205
                  </Button>
                </a>
                <Button
                  variant="outline"
                  onClick={() => navigate("/catalog")}
                  className="flex-1 h-11 rounded-xl font-bold border-slate-300 cursor-pointer"
                >
                  Browse Bikes
                </Button>
              </div>
            </div>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
}

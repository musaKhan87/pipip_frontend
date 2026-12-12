import { useState, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Bell,
  Smartphone,
  ShieldCheck,
  Trash2,
  Check,
  Radio,
  Volume2,
  Layers,
  ArrowRight,
  AlertTriangle,
  Car,
  Phone,
} from "lucide-react";
import axios from "axios";
import { useOutletContext, useNavigate } from "react-router-dom";
import { cn } from "../../lib/util";
import { Button } from "../../components/ui/button";
import { Card, CardContent } from "../../components/ui/card";
import { useAuth } from "../../lib/AuthProvider";
import { API_BASE_URL } from "../../config/api";

export default function NotificationsCenter() {
  const { logs, setLogs } = useOutletContext();
  const { user } = useAuth();
  const [deviceLinked, setDeviceLinked] = useState(false);
  const [linkingProcess, setLinkingProcess] = useState(false);
  const [activeFilter, setActiveFilter] = useState("all");
  const [visibleLimit, setVisibleLimit] = useState(30);
  const navigate = useNavigate();

  useEffect(() => {
    setVisibleLimit(30);
  }, [activeFilter]);

  const filteredLogs = useMemo(() => {
    return logs.filter((log) => {
      if (activeFilter === "order") return log.type === "order";
      if (activeFilter === "car_rental") return log.type === "car_rental";
      if (activeFilter === "expiry") return log.type === "expiry";
      if (activeFilter === "unread") return !log.read;
      return true;
    });
  }, [logs, activeFilter]);

  const displayedLogs = useMemo(() => {
    return filteredLogs.slice(0, visibleLimit);
  }, [filteredLogs, visibleLimit]);

  // VAPID Public Verification Key
  const VAPID_PUBLIC_KEY =
    "BFhOnyhmPGzc1XKkduQyPvPZoHetFaAojz0d39D9UuKo76f4_VVlpGGwwBrtJChDq0BFQZWEhlORcG-tGmnjOZE";

  // Cryptographic string conversion parser
  function urlBase64ToUint8Array(base64String) {
    const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
    const base64 = (base64String + padding)
      .replace(/\-/g, "+")
      .replace(/_/g, "/");
    const rawData = window.atob(base64);
    const outputArray = new Uint8Array(rawData.length);
    for (let i = 0; i < rawData.length; ++i) {
      outputArray[i] = rawData.charCodeAt(i);
    }
    return outputArray;
  }

  useEffect(() => {
    // 1. Verify active push registrations in browser cache
    if ("serviceWorker" in navigator && "PushManager" in window) {
      navigator.serviceWorker.getRegistration().then((reg) => {
        if (reg) {
          reg.pushManager.getSubscription().then((sub) => {
            if (sub) setDeviceLinked(true);
          });
        }
      });
    }
  }, []);

  // Handshake to request smartphone OS locks-screen visibility permissions
  const syncSmartDeviceNotificationChannels = async () => {
    if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
      alert(
        "This mobile browser environment does not support system push background threads.",
      );
      return;
    }

    setLinkingProcess(true);
    try {
      const registration = await navigator.serviceWorker.ready;
      const authorizationStatus = await Notification.requestPermission();

      if (authorizationStatus !== "granted") {
        alert(
          "Notification permissions blocked. Check browser lock-icon privacy panel settings to grant access.",
        );
        setLinkingProcess(false);
        return;
      }

      let activeTokenSubscription =
        await registration.pushManager.getSubscription();
      if (!activeTokenSubscription) {
        activeTokenSubscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
        });
      }

      const userAreaId = user?.areaId?._id || user?.areaId || user?.assigned_areas?.[0]?._id || user?.assigned_areas?.[0] || null;
      // Ship device endpoint token credentials safely up to our node endpoint routes
      await axios.post(
        `${API_BASE_URL}/notifications/subscribe`,
        {
          ...activeTokenSubscription.toJSON(),
          areaId: userAreaId ? userAreaId.toString() : null,
          userId: user?._id || null,
        },
        { credentials: true },
      );

      setDeviceLinked(true);
      setLogs((prev) => [
        {
          id: Date.now(),
          title: "📱 Device Synced!",
          message:
            "WhatsApp-style smartphone lock screen push banners are now active for this browser.",
          type: "success",
          read: false,
          time: "Just Now",
        },
        ...prev,
      ]);
    } catch (error) {
      console.error("Device notification linkage sync down error:", error);
      alert("Could not register token endpoints with Express API.");
    } finally {
      setLinkingProcess(false);
    }
  };

  return (
    <div className="w-full space-y-5 sm:space-y-6">
      {/* Header matching the modern app layout */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
        <div>
          <h1 className="text-2xl sm:text-3xl font-display font-extrabold tracking-tight text-foreground">
            Notification Center
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
            Real-time online orders, hub requests, and fleet compliance alerts
          </p>
        </div>
      </div>

      {/* Sleek, premium designed Mobile push Link card */}
      <Card className="bg-card border-border shadow-sm overflow-hidden">
        <CardContent className="p-4 sm:p-6 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 sm:gap-6">
          <div className="flex items-center gap-3 sm:gap-4">
            <div className="p-3 bg-blue-500/10 dark:bg-blue-500/15 rounded-2xl border border-blue-500/20 shrink-0">
              <Smartphone className="w-6 h-6 text-blue-600 dark:text-blue-400 animate-pulse" />
            </div>
            <div>
              <h3 className="font-bold text-base sm:text-lg text-foreground">
                Mobile Push Notification Handshake
              </h3>
              <p className="text-muted-foreground text-xs sm:text-sm mt-0.5 max-w-xl leading-relaxed">
                Connect your mobile browser to receive instant lock-screen notifications the exact second a rider books online.
              </p>
            </div>
          </div>

          <Button
            onClick={syncSmartDeviceNotificationChannels}
            disabled={linkingProcess || deviceLinked}
            className={cn(
              "w-full md:w-auto h-11 px-5 rounded-xl font-semibold transition-all duration-300 shadow-md flex items-center justify-center gap-2",
              deviceLinked
                ? "bg-zinc-100 text-zinc-500 border border-zinc-200 hover:bg-zinc-100 shadow-none cursor-default dark:bg-zinc-800 dark:border-zinc-700 dark:text-zinc-400"
                : "bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white shadow-blue-500/25 active:scale-95 cursor-pointer"
            )}
          >
            {deviceLinked ? (
              <>
                <ShieldCheck className="w-4 h-4 text-emerald-500" /> Phone Synced
              </>
            ) : linkingProcess ? (
              "Binding Handshake..."
            ) : (
              <>
                <Radio className="w-3.5 h-3.5 text-white animate-ping" /> Link Admin Phone
              </>
            )}
          </Button>
        </CardContent>
      </Card>

      {/* ========================================================================= */}
      {/* 📑 ALERT HISTORY HEADER & SEGMENTED CONTROLS */}
      {/* ========================================================================= */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-1">
          <div className="flex items-center gap-2">
            <Bell className="w-5 h-5 text-zinc-700 dark:text-zinc-300" />
            <h3 className="font-display text-base sm:text-lg font-bold text-foreground">
              Alert Stream
            </h3>
            {logs.filter((l) => !l.read).length > 0 && (
              <span className="bg-rose-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-full animate-pulse shadow-2xs">
                {logs.filter((l) => !l.read).length} UNREAD
              </span>
            )}
          </div>

          <div className="flex items-center gap-3 text-xs font-semibold">
            <button
              onClick={() =>
                setLogs((prev) => prev.map((l) => ({ ...l, read: true })))
              }
              className="text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1 active:scale-95"
            >
              <Check className="w-3.5 h-3.5" /> Mark all read
            </button>
            <span className="text-border">|</span>
            <button
              onClick={() => {
                const dismissibleIds = logs
                  .filter(
                    (l) =>
                      l.id.toString().startsWith("expiry-") ||
                      l.id.toString().startsWith("car-rental-") ||
                      l.id.toString().startsWith("order-")
                  )
                  .map((l) => l.id);
                if (dismissibleIds.length > 0) {
                  try {
                    const saved = localStorage.getItem("pipip_dismissed_notifications");
                    const dismissed = saved ? JSON.parse(saved) : [];
                    const updated = Array.from(new Set([...dismissed, ...dismissibleIds]));
                    localStorage.setItem("pipip_dismissed_notifications", JSON.stringify(updated));
                  } catch (e) {
                    console.error("Failed to dismiss alerts during reset", e);
                  }
                }
                setLogs([]);
              }}
              className="text-muted-foreground hover:text-destructive transition-colors flex items-center gap-1 active:scale-95"
            >
              <Trash2 className="w-3.5 h-3.5" /> Reset
            </button>
          </div>
        </div>

        {/* Segmented Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
          {[
            { id: "all", label: "All Alerts", count: logs.length },
            { id: "order", label: "Orders", count: logs.filter((l) => l.type === "order").length },
            { id: "car_rental", label: "Car Rentals", count: logs.filter((l) => l.type === "car_rental").length },
            { id: "expiry", label: "Expiry / Compliance", count: logs.filter((l) => l.type === "expiry").length },
            { id: "unread", label: "Unread Only", count: logs.filter((l) => !l.read).length },
          ].map((tab) => {
            const isActive = activeFilter === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveFilter(tab.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap shrink-0 active:scale-95 ${
                  isActive
                    ? "bg-primary text-primary-foreground shadow-xs"
                    : "bg-muted/70 hover:bg-muted text-muted-foreground hover:text-foreground"
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`text-[10px] px-1.5 py-0.2 rounded-full font-extrabold ${
                    isActive
                      ? "bg-white/20 text-white"
                      : "bg-background text-foreground/70"
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 🚀 LIVE LOG ALERT STREAM INTERACTION CARDS */}
      {/* ========================================================================= */}
      <div className="space-y-2.5">
        <AnimatePresence mode="popLayout">
          {displayedLogs.map((log) => {
            const isOrder = log.type === "order" && log.bookingData;
            const isExpiry = log.type === "expiry";
            const hasRedirect = isOrder || isExpiry;
            return (
              <motion.div
                key={log.id}
                layout
                initial={{ opacity: 0, scale: 0.98, y: 10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, x: -30, transition: { duration: 0.2 } }}
                onClick={() => {
                  setLogs((prev) =>
                    prev.map((item) =>
                      item.id === log.id ? { ...item, read: true } : item
                    )
                  );
                  if (isOrder) {
                    const bookingId = log.bookingData._id || log.bookingData.payment_order_id || log.bookingData.booking_id;
                    if (bookingId) {
                      navigate(`/admin/panel/bookings?search=${encodeURIComponent(bookingId)}`);
                    }
                  } else if (isExpiry) {
                    const bikeSearchTerm = log.bikeNumberPlate || log.bikeId;
                    if (bikeSearchTerm) {
                      navigate(`/admin/panel/bikes?search=${encodeURIComponent(bikeSearchTerm)}`);
                    }
                  }
                }}
                className={cn(
                  "rounded-2xl border transition-all duration-200 overflow-hidden",
                  log.read
                    ? "bg-card/50 border-border/60 opacity-75 shadow-none"
                    : "bg-card border-l-4 border-l-blue-600 border-border shadow-sm ring-1 ring-blue-500/10",
                  hasRedirect && "cursor-pointer hover:bg-muted/40"
                )}
              >
                <div className="p-3 sm:p-4 flex flex-col sm:flex-row gap-2.5 sm:gap-3.5 sm:items-center justify-between">
                  <div className="flex gap-2.5 sm:gap-3 items-start min-w-0 flex-1">
                    <div
                      className={cn(
                        "p-2 rounded-xl shrink-0 mt-0.5",
                        log.type === "order"
                          ? "bg-blue-500/15 text-blue-600 animate-pulse"
                          : log.type === "car_rental"
                          ? "bg-emerald-500/15 text-emerald-600 animate-pulse"
                          : log.type === "expiry"
                          ? "bg-amber-500/15 text-amber-600"
                          : "bg-muted text-muted-foreground",
                      )}
                    >
                      {log.type === "order" ? (
                        <Volume2 className="w-4 h-4" />
                      ) : log.type === "car_rental" ? (
                        <Car className="w-4 h-4" />
                      ) : log.type === "expiry" ? (
                        <AlertTriangle className="w-4 h-4" />
                      ) : (
                        <Layers className="w-4 h-4" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-baseline gap-0.5 sm:gap-3">
                        <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                          <h4
                            className={cn(
                              "text-xs sm:text-sm font-bold tracking-tight truncate",
                              log.read ? "text-muted-foreground" : "text-foreground",
                            )}
                          >
                            {log.title}
                          </h4>
                          {log.areaName && (
                            <span className="text-[10px] font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 px-2 py-0.2 rounded-full border border-amber-500/20 shrink-0">
                              📍 {log.areaName}
                            </span>
                          )}
                        </div>
                        <span className="text-[10px] text-muted-foreground font-semibold uppercase shrink-0">
                          {log.time}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground mt-1 whitespace-pre-line leading-relaxed break-words">
                        {log.message}
                      </p>
                      {log.type === "car_rental" && log.data?.phone && (
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20 text-[10px] font-bold">
                            <Car className="w-3 h-3" />
                            <span className="capitalize">{log.data.preference}</span>
                            <span>• {log.data.withDriver ? "With Driver" : "Self-Drive"}</span>
                          </span>
                          <a
                            href={`tel:${log.data.phone}`}
                            onClick={(e) => e.stopPropagation()}
                            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-[10px] font-bold transition-colors"
                          >
                            <Phone className="w-3 h-3" />
                            <span>Call {log.data.phone}</span>
                          </a>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Individual actions */}
                  <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center border-t sm:border-t-0 pt-1.5 sm:pt-0">
                    {!log.read && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setLogs((prev) =>
                            prev.map((item) =>
                              item.id === log.id ? { ...item, read: true } : item
                            )
                          );
                        }}
                        className="p-1.5 rounded-lg bg-muted/60 hover:bg-emerald-500/15 text-muted-foreground hover:text-emerald-600 transition-colors"
                        title="Mark as read"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setLogs((prev) => prev.filter((item) => item.id !== log.id));
                        
                        if (
                          log.id.toString().startsWith("expiry-") ||
                          log.id.toString().startsWith("car-rental-")
                        ) {
                          try {
                            const saved = localStorage.getItem("pipip_dismissed_notifications");
                            const dismissed = saved ? JSON.parse(saved) : [];
                            if (!dismissed.includes(log.id)) {
                              dismissed.push(log.id);
                              localStorage.setItem("pipip_dismissed_notifications", JSON.stringify(dismissed));
                            }
                          } catch (err) {
                            console.error("Failed to dismiss alert", err);
                          }
                        }
                      }}
                      className="p-1.5 rounded-lg bg-muted/60 hover:bg-destructive/15 text-muted-foreground hover:text-destructive transition-colors"
                      title="Delete notification"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>

        {/* Load More Alerts Control */}
        {filteredLogs.length > visibleLimit && (
          <div className="pt-2 pb-1 text-center">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setVisibleLimit((prev) => prev + 30)}
              className="rounded-xl text-xs font-bold gap-1 cursor-pointer"
            >
              Load Older Alerts ({filteredLogs.length - visibleLimit} remaining)
            </Button>
          </div>
        )}

        {/* Stream Empty Placeholder State View */}
        {logs.length === 0 && (
          <div className="text-center py-16 border border-dashed border-border rounded-2xl bg-card/20">
            <Bell className="w-10 h-10 text-muted-foreground mx-auto mb-2 opacity-30" />
            <p className="text-muted-foreground text-xs sm:text-sm font-medium">
              The notification stream history log is completely empty.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
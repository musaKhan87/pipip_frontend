import { Link, useLocation, useNavigate } from "react-router-dom";
import { useEffect, useState, useMemo, useRef, lazy, Suspense } from "react";
import Header from "../components/Header";
import Hero from "../components/Hero";
import FeaturedBikes from "../components/FeaturedBIke";
import MobileBottomNav from "../components/MobileBottomNav";
import useSEO from "../hooks/useSEO";
import { useBikes } from "../hooks/useBikes";
import { faqSchema } from "../components/FAQ";
import { motion, useScroll, useSpring, useTransform, useMotionValueEvent } from "framer-motion";

// ⚡ Lazy-loaded below-the-fold components (deferred to protect LCP & initial TBT)
const CarRentalBanner = lazy(() => import("../components/CarRentalBanner"));
const CustomerReviews = lazy(() => import("../components/CustomerReviews"));
const CustomerStories = lazy(() => import("../components/CustomerStories"));
const FAQ = lazy(() => import("../components/FAQ"));
const Footer = lazy(() => import("../components/Footer"));
import {
  Sparkles,
  ChevronRight,
  CheckCircle2,
  ShieldCheck,
  Key,
  Zap,
  ArrowRight,
  Bike,
  Check,
  Star,
  Lock,
  Cpu,
  Flame,
  Radio,
  Fuel,
  CreditCard,
  XCircle,
} from "lucide-react";

const stepsData = [
  {
    id: 0,
    stepNum: "01",
    label: "Choose Vehicle",
    title: "Browse & Select Your Preferred Ride",
    desc: "Choose from our verified fleet of Honda Activa 6G, Suzuki Access 125, Burgman Street, or Royal Enfield with live hub availability.",
    icon: Bike,
    color: "from-blue-600 to-indigo-600",
    glowColor: "rgba(37, 99, 235, 0.3)",
    models: [
      { name: "Honda Activa 6G", cc: "110cc", rate: "₹600/day", tag: "Most Popular" },
      { name: "Suzuki Access 125", cc: "125cc", rate: "₹650/day", tag: "Top Comfort" },
      { name: "Burgman Street", cc: "125cc", rate: "₹700/day", tag: "Max Storage" },
      { name: "Royal Enfield 350", cc: "350cc", rate: "₹1,100/day", tag: "Cruiser" },
    ],
  },
  {
    id: 1,
    stepNum: "02",
    label: "Pay ₹200 Token",
    title: "Freeze Vehicle Online With Just ₹200",
    desc: "Why risk paying full advance? Secure your vehicle pool online for only ₹200 token. Pay the remaining rental tariff only when you pick up at our hub.",
    icon: Sparkles,
    color: "from-amber-500 to-orange-500",
    glowColor: "rgba(245, 158, 11, 0.3)",
    comparison: {
      traditional: "Pay full ₹2,500 – ₹5,000 upfront online with zero flexibility",
      pipip: "Pay just ₹200 token now. Inspect your ride first, pay remainder on pickup!",
    },
  },
  {
    id: 2,
    stepNum: "03",
    label: "Pick Up & Ride",
    title: "60-Second Handover & Hit The Road",
    desc: "Arrive at your selected hub, complete a lightning-fast digital KYC check, inspect your ride, and hit the road!",
    icon: Key,
    color: "from-emerald-500 to-teal-600",
    glowColor: "rgba(16, 185, 129, 0.3)",
    perks: [
      "Instant hub handover in under 60 seconds",
      "Zero paperwork — 100% digital KYC check-in",
      "Pay remaining rental balance only at hub during pickup",
      "Refundable security deposit returned on drop-off",
    ],
  },
];

const Index = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { data: bikes } = useBikes();
  const [activeStep, setActiveStep] = useState(0);
  const journeyRef = useRef(null);
  const activeStepRef = useRef(0);
  const touchStartXRef = useRef(null);
  const touchStartYRef = useRef(null);
  const lockUntilRef = useRef(0);
  const bypassLockRef = useRef(false);

  const updateStep = (nextStep) => {
    activeStepRef.current = nextStep;
    setActiveStep(nextStep);
  };

  // Continuous scroll progress across the sticky runway
  const { scrollYProgress } = useScroll({
    target: journeyRef,
    offset: ["start start", "end end"],
  });

  // Weighted spring smoothing for Squarespace-like fluid momentum
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 120,
    damping: 24,
    mass: 0.35,
  });

  // Non-overlapping GPU-composited transforms so only ONE card is ever visible at a time
  const card0Opacity = useTransform(smoothProgress, [0, 0.25, 0.32], [1, 1, 0]);
  const card0Y = useTransform(smoothProgress, [0, 0.25, 0.32], [0, 0, -20]);
  const card0Scale = useTransform(smoothProgress, [0, 0.25, 0.32], [1, 1, 0.97]);

  const card1Opacity = useTransform(smoothProgress, [0.32, 0.39, 0.61, 0.68], [0, 1, 1, 0]);
  const card1Y = useTransform(smoothProgress, [0.32, 0.39, 0.61, 0.68], [20, 0, 0, -20]);
  const card1Scale = useTransform(smoothProgress, [0.32, 0.39, 0.61, 0.68], [0.97, 1, 1, 0.97]);

  const card2Opacity = useTransform(smoothProgress, [0.68, 0.75, 1], [0, 1, 1]);
  const card2Y = useTransform(smoothProgress, [0.68, 0.75, 1], [20, 0, 0]);
  const card2Scale = useTransform(smoothProgress, [0.68, 0.75, 1], [0.97, 1, 1]);

  // Threshold segmentation only for station disc highlights & pointer-events
  useMotionValueEvent(scrollYProgress, "change", (latest) => {
    const next = latest < 0.33 ? 0 : latest < 0.67 ? 1 : 2;
    if (next !== activeStepRef.current) {
      updateStep(next);
    }
  });

  const handleStepClick = (index) => {
    const clamped = Math.max(0, Math.min(2, index));
    updateStep(clamped);
    const el = journeyRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const scrollTop = window.pageYOffset || document.documentElement.scrollTop;
    const scrollable = el.offsetHeight - window.innerHeight;
    const targets = [0.04, 0.5, 0.96];
    const targetY = scrollTop + rect.top + Math.max(0, scrollable * targets[clamped]);
    lockUntilRef.current = Date.now() + 620;
    window.scrollTo({ top: targetY, behavior: "smooth" });
  };

  const snapToStepInstant = (index) => {
    const clamped = Math.max(0, Math.min(2, index));
    updateStep(clamped);
    const el = journeyRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const scrollTop = window.pageYOffset || document.documentElement.scrollTop;
    const scrollable = el.offsetHeight - window.innerHeight;
    const targets = [0.04, 0.5, 0.96];
    const targetY = scrollTop + rect.top + Math.max(0, scrollable * targets[clamped]);
    lockUntilRef.current = Date.now() + 650;
    window.scrollTo({ top: targetY, behavior: "auto" });
  };

  // Cooldown-gated step controller: prevents fast trackpad/wheel/touch flicks from skipping steps
  useEffect(() => {
    let wasAbove = false;
    let wasBelow = false;

    const getBounds = () => {
      const el = journeyRef.current;
      if (!el) return null;
      const rect = el.getBoundingClientRect();
      const headerOffset = window.innerWidth >= 640 ? 80 : 56;
      const pinned = rect.top <= headerOffset + 24 && rect.bottom >= window.innerHeight - 24;
      return { rect, headerOffset, pinned };
    };

    // Catch fast mobile/trackpad flicks entering (or overshooting) the section from Hero or from below
    const onScroll = () => {
      const bounds = getBounds();
      if (!bounds) return;
      const { rect, headerOffset } = bounds;

      if (!bypassLockRef.current) {
        if (wasAbove && rect.top <= headerOffset + 24) {
          wasAbove = false;
          wasBelow = false;
          snapToStepInstant(0);
          return;
        }
        if (wasBelow && rect.bottom >= window.innerHeight - 24) {
          wasAbove = false;
          wasBelow = false;
          snapToStepInstant(2);
          return;
        }
      }

      wasAbove = rect.top > headerOffset + 24;
      wasBelow = rect.bottom < window.innerHeight - 24;
    };

    const onWheel = (e) => {
      const bounds = getBounds();
      if (bypassLockRef.current || !bounds?.pinned) return;
      const dy = e.deltaY;
      if (Math.abs(dy) < 6) return;

      const now = Date.now();
      const goingDown = dy > 0;
      const step = activeStepRef.current;

      // Release naturally when exiting top (step 0 up) or bottom (step 2 down)
      if ((goingDown && step >= 2) || (!goingDown && step <= 0)) {
        if (now < lockUntilRef.current) {
          e.preventDefault();
        }
        return;
      }

      e.preventDefault();
      if (now < lockUntilRef.current) return;

      handleStepClick(goingDown ? step + 1 : step - 1);
    };

    const onTouchStart = (e) => {
      touchStartYRef.current = e.touches?.[0]?.clientY ?? null;
    };

    const onTouchMove = (e) => {
      const bounds = getBounds();
      if (bypassLockRef.current || touchStartYRef.current === null || !bounds?.pinned) return;
      const currentY = e.touches?.[0]?.clientY;
      if (currentY === undefined) return;
      const dy = touchStartYRef.current - currentY; // > 0 means scrolling down
      const now = Date.now();
      const step = activeStepRef.current;
      const goingDown = dy > 0;

      if ((goingDown && step >= 2) || (!goingDown && step <= 0)) {
        if (now < lockUntilRef.current) {
          e.preventDefault();
        }
        return;
      }

      if (Math.abs(dy) > 12) {
        e.preventDefault();
        if (now < lockUntilRef.current) return;
        touchStartYRef.current = currentY;
        handleStepClick(goingDown ? step + 1 : step - 1);
      }
    };

    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: false });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
    };
  }, []);

  const handleTouchStart = (e) => {
    touchStartXRef.current = e.touches?.[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e) => {
    if (touchStartXRef.current === null) return;
    const endX = e.changedTouches?.[0]?.clientX ?? touchStartXRef.current;
    const deltaX = endX - touchStartXRef.current;
    touchStartXRef.current = null;
    if (Math.abs(deltaX) < 45) return;
    if (deltaX < 0 && activeStepRef.current < 2) {
      handleStepClick(activeStepRef.current + 1);
    } else if (deltaX > 0 && activeStepRef.current > 0) {
      handleStepClick(activeStepRef.current - 1);
    }
  };

  // Dynamic live bike cards with actual rates from catalog & direct booking navigation
  const fleetModels = useMemo(() => {
    const defaultList = [
      { key: "activa", name: "Honda Activa 6G", cc: "110cc", defaultRate: 600, tag: "Most Popular", fallbackCc: "under125" },
      { key: "access", name: "Suzuki Access 125", cc: "125cc", defaultRate: 650, tag: "Top Comfort", fallbackCc: "under125" },
      { key: "burgman", name: "Burgman Street", cc: "125cc", defaultRate: 700, tag: "Max Storage", fallbackCc: "under125" },
      { key: "enfield", name: "Royal Enfield 350", cc: "350cc", defaultRate: 1100, tag: "Cruiser", fallbackCc: "above150" },
    ];

    return defaultList.map((item) => {
      const match = (bikes || []).find((b) => {
        const m = `${b.bike_name || ""} ${b.model || ""}`.toLowerCase();
        return m.includes(item.key);
      });

      return {
        ...item,
        bikeId: match?._id,
        name: match?.bike_name || match?.model || item.name,
        cc: match?.cc ? `${match.cc}cc` : item.cc,
        rate: `₹${match?.price_per_day || item.defaultRate}/day`,
      };
    });
  }, [bikes]);

  const homeSchema = useMemo(
    () => ({
      ...faqSchema,
      speakable: {
        "@type": "SpeakableSpecification",
        cssSelector: [".faq-answer"],
      },
    }),
    []
  );

  useSEO({
    title: "Pipip Services | Self-Drive Bike & Scooty Rental in Mumbai, Thane & Surat",
    description:
      "Rent self-drive Activa 6G, Access 125, Burgman & Royal Enfield in Mumbai, Thane & Surat from ₹600/day. Lock your ride online with ₹200 token, free ISI helmet & instant UPI deposit refund.",
    canonicalPath: "/",
    schema: homeSchema,
  });

  useEffect(() => {
    if (location.state?.scrollTo) {
      const id = location.state.scrollTo;
      setTimeout(() => {
        const el = document.getElementById(id);
        if (el) {
          const y = el.getBoundingClientRect().top + window.pageYOffset - 80;
          window.scrollTo({ top: y, behavior: "smooth" });
        }
      }, 100);
      window.history.replaceState({}, document.title);
    }
  }, [location]);

  const scrollToFeatured = () => {
    bypassLockRef.current = true;
    setTimeout(() => {
      bypassLockRef.current = false;
    }, 900);
    const el = document.getElementById("featured-rides");
    if (el) {
      el.scrollIntoView({ behavior: "smooth" });
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] pb-24 md:pb-0">
      <Header />

      <main>
        <Hero />

        {/* ======================================================== */}
        {/* 🛣️ INTERACTIVE CONNECTED HIGHWAY: 3-STEP JOURNEY        */}
        {/* ======================================================== */}
        <section
          ref={journeyRef}
          id="effortless-journey"
          className="relative h-[280vh] sm:h-[300vh] bg-gradient-to-b from-[#F1F5F9]/90 via-white to-[#F8FAFC] border-y border-slate-200/80"
        >
          <div className="sticky top-14 sm:top-20 h-[calc(100vh-3.5rem)] sm:h-[calc(100vh-5rem)] flex flex-col justify-center py-2 sm:py-3 overflow-x-clip">
            {/* Subtle Ambient Radial Lighting */}
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[750px] h-[380px] bg-blue-500/5 rounded-full blur-3xl transform-gpu pointer-events-none" />

            <div className="container mx-auto px-4 lg:px-8 relative z-10">
              {/* Section Header */}
              <div className="text-center max-w-2xl mx-auto mb-3 sm:mb-5">
                <div className="flex items-center justify-center gap-2 mb-2">
                  <motion.div
                    initial={{ opacity: 0, y: -10 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/10 text-blue-800 border border-blue-300/40 text-[11px] font-black shadow-2xs"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                    <span>EFFORTLESS 3-STEP JOURNEY</span>
                  </motion.div>
                  <button
                    type="button"
                    onClick={scrollToFeatured}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 hover:text-slate-900 text-[11px] font-bold transition-colors cursor-pointer"
                  >
                    <span>Skip to Bikes</span>
                    <ArrowRight className="w-3 h-3 rotate-90" />
                  </button>
                </div>

                <motion.h2
                  initial={{ opacity: 0, y: 15 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.4 }}
                  className="text-2xl sm:text-3xl lg:text-4xl font-display font-black text-slate-900 tracking-tight leading-[1.15]"
                >
                  Rent in Minutes,{" "}
                  <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-500">
                    Ride for Hours.
                  </span>
                </motion.h2>

                <motion.p
                  initial={{ opacity: 0, y: 10 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.4, delay: 0.1 }}
                  className="text-xs sm:text-sm text-slate-600 mt-1.5 max-w-xl mx-auto leading-relaxed"
                >
                  Choose your ride, reserve with a{" "}
                  <span className="font-bold text-slate-900 underline decoration-amber-400 decoration-2 underline-offset-2">
                    ₹200 token
                  </span>
                  , and pick up from any hub in under 60 seconds.
                </motion.p>
              </div>

              {/* Highway Connected Station Rail (No Plain Cards!) */}
              <div className="max-w-4xl mx-auto mb-3 sm:mb-5">
                <div className="relative flex items-start justify-between">
                  {/* Connecting Neon Track Line - smoothly scrubbed by scrollYProgress */}
                  <div className="absolute left-6 sm:left-7 right-6 sm:right-7 top-5 sm:top-6 -translate-y-1/2 h-1.5 bg-slate-200 rounded-full z-0 overflow-hidden">
                    <motion.div
                      className="h-full w-full bg-gradient-to-r from-blue-600 via-amber-500 to-emerald-500 origin-left transform-gpu"
                      style={{ scaleX: smoothProgress }}
                    />
                  </div>

                  {/* 3 Interactive Station Stops */}
                  {stepsData.map((step) => {
                    const isActive = activeStep === step.id;
                    const isDone = activeStep > step.id;

                    return (
                      <button
                        key={step.id}
                        type="button"
                        onClick={() => handleStepClick(step.id)}
                        className="relative z-10 flex flex-col items-center group cursor-pointer active:scale-95 transition-transform"
                      >
                        {/* Station Disc */}
                        <div
                          className={`w-10 sm:w-12 h-10 sm:h-12 rounded-2xl flex items-center justify-center transition-all duration-300 shadow-md ${isActive
                            ? `bg-gradient-to-br ${step.color} text-white ring-4 ring-blue-500/20 scale-110 shadow-lg`
                            : isDone
                              ? "bg-slate-900 text-emerald-400"
                              : "bg-white text-slate-400 border-2 border-slate-200 hover:border-slate-300"
                            }`}
                        >
                          {isDone ? (
                            <Check className="w-4 h-4 sm:w-5 sm:h-5 stroke-[3]" />
                          ) : (
                            <step.icon className="w-4 sm:w-5 h-4 sm:h-5" />
                          )}
                        </div>

                        {/* Station Label */}
                        <div className="mt-1.5 text-center">
                          <span
                            className={`text-[11px] sm:text-xs font-black tracking-tight block ${isActive
                              ? "text-blue-700 font-extrabold"
                              : "text-slate-600 group-hover:text-slate-900"
                              }`}
                          >
                            {step.label}
                          </span>
                          <span className="text-[9px] sm:text-[10px] text-slate-400 font-semibold uppercase">
                            Step {step.stepNum}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Interactive Live Stage Display (Continuous Scroll-Linked Cross-Dissolve Deck) */}
              <div
                className="max-w-4xl mx-auto relative min-h-[300px] sm:min-h-[280px]"
                onTouchStart={handleTouchStart}
                onTouchEnd={handleTouchEnd}
              >
                {/* STEP 1 CARD */}
                <motion.div
                  style={{ opacity: card0Opacity, y: card0Y, scale: card0Scale }}
                  className={`bg-white border border-slate-200/90 rounded-2xl sm:rounded-3xl p-4 sm:p-5 shadow-xl shadow-slate-900/5 relative overflow-hidden transform-gpu ${
                    activeStep === 0 ? "pointer-events-auto z-20" : "pointer-events-none z-10"
                  }`}
                >
                  <div
                    className="absolute -top-20 -right-20 w-60 h-60 rounded-full blur-2xl transform-gpu pointer-events-none opacity-50"
                    style={{ background: stepsData[0].glowColor }}
                  />
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-2 pb-3 sm:pb-3.5 border-b border-slate-100">
                    <div>
                      <span className="text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600">
                        PHASE 01 OF 03
                      </span>
                      <h3 className="text-base sm:text-xl font-display font-black text-slate-900 mt-1">
                        {stepsData[0].title}
                      </h3>
                    </div>
                    <p className="text-xs text-slate-500 max-w-md sm:text-right">
                      {stepsData[0].desc}
                    </p>
                  </div>
                  <div className="pt-3 sm:pt-4 space-y-4">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
                      {fleetModels.map((model, i) => (
                        <div
                          key={i}
                          className="p-3 sm:p-3.5 rounded-2xl bg-slate-50/80 hover:bg-blue-50/60 border border-slate-200/80 hover:border-blue-300 transition-colors text-center group cursor-pointer"
                          onClick={() => {
                            if (model.bikeId) {
                              navigate(`/book/${model.bikeId}`);
                            } else {
                              navigate(`/catalog?cc=${model.fallbackCc}`);
                            }
                          }}
                        >
                          <span className="text-[9px] font-bold text-blue-700 bg-blue-100/70 px-2 py-0.5 rounded-full inline-block mb-1">
                            {model.tag}
                          </span>
                          <p className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                            {model.name}
                          </p>
                          <p className="text-[11px] text-slate-500">{model.cc}</p>
                          <p className="text-xs font-black text-blue-600 mt-1">
                            {model.rate}
                          </p>
                        </div>
                      ))}
                    </div>
                    <div className="flex items-center justify-between pt-2">
                      <span className="text-xs font-bold text-slate-500 flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                        Live Hub Availability • Sanity Inspected
                      </span>
                      <button
                        type="button"
                        onClick={() => handleStepClick(1)}
                        className="text-xs font-extrabold text-blue-700 hover:text-blue-800 flex items-center gap-1 cursor-pointer"
                      >
                        <span>Next: See How ₹200 Token Works</span>
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </motion.div>

                {/* STEP 2 CARD */}
                <motion.div
                  style={{ opacity: card1Opacity, y: card1Y, scale: card1Scale }}
                  className={`bg-white border border-slate-200/90 rounded-2xl sm:rounded-3xl p-4 sm:p-5 shadow-xl shadow-slate-900/5 absolute inset-0 overflow-hidden transform-gpu flex flex-col justify-between ${
                    activeStep === 1 ? "pointer-events-auto z-20" : "pointer-events-none z-10"
                  }`}
                >
                  <div
                    className="absolute -top-20 -right-20 w-60 h-60 rounded-full blur-2xl transform-gpu pointer-events-none opacity-50"
                    style={{ background: stepsData[1].glowColor }}
                  />
                  <div>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-2 pb-3 sm:pb-3.5 border-b border-slate-100">
                      <div>
                        <span className="text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600">
                          PHASE 02 OF 03
                        </span>
                        <h3 className="text-base sm:text-xl font-display font-black text-slate-900 mt-1">
                          {stepsData[1].title}
                        </h3>
                      </div>
                      <p className="text-xs text-slate-500 max-w-md sm:text-right">
                        {stepsData[1].desc}
                      </p>
                    </div>
                    <div className="pt-3 sm:pt-4 grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                      <div className="p-3.5 sm:p-4 rounded-2xl bg-rose-50/60 border border-rose-200/80 space-y-2">
                        <div className="flex items-center gap-2 text-rose-700 font-bold text-xs uppercase tracking-wider">
                          <XCircle className="w-4 h-4 text-rose-500" />
                          <span>Traditional Rentals</span>
                        </div>
                        <p className="text-xs text-rose-900/80 leading-relaxed">
                          {stepsData[1].comparison.traditional}
                        </p>
                        <span className="inline-block text-[10px] font-extrabold text-rose-700 bg-rose-100/80 px-2 py-0.5 rounded-md">
                          Heavy Cash Locked Upfront ❌
                        </span>
                      </div>

                      <div className="p-3.5 sm:p-4 rounded-2xl bg-emerald-50/80 border border-emerald-300 space-y-2 shadow-xs">
                        <div className="flex items-center gap-2 text-emerald-800 font-extrabold text-xs uppercase tracking-wider">
                          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                          <span>Pipip Flexi-Reserve</span>
                        </div>
                        <p className="text-xs text-emerald-950 leading-relaxed font-medium">
                          {stepsData[1].comparison.pipip}
                        </p>
                        <span className="inline-block text-[10px] font-black text-emerald-800 bg-emerald-200/70 px-2.5 py-0.5 rounded-md">
                          Just ₹200 to Lock • 100% Peace of Mind ✅
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-3">
                    <button
                      type="button"
                      onClick={() => handleStepClick(0)}
                      className="text-xs font-bold text-slate-500 hover:text-slate-800 cursor-pointer"
                    >
                      ← Back to Fleet
                    </button>
                    <button
                      type="button"
                      onClick={() => handleStepClick(2)}
                      className="text-xs font-extrabold text-amber-700 hover:text-amber-800 flex items-center gap-1 cursor-pointer"
                    >
                      <span>Next: See 60-Second Pickup &amp; Perks</span>
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </motion.div>

                {/* STEP 3 CARD */}
                <motion.div
                  style={{ opacity: card2Opacity, y: card2Y, scale: card2Scale }}
                  className={`bg-white border border-slate-200/90 rounded-2xl sm:rounded-3xl p-4 sm:p-5 shadow-xl shadow-slate-900/5 absolute inset-0 overflow-hidden transform-gpu flex flex-col justify-between ${
                    activeStep === 2 ? "pointer-events-auto z-20" : "pointer-events-none z-10"
                  }`}
                >
                  <div
                    className="absolute -top-20 -right-20 w-60 h-60 rounded-full blur-2xl transform-gpu pointer-events-none opacity-50"
                    style={{ background: stepsData[2].glowColor }}
                  />
                  <div>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-2 pb-3 sm:pb-3.5 border-b border-slate-100">
                      <div>
                        <span className="text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600">
                          PHASE 03 OF 03
                        </span>
                        <h3 className="text-base sm:text-xl font-display font-black text-slate-900 mt-1">
                          {stepsData[2].title}
                        </h3>
                      </div>
                      <p className="text-xs text-slate-500 max-w-md sm:text-right">
                        {stepsData[2].desc}
                      </p>
                    </div>
                    <div className="pt-3 sm:pt-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
                      {stepsData[2].perks.map((perk, i) => (
                        <div
                          key={i}
                          className="p-2.5 sm:p-3 rounded-xl bg-slate-50/80 border border-slate-200/80 flex items-center gap-2.5"
                        >
                          <div className="w-6 h-6 rounded-lg bg-emerald-500/15 text-emerald-600 flex items-center justify-center shrink-0">
                            <Check className="w-3.5 h-3.5 stroke-[3]" />
                          </div>
                          <span className="text-xs font-semibold text-slate-800">
                            {perk}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-3">
                    <button
                      type="button"
                      onClick={() => handleStepClick(1)}
                      className="text-xs font-bold text-slate-500 hover:text-slate-800 cursor-pointer"
                    >
                      ← Back to ₹200 Token
                    </button>
                    <button
                      type="button"
                      onClick={scrollToFeatured}
                      className="text-xs font-black text-emerald-700 hover:text-emerald-800 flex items-center gap-1 cursor-pointer"
                    >
                      <span>Ready to Ride? Browse Available Vehicles</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </motion.div>
              </div>
            </div>
          </div>
        </section>

        {/* ======================================================== */}
        {/* 💳 MINIMAL & ANIMATED VIP ₹200 TOKEN CAPSULE             */}
        {/* ======================================================== */}
        <section className="container mx-auto px-4 lg:px-8 py-4 sm:py-6">
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5, ease: "easeOut" }}
            className="relative rounded-2xl sm:rounded-3xl p-[1.5px] overflow-hidden group shadow-[0_12px_40px_-10px_rgba(245,158,11,0.22)]"
          >
            {/* Animated Rotating Conic Gradient Border (GPU Compositor Layer) */}
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ duration: 12, repeat: Infinity, ease: "linear" }}
              className="absolute -inset-[150%] bg-[conic-gradient(from_0deg,#f59e0b,#fbbf24,#3b82f6,#10b981,#f59e0b)] opacity-70 group-hover:opacity-100 transition-opacity transform-gpu will-change-transform"
            />

            {/* Inner Glassmorphic Luxury Body */}
            <div className="relative bg-gradient-to-r from-slate-950 via-[#0A1020] to-slate-950 rounded-2xl sm:rounded-3xl px-4 py-4 sm:px-7 sm:py-5 backdrop-blur-xl">
              {/* Ambient Glowing Halo (GPU Layer) */}
              <div className="absolute -top-12 -right-12 w-48 h-48 bg-amber-500/15 rounded-full blur-2xl transform-gpu pointer-events-none" />
              <div className="absolute -bottom-12 -left-12 w-48 h-48 bg-blue-500/15 rounded-full blur-2xl transform-gpu pointer-events-none" />

              <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-4">
                {/* Left: Animated 3D Floating Token & Headline */}
                <div className="flex items-center gap-3.5 sm:gap-5 w-full md:w-auto">
                  {/* Floating Golden Coin */}
                  <div className="relative shrink-0">
                    <motion.div
                      animate={{
                        scale: [1, 1.25, 1],
                        opacity: [0.4, 0.8, 0.4],
                      }}
                      transition={{
                        duration: 2.8,
                        repeat: Infinity,
                        ease: "easeInOut",
                      }}
                      className="absolute inset-0 bg-amber-400 rounded-full blur-md"
                    />
                    <motion.div
                      animate={{
                        y: [-2, 3, -2],
                        rotate: [-3, 3, -3],
                      }}
                      transition={{
                        duration: 3.5,
                        repeat: Infinity,
                        ease: "easeInOut",
                      }}
                      className="relative w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-gradient-to-tr from-amber-500 via-yellow-300 to-amber-200 p-[1.5px] shadow-lg shadow-amber-500/30 flex items-center justify-center"
                    >
                      <div className="w-full h-full bg-slate-950 rounded-[14px] flex flex-col items-center justify-center text-center">
                        <span className="text-[10px] font-black text-amber-400/90 leading-none">PIPIP</span>
                        <span className="text-base sm:text-lg font-black text-transparent bg-clip-text bg-gradient-to-r from-amber-300 to-yellow-200 leading-tight">
                          ₹200
                        </span>
                      </div>
                    </motion.div>
                  </div>

                  {/* Text details */}
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-400/10 border border-amber-400/30 text-[10px] sm:text-xs font-black text-amber-300 uppercase tracking-wider">
                        <Sparkles className="w-3 h-3 text-amber-300 animate-spin" style={{ animationDuration: "6s" }} />
                        Smart Token Lock
                      </span>
                      <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-400">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                        Live Hub Guarantee
                      </span>
                    </div>

                    <h3 className="text-sm sm:text-base lg:text-lg font-display font-extrabold text-white tracking-tight flex flex-wrap items-center gap-1.5">
                      <span>Reserve any scooter or bike for just</span>
                      <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-300 via-yellow-200 to-amber-400 font-black">
                        ₹200 Token
                      </span>
                    </h3>

                    <p className="text-[11px] sm:text-xs text-slate-300/80 flex flex-wrap items-center gap-x-2.5 gap-y-1">
                      <span className="inline-flex items-center gap-1">
                        <Check className="w-3 h-3 text-emerald-400 stroke-[3]" />
                        Pay rest at pickup
                      </span>
                      <span className="text-slate-600 hidden sm:inline">•</span>
                      <span className="inline-flex items-center gap-1">
                        <ShieldCheck className="w-3 h-3 text-blue-400" />
                        100% Refundable deposit
                      </span>
                    </p>
                  </div>
                </div>

                {/* Right: Animated Magnetic CTA */}
                <div className="w-full md:w-auto shrink-0 flex items-center justify-end">
                  <Link
                    to="/catalog"
                    className="relative w-full md:w-auto overflow-hidden bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-400 text-slate-950 font-black text-xs sm:text-sm py-2.5 sm:py-3 px-5 sm:px-6 rounded-xl sm:rounded-2xl shadow-md shadow-amber-500/25 flex items-center justify-center gap-2 cursor-pointer group hover:scale-[1.03] active:scale-[0.97] transition-transform"
                  >
                    {/* Light Sweep Reflection Animation */}
                    <motion.div
                      animate={{
                        x: ["-100%", "200%"],
                      }}
                      transition={{
                        duration: 2.5,
                        repeat: Infinity,
                        repeatDelay: 1.5,
                        ease: "easeInOut",
                      }}
                      className="absolute inset-0 w-1/2 bg-gradient-to-r from-transparent via-white/50 to-transparent skew-x-12 pointer-events-none"
                    />
                    <span className="relative z-10 font-black">Lock with ₹200 Now</span>
                    <ArrowRight className="relative z-10 w-4 h-4 stroke-[2.5] group-hover:translate-x-1 transition-transform" />
                  </Link>
                </div>
              </div>
            </div>
          </motion.div>
        </section>

        {/* Featured Rides Section */}
        <div className="content-auto">
          <FeaturedBikes />
        </div>

        {/* Car Rental Promotional Banner */}
        <div className="content-auto">
          <Suspense fallback={<div className="min-h-[160px]" />}>
            <CarRentalBanner />
          </Suspense>
        </div>

        {/* Customer Google Reviews (Video Reviews & Customer Stories remain commented out) */}
        <div className="content-auto">
          <Suspense fallback={<div className="min-h-[160px]" />}>
            <CustomerReviews />
          </Suspense>
        </div>

        {/* Bottom-of-funnel AEO FAQs on Homepage */}
        <div className="content-auto">
          <Suspense fallback={<div className="min-h-[200px]" />}>
            <FAQ limit={6} />
          </Suspense>
        </div>

        {/* What Our Users Have to Say — Interactive Story Carousel (Customer Stories) - Temporarily commented out */}
        {/* <div className="content-auto">
          <Suspense fallback={<div className="min-h-[160px]" />}>
            <CustomerStories />
          </Suspense>
        </div> */}
      </main>

      <div className="content-auto">
        <Suspense fallback={<div className="min-h-[120px]" />}>
          <Footer />
        </Suspense>
      </div>

      {/* Mobile App Bottom Floating Navigation Bar */}
      <MobileBottomNav />
    </div>
  );
};

export default Index;

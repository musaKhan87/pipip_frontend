import { motion } from "framer-motion";
import { useState } from "react";
import {
  HelpCircle,
  MessageCircle,
  Phone,
  CheckCircle2,
  ChevronDown,
} from "lucide-react";
import { Button } from "./ui/button";

const categories = [
  { id: "all", label: "All Questions" },
  { id: "booking", label: "₹200 Token & Booking" },
  { id: "deposit", label: "Deposit & Pricing" },
  { id: "documents", label: "Documents & Rules" },
  { id: "support", label: "Support & Safety" },
];

export const faqs = [
  {
    category: "documents",
    question: "What documents are required to rent a bike or scooty from Pipip?",
    answer:
      "To book a self-drive bike or scooty rental in Mumbai, Thane, or Surat with Pipip Services, you must carry two original physical documents: a valid permanent Driving License (18+ years; Learner's Licenses are not accepted) and an original Aadhaar Card, plus the refundable security deposit paid at pickup alongside your ₹200 online token.",
  },
  {
    category: "booking",
    question: "How does the ₹200 online token booking work?",
    answer:
      "When you choose a bike or category pool on pipip.in, you pay only a ₹200 commitment token online to lock that vehicle exclusively for your pickup slot. The remaining rental tariff and refundable security deposit are paid directly at the hub during physical handover.",
  },
  {
    category: "deposit",
    question: "How does the refundable security deposit work, and when is it refunded?",
    answer:
      "A refundable security deposit (varying by vehicle model) is collected during hub handover. When you return the vehicle at drop-off, our hub manager inspects it and initiates a 100% deposit refund directly to your UPI ID or bank account within 5 to 10 minutes.",
  },
  {
    category: "documents",
    question: "What is the minimum age requirement to rent a two-wheeler?",
    answer:
      "Riders must be at least 18 years old and hold a valid permanent Driving License for gearless scooters or geared motorcycles. Learner's Licenses (LL), photocopies, and unverified digital screenshots are not accepted per commercial RTO regulations in Maharashtra and Gujarat.",
  },
  {
    category: "deposit",
    question: "What are Pipip rental tariffs and are there any hidden charges?",
    answer:
      "Daily self-drive rentals start at ₹600/day for Honda Activa 6G and Suzuki Access 125, ₹3,000/week, and ₹9,000/month, scaling up for cruisers like Royal Enfield 350. Every booking includes a complimentary sanitized ISI helmet, valid insurance, active PUC, and zero hidden fees.",
  },
  {
    category: "support",
    question: "Is fuel included with the rental vehicle?",
    answer:
      "Fuel is not included in the standard rental tariff. Every two-wheeler is handed over with enough fuel to reach the nearest petrol station. You simply return the vehicle with approximately the same fuel level recorded during the initial physical handover inspection.",
  },
  {
    category: "booking",
    question: "Can I extend my rental duration after picking up the vehicle?",
    answer:
      "No, rental extensions are not provided once a trip has started. Riders must return the two-wheeler at the scheduled drop-off time. If you wish to continue riding, please place a new booking online on pipip.in subject to fleet availability.",
  },
  {
    category: "documents",
    question: "Are helmets provided with the rental?",
    answer:
      "Yes, one complimentary sanitized ISI-certified helmet is provided free with every two-wheeler rental at all Pipip hubs across Mumbai, Thane, and Surat. Additional helmets can be requested at the pickup desk subject to hub stock availability.",
  },
];

export const faqSchema = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: faqs.map((faq) => ({
    "@type": "Question",
    name: faq.question,
    acceptedAnswer: {
      "@type": "Answer",
      text: faq.answer,
    },
  })),
};

const FAQ = ({ asPage = false, limit = null }) => {
  const [openIndex, setOpenIndex] = useState(0);
  const [activeCategory, setActiveCategory] = useState("all");
  const HeadingTag = asPage ? "h1" : "h2";

  const baseFaqs = limit ? faqs.slice(0, limit) : faqs;
  const filteredFaqs =
    activeCategory === "all"
      ? baseFaqs
      : baseFaqs.filter((faq) => faq.category === activeCategory);

  const toggleFAQ = (index) => {
    setOpenIndex(openIndex === index ? null : index);
  };

  return (
    <section
      id="faq"
      className="py-16 sm:py-24 relative bg-gradient-to-b from-white via-[#F8FAFC] to-white border-t border-slate-200/80 overflow-hidden"
    >
      {/* Ambient Glows */}
      <div className="absolute top-1/3 -right-32 w-80 h-80 bg-blue-500/10 rounded-full blur-[130px] pointer-events-none" />
      <div className="absolute bottom-10 -left-32 w-80 h-80 bg-amber-500/10 rounded-full blur-[130px] pointer-events-none" />

      <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <div className="max-w-4xl mx-auto">
          {/* Section Header */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.4 }}
            className="text-center mb-10 sm:mb-12"
          >
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-500/10 text-blue-900 border border-blue-300/40 text-xs font-black shadow-2xs mb-3">
              <HelpCircle className="w-3.5 h-3.5 text-blue-600" />
              <span>FREQUENTLY ASKED QUESTIONS</span>
            </div>
            <HeadingTag className="font-display text-3xl sm:text-4xl lg:text-[42px] font-black tracking-tight text-slate-900 mb-3 leading-tight">
              Everything You Need to{" "}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-500">
                Know
              </span>
            </HeadingTag>
            <p className="text-xs sm:text-sm md:text-base text-slate-600 max-w-xl mx-auto font-normal leading-relaxed">
              Transparent answers for self-drive bike and scooty rentals in Mumbai, Thane &amp; Surat: ₹200 token lock, original documents, refundable security deposit, and fleet support.
            </p>
          </motion.div>

          {/* Interactive Category Filter Pills */}
          {!limit && (
            <div className="flex items-center justify-start sm:justify-center gap-2 overflow-x-auto pb-3 mb-8 scrollbar-none">
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => {
                    setActiveCategory(cat.id);
                    setOpenIndex(0);
                  }}
                  className={`px-4 py-2 rounded-2xl text-xs font-black transition-all duration-200 shrink-0 cursor-pointer ${
                    activeCategory === cat.id
                      ? "bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-md shadow-blue-500/25"
                      : "bg-white text-slate-700 border border-slate-200/90 hover:border-slate-300 hover:bg-slate-50 shadow-2xs"
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          )}

          {/* FAQ Accordion List — all answers kept in DOM for crawlability & AEO */}
          <div className="space-y-3.5">
            {filteredFaqs.map((faq, index) => {
              const isOpen = openIndex === index;
              return (
                <div
                  key={`${activeCategory}-${index}`}
                  className={`rounded-2xl sm:rounded-3xl border transition-all duration-300 overflow-hidden ${
                    isOpen
                      ? "bg-white border-blue-500 shadow-md shadow-blue-500/10 ring-1 ring-blue-500/20"
                      : "bg-white/90 border-slate-200/90 hover:border-slate-300 hover:bg-white shadow-2xs"
                  }`}
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => toggleFAQ(index)}
                    className="w-full flex items-center justify-between p-5 sm:p-6 text-left cursor-pointer group"
                  >
                    <h3
                      className={`text-sm sm:text-base font-black font-display transition-colors duration-200 pr-6 ${
                        isOpen ? "text-blue-600" : "text-slate-900 group-hover:text-blue-600"
                      }`}
                    >
                      {faq.question}
                    </h3>
                    <span
                      className={`shrink-0 w-8 h-8 rounded-xl flex items-center justify-center transition-all duration-300 ${
                        isOpen
                          ? "bg-blue-600 text-white rotate-180 shadow-xs"
                          : "bg-slate-100 text-slate-600 group-hover:bg-blue-50 group-hover:text-blue-600"
                      }`}
                    >
                      <ChevronDown className="w-4 h-4 stroke-[2.5]" />
                    </span>
                  </button>

                  <div
                    className={`grid transition-all duration-300 ease-in-out ${
                      isOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
                    }`}
                  >
                    <div className="overflow-hidden">
                      <div className="px-5 sm:px-6 pb-6 pt-1 border-t border-slate-100/90">
                        <p className="faq-answer text-xs sm:text-sm text-slate-600 leading-relaxed font-normal">
                          {faq.answer}
                        </p>
                        <div className="mt-3 flex items-center gap-2 text-[11px] font-bold text-emerald-700">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          <span>Verified Pipip Policy • Zero Ambiguity</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Bottom Live Support Callout */}
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.4 }}
            className="mt-12 p-6 sm:p-8 rounded-3xl bg-slate-900 text-white shadow-xl flex flex-col sm:flex-row items-center justify-between gap-5 text-center sm:text-left"
          >
            <div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 text-[10px] font-black border border-emerald-500/30 mb-2">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                <span>HUB DESK ONLINE NOW</span>
              </div>
              <h3 className="text-base sm:text-lg font-black font-display text-white">
                Still have a specific question about your trip?
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                Chat directly with our Mumbai hub manager for immediate answers and custom plans.
              </p>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <a
                href="https://wa.me/919137858573?text=Hi%20Pipip%20Rentals%2C%20I%20have%20a%20question%20about%20renting%20a%20scooter"
                target="_blank"
                rel="noopener noreferrer"
              >
                <Button className="h-11 px-5 rounded-xl font-black text-xs bg-emerald-600 hover:bg-emerald-500 text-white shadow-md shadow-emerald-600/30 flex items-center gap-2 active:scale-95 transition-all">
                  <MessageCircle className="w-4 h-4" />
                  <span>WhatsApp Desk</span>
                </Button>
              </a>
              <a href="tel:9967406205">
                <button
                  type="button"
                  className="h-11 px-5 rounded-xl font-black text-xs bg-white hover:bg-slate-100 text-slate-900 border border-slate-200 flex items-center gap-2 active:scale-95 transition-all shadow-md cursor-pointer"
                >
                  <Phone className="w-4 h-4 text-blue-600 shrink-0" />
                  <span className="text-slate-900 font-black">Call Hub</span>
                </button>
              </a>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
};

export default FAQ;

import Header from "../components/Header";
import Footer from "../components/Footer";
import FAQ, { faqSchema } from "../components/FAQ";
import ScrollToTop from "../components/ScrollToTop";
import MobileBottomNav from "../components/MobileBottomNav";
import useSEO from "../hooks/useSEO";

const faqPageSchema = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: "https://pipip.in/" },
        { "@type": "ListItem", position: 2, name: "FAQs", item: "https://pipip.in/faqs" },
      ],
    },
    {
      ...faqSchema,
      speakable: {
        "@type": "SpeakableSpecification",
        cssSelector: [".faq-answer"],
      },
    },
  ],
};

const FAQPage = () => {
  useSEO({
    title: "FAQs | Pipip Services - Self-Drive Bike & Scooty Rental",
    description:
      "Answers to common questions about Pipip Services two-wheeler rentals in Mumbai, Thane & Surat: ₹200 token booking, original DL & Aadhaar rules, refundable security deposit, and fuel policy.",
    canonicalPath: "/faqs",
    schema: faqPageSchema,
  });

  return (
    <div className="min-h-screen bg-[#F8FAFC] pb-24 md:pb-0">
      <ScrollToTop />
      <Header />
      <main className="pt-20 md:pt-24">
        <FAQ asPage />
      </main>
      <Footer />
      <MobileBottomNav />
    </div>
  );
};

export default FAQPage;

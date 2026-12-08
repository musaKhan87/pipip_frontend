import Header from "../components/Header";
import Footer from "../components/Footer";
import Pricing from "../components/Pricing";
import ScrollToTop from "../components/ScrollToTop";
import MobileBottomNav from "../components/MobileBottomNav";
import useSEO from "../hooks/useSEO";

const pricingSchema = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "BreadcrumbList",
      "itemListElement": [
        { "@type": "ListItem", "position": 1, "name": "Home", "item": "https://pipip.in/" },
        { "@type": "ListItem", "position": 2, "name": "Pricing", "item": "https://pipip.in/pricing" }
      ]
    },
    {
      "@type": "OfferCatalog",
      "name": "Pipip Services Self-Drive Two-Wheeler Rental Plans",
      "url": "https://pipip.in/pricing",
      "itemListElement": [
        {
          "@type": "Offer",
          "name": "Daily Explorer Plan (24 Hours)",
          "price": "600",
          "priceCurrency": "INR",
          "description": "24 hours continuous rental with complimentary sanitized ISI helmet and zero surge pricing."
        },
        {
          "@type": "Offer",
          "name": "Weekly Commuter Plan (7 Days)",
          "price": "3000",
          "priceCurrency": "INR",
          "description": "7 days unlimited city commute with 15% flat multi-day discount and free ISI helmet."
        },
        {
          "@type": "Offer",
          "name": "Monthly Resident Plan (30 Days)",
          "price": "9000",
          "priceCurrency": "INR",
          "description": "30 days full vehicle custody with scheduled servicing and 30% monthly savings."
        }
      ]
    }
  ]
};

const PricingPage = () => {
  useSEO({
    title: "Pricing | Pipip Services - Self-Drive Bike & Scooter Rental Rates",
    description:
      "Transparent self-drive bike and scooty rental pricing in Mumbai, Thane & Surat starting at ₹600/day, ₹3,000/week & ₹9,000/month. Lock with ₹200 token and 100% refundable deposit.",
    canonicalPath: "/pricing",
    schema: pricingSchema,
  });

  return (
    <div className="min-h-screen bg-[#F8FAFC] pb-24 md:pb-0">
      <ScrollToTop />
      <Header />
      <main className="pt-20 md:pt-24">
        <Pricing asPage />
      </main>
      <Footer />
      <MobileBottomNav />
    </div>
  );
};

export default PricingPage;

import Header from "../components/Header";
import Footer from "../components/Footer";
import FAQ from "../components/FAQ";
import ScrollToTop from "../components/ScrollToTop";
import MobileBottomNav from "../components/MobileBottomNav";
import useSEO from "../hooks/useSEO";

const FAQPage = () => {
  useSEO({
    title: "FAQs | Pipip Services - Self-Drive Two Wheeler Rental",
    description:
      "Frequently asked questions about Pipip Services two-wheeler rentals: ₹200 token booking, required documents, refundable security deposit, and hub policies.",
  });

  return (
    <div className="min-h-screen bg-[#F8FAFC] pb-24 md:pb-0">
      <ScrollToTop />
      <Header />
      <main className="pt-20 md:pt-24">
        <FAQ />
      </main>
      <Footer />
      <MobileBottomNav />
    </div>
  );
};

export default FAQPage;

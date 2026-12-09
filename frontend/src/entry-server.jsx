import { Writable } from "node:stream";
import { renderToPipeableStream } from "react-dom/server";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider } from "./lib/AuthProvider";
import { AreaProvider } from "./lib/AreaContext";

import Index from "./Pages/Index";
import Catalog from "./Pages/Catalog";
import PricingPage from "./Pages/PricingPage";
import AboutPage from "./Pages/AboutPage";
import Contact from "./components/Contact";
import FAQPage from "./Pages/FAQPage";
import PrivacyPolicy from "./Pages/PrivacyPolicy";
import TermsAndConditions from "./Pages/TermsAndConditions";
import RefundPolicy from "./Pages/RefundPolicy";

export function renderRoute(url, prefetchedData = {}) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        enabled: false,
      },
    },
  });

  if (Array.isArray(prefetchedData.bikes) && prefetchedData.bikes.length > 0) {
    queryClient.setQueryData(["bikes", "public", {}], prefetchedData.bikes);
  }
  if (
    Array.isArray(prefetchedData.clusters) &&
    prefetchedData.clusters.length > 0
  ) {
    queryClient.setQueryData(["clusters"], prefetchedData.clusters);
  }
  if (Array.isArray(prefetchedData.areas) && prefetchedData.areas.length > 0) {
    queryClient.setQueryData(["areas", "active"], prefetchedData.areas);
  }

  const app = (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <AreaProvider>
          <MemoryRouter initialEntries={[url]}>
            <Routes>
              <Route path="/" element={<Index />} />
              <Route path="/catalog" element={<Catalog />} />
              <Route path="/pricing" element={<PricingPage />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/contact" element={<Contact />} />
              <Route path="/faqs" element={<FAQPage />} />
              <Route path="/privacy-policy" element={<PrivacyPolicy />} />
              <Route path="/terms-and-conditions" element={<TermsAndConditions />} />
              <Route path="/refund-policy" element={<RefundPolicy />} />
            </Routes>
          </MemoryRouter>
        </AreaProvider>
      </AuthProvider>
    </QueryClientProvider>
  );

  return new Promise((resolve, reject) => {
    let html = "";
    const writable = new Writable({
      write(chunk, _encoding, callback) {
        html += chunk.toString();
        callback();
      },
    });
    writable.on("finish", () => resolve(html));
    writable.on("error", reject);

    const { pipe } = renderToPipeableStream(app, {
      onAllReady() {
        pipe(writable);
      },
      onError(err) {
        reject(err);
      },
    });
  });
}


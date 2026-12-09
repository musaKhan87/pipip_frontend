import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "vite";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const distDir = path.join(rootDir, "dist");
const ssrOutDir = path.join(rootDir, ".ssr-dist");

const FAQ_ITEMS = [
  {
    q: "What documents are required to rent a bike or scooty from Pipip?",
    a: "To book a self-drive bike or scooty rental in Mumbai, Thane, or Surat with Pipip Services, you must carry two original physical documents: a valid permanent Driving License (18+ years; Learner's Licenses are not accepted) and an original Aadhaar Card, plus the refundable security deposit paid at pickup alongside your ₹200 online token.",
  },
  {
    q: "How does the ₹200 online token booking work?",
    a: "When you choose a bike or category pool on pipip.in, you pay only a ₹200 commitment token online to lock that vehicle exclusively for your pickup slot. The remaining rental tariff and refundable security deposit are paid directly at the hub during physical handover.",
  },
  {
    q: "How does the refundable security deposit work, and when is it refunded?",
    a: "A refundable security deposit (varying by vehicle model) is collected during hub handover. When you return the vehicle at drop-off, our hub manager inspects it and initiates a 100% deposit refund directly to your UPI ID or bank account within 5 to 10 minutes.",
  },
  {
    q: "What is the minimum age requirement to rent a two-wheeler?",
    a: "Riders must be at least 18 years old and hold a valid permanent Driving License for gearless scooters or geared motorcycles. Learner's Licenses (LL), photocopies, and unverified digital screenshots are not accepted per commercial RTO regulations in Maharashtra and Gujarat.",
  },
  {
    q: "What are Pipip rental tariffs and are there any hidden charges?",
    a: "Daily self-drive rentals start at ₹600/day for Honda Activa 6G and Suzuki Access 125, ₹3,000/week, and ₹9,000/month, scaling up for cruisers like Royal Enfield 350. Every booking includes a complimentary sanitized ISI helmet, valid insurance, active PUC, and zero hidden fees.",
  },
  {
    q: "Is fuel included with the rental vehicle?",
    a: "Fuel is not included in the standard rental tariff. Every two-wheeler is handed over with enough fuel to reach the nearest petrol station. You simply return the vehicle with approximately the same fuel level recorded during the initial physical handover inspection.",
  },
  {
    q: "Can I extend my rental duration after picking up the vehicle?",
    a: "No, rental extensions are not provided once a trip has started. Riders must return the two-wheeler at the scheduled drop-off time. If you wish to continue riding, please place a new booking online on pipip.in subject to fleet availability.",
  },
  {
    q: "Are helmets provided with the rental?",
    a: "Yes, one complimentary sanitized ISI-certified helmet is provided free with every two-wheeler rental at all Pipip hubs across Mumbai, Thane, and Surat. Additional helmets can be requested at the pickup desk subject to hub stock availability.",
  },
];

const FAQ_SCHEMA = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: FAQ_ITEMS.map((item) => ({
    "@type": "Question",
    name: item.q,
    acceptedAnswer: { "@type": "Answer", text: item.a },
  })),
  speakable: {
    "@type": "SpeakableSpecification",
    cssSelector: [".faq-answer"],
  },
};

const ROUTES = [
  {
    path: "/",
    outFile: "index.html",
    title: "Pipip: Bike & Scooty Rental in Mumbai, Thane & Surat",
    description:
      "Rent Activa 6G, Access 125 & Royal Enfield in Mumbai, Thane & Surat from ₹600/day. Book with ₹200 token, free ISI helmet & instant deposit refund.",
    canonical: "https://www.pipip.in/",
    schema: FAQ_SCHEMA,
  },
  {
    path: "/catalog",
    outFile: path.join("catalog", "index.html"),
    title: "Bike & Scooter Catalog | Rent Online - Pipip Services",
    description:
      "Browse self-drive Activa 6G, Access 125, Burgman & Royal Enfield rentals in Mumbai, Thane & Surat from ₹600/day. Reserve online with ₹200 token.",
    canonical: "https://www.pipip.in/catalog",
    schema: {
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: "https://www.pipip.in/" },
            { "@type": "ListItem", position: 2, name: "Fleet & Catalog", item: "https://www.pipip.in/catalog" },
          ],
        },
        {
          "@type": "CollectionPage",
          name: "Bikes & Scooters Fleet Catalog | Pipip Services",
          url: "https://www.pipip.in/catalog",
        },
      ],
    },
  },
  {
    path: "/pricing",
    outFile: path.join("pricing", "index.html"),
    title: "Bike & Scooty Rental Prices | Daily & Monthly - Pipip",
    description:
      "Self-drive bike & scooty rental rates in Mumbai, Thane & Surat from ₹600/day, ₹3,000/week & ₹9,000/month. Pay ₹200 token & refundable deposit.",
    canonical: "https://www.pipip.in/pricing",
    schema: {
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: "https://www.pipip.in/" },
            { "@type": "ListItem", position: 2, name: "Pricing", item: "https://www.pipip.in/pricing" },
          ],
        },
        {
          "@type": "OfferCatalog",
          name: "Pipip Services Self-Drive Two-Wheeler Rental Plans",
          url: "https://www.pipip.in/pricing",
        },
      ],
    },
  },
  {
    path: "/about",
    outFile: path.join("about", "index.html"),
    title: "About Us | Pipip Services - Self-Drive Two Wheeler Rental",
    description:
      "About Pipip Services: verified self-drive bike & scooty rentals across Mumbai, Thane & Surat. Transparent refundable deposit & sanitized ISI helmet.",
    canonical: "https://www.pipip.in/about",
    schema: {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: "https://www.pipip.in/" },
        { "@type": "ListItem", position: 2, name: "About Us", item: "https://www.pipip.in/about" },
      ],
    },
  },
  {
    path: "/contact",
    outFile: path.join("contact", "index.html"),
    title: "Contact & Pickup Hubs | Mumbai, Thane & Surat - Pipip",
    description:
      "Get in touch with Pipip Rentals. Visit our central pickup hubs in Mumbai, Thane, and Surat or call +91 9967406205 for instant, verified two-wheeler rentals.",
    canonical: "https://www.pipip.in/contact",
    schema: {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: "https://www.pipip.in/" },
        { "@type": "ListItem", position: 2, name: "Contact & Hubs", item: "https://www.pipip.in/contact" },
      ],
    },
  },
  {
    path: "/faqs",
    outFile: path.join("faqs", "index.html"),
    title: "FAQs | Pipip Services - Self-Drive Bike & Scooty Rental",
    description:
      "FAQs for Pipip bike & scooty rentals in Mumbai, Thane & Surat: ₹200 booking token, original DL & Aadhaar documents, deposit refund & fuel rules.",
    canonical: "https://www.pipip.in/faqs",
    schema: {
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: "https://www.pipip.in/" },
            { "@type": "ListItem", position: 2, name: "FAQs", item: "https://www.pipip.in/faqs" },
          ],
        },
        FAQ_SCHEMA,
      ],
    },
  },
  {
    path: "/privacy-policy",
    outFile: path.join("privacy-policy", "index.html"),
    title: "Privacy Policy | Pipip Services",
    description:
      "Read our Privacy Policy to understand how we protect your personal details, Driving License, and Aadhaar ID proofs at Pipip Services.",
    canonical: "https://www.pipip.in/privacy-policy",
  },
  {
    path: "/terms-and-conditions",
    outFile: path.join("terms-and-conditions", "index.html"),
    title: "Terms & Conditions | Pipip Services",
    description:
      "Read the Terms and Conditions of Pipip Services. Learn about renting rules, host/guest responsibilities, liability policy, and Mumbai jurisdiction.",
    canonical: "https://www.pipip.in/terms-and-conditions",
  },
  {
    path: "/refund-policy",
    outFile: path.join("refund-policy", "index.html"),
    title: "Refund & Cancellation Policy | Pipip Services",
    description:
      "Read the Pipip Services Refund and Cancellation Policy. Learn about security deposit returns, cancellation charges, and refund processing.",
    canonical: "https://www.pipip.in/refund-policy",
  },
];

function escapeHtmlAttr(str) {
  return str
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function injectHeadMetadata(template, route) {
  let html = template;
  const escapedTitle = escapeHtmlAttr(route.title);
  const escapedDesc = escapeHtmlAttr(route.description);

  html = html.replace(/<title>[\s\S]*?<\/title>/, `<title>${escapedTitle}</title>`);
  html = html.replace(
    /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/,
    `<meta name="description" content="${escapedDesc}" />`
  );
  html = html.replace(
    /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/,
    `<link rel="canonical" href="${route.canonical}" />`
  );
  html = html.replace(
    /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/,
    `<meta property="og:url" content="${route.canonical}" />`
  );
  html = html.replace(
    /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/,
    `<meta property="og:title" content="${escapedTitle}" />`
  );
  html = html.replace(
    /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/,
    `<meta property="og:description" content="${escapedDesc}" />`
  );
  html = html.replace(
    /<meta\s+name="twitter:url"\s+content="[^"]*"\s*\/?>/,
    `<meta name="twitter:url" content="${route.canonical}" />`
  );
  html = html.replace(
    /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/,
    `<meta name="twitter:title" content="${escapedTitle}" />`
  );
  html = html.replace(
    /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/,
    `<meta name="twitter:description" content="${escapedDesc}" />`
  );

  if (route.schema) {
    const schemaTag = `<script id="route-jsonld" type="application/ld+json">${JSON.stringify(route.schema)}</script>`;
    html = html.replace("</head>", `  ${schemaTag}\n  </head>`);
  }

  return html;
}

async function fetchJsonSafe(url) {
  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(8000),
      headers: { Accept: "application/json" },
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

async function prefetchPublicCatalog() {
  const apiBase = (process.env.VITE_API_URL || "https://api.pipip.in/api").replace(
    /\/+$/,
    ""
  );
  const [bikesPayload, clustersPayload, areasPayload] = await Promise.all([
    fetchJsonSafe(`${apiBase}/bikes`),
    fetchJsonSafe(`${apiBase}/clusters`),
    fetchJsonSafe(`${apiBase}/areas?active=true`),
  ]);

  const bikes = Array.isArray(bikesPayload?.bikes)
    ? bikesPayload.bikes
    : Array.isArray(bikesPayload)
      ? bikesPayload
      : [];
  const clusters = Array.isArray(clustersPayload) ? clustersPayload : [];
  const areas = Array.isArray(areasPayload) ? areasPayload : [];

  console.log(
    `Prefetched public data for prerender: ${bikes.length} bikes, ${clusters.length} clusters, ${areas.length} active areas`
  );
  return { bikes, clusters, areas };
}

async function run() {
  const templatePath = path.join(distDir, "index.html");
  if (!fs.existsSync(templatePath)) {
    throw new Error("dist/index.html not found. Run vite build first.");
  }
  const template = fs.readFileSync(templatePath, "utf-8");

  const [, prefetchedData] = await Promise.all([
    build({
      root: rootDir,
      logLevel: "silent",
      build: {
        ssr: "src/entry-server.jsx",
        outDir: ".ssr-dist",
        emptyOutDir: true,
      },
    }),
    prefetchPublicCatalog(),
  ]);

  const ssrEntryPath = pathToFileURL(path.join(ssrOutDir, "entry-server.js")).href;
  const { renderRoute } = await import(ssrEntryPath);

  for (const route of ROUTES) {
    const renderedApp = await renderRoute(route.path, prefetchedData);
    const withMeta = injectHeadMetadata(template, route);
    const finalHtml = withMeta.replace(
      '<div id="root"></div>',
      `<div id="root">${renderedApp}</div>`
    );

    const outPath = path.join(distDir, route.outFile);
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, finalHtml, "utf-8");
    console.log(`Prerendered ${route.path} -> ${route.outFile}`);
  }

  fs.rmSync(ssrOutDir, { recursive: true, force: true });
  process.exit(0);
}

run().catch((err) => {
  console.error("Prerender failed:", err);
  process.exit(1);
});

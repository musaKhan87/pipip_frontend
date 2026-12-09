import { useEffect } from "react";

const BASE_URL = "https://www.pipip.in";
const DEFAULT_OG_IMAGE = `${BASE_URL}/og-banner.jpg`;

function normalizeUrl(canonicalPath) {
  if (!canonicalPath) {
    const path = typeof window !== "undefined" ? window.location.pathname : "/";
    return path === "/" ? `${BASE_URL}/` : `${BASE_URL}${path.replace(/\/+$/, "")}`;
  }
  if (canonicalPath.startsWith("http")) return canonicalPath;
  const clean = canonicalPath === "/" ? "/" : `/${canonicalPath.replace(/^\/+|\/+$/g, "")}`;
  return `${BASE_URL}${clean}`;
}

export default function useSEO({
  title,
  description,
  canonicalPath,
  noindex = false,
  ogImage = DEFAULT_OG_IMAGE,
  schema = null,
}) {
  useEffect(() => {
    const fullUrl = normalizeUrl(canonicalPath);

    if (title) {
      document.title = title;
    }

    const upsertMeta = (attr, key, value) => {
      if (!value) return;
      let el = document.querySelector(`meta[${attr}="${key}"]`);
      if (!el) {
        el = document.createElement("meta");
        el.setAttribute(attr, key);
        document.head.appendChild(el);
      }
      el.setAttribute("content", value);
    };

    upsertMeta("name", "description", description);
    upsertMeta("name", "robots", noindex ? "noindex, nofollow" : "index, follow");

    upsertMeta("property", "og:title", title);
    upsertMeta("property", "og:description", description);
    upsertMeta("property", "og:url", fullUrl);
    upsertMeta("property", "og:image", ogImage);

    upsertMeta("name", "twitter:title", title);
    upsertMeta("name", "twitter:description", description);
    upsertMeta("name", "twitter:url", fullUrl);
    upsertMeta("name", "twitter:image", ogImage);

    let linkCanonical = document.querySelector('link[rel="canonical"]');
    if (!linkCanonical) {
      linkCanonical = document.createElement("link");
      linkCanonical.setAttribute("rel", "canonical");
      document.head.appendChild(linkCanonical);
    }
    linkCanonical.setAttribute("href", fullUrl);

    const existingScript = document.getElementById("route-jsonld");
    if (existingScript) {
      existingScript.remove();
    }
    if (schema) {
      const script = document.createElement("script");
      script.id = "route-jsonld";
      script.type = "application/ld+json";
      script.textContent = JSON.stringify(schema);
      document.head.appendChild(script);
    }

    return () => {
      const staleScript = document.getElementById("route-jsonld");
      if (staleScript) {
        staleScript.remove();
      }
    };
  }, [title, description, canonicalPath, noindex, ogImage, schema]);
}
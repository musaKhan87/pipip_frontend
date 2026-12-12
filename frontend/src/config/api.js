/**
 * Central API & Backend URL Configuration
 *
 * 1. Local Development (localhost / 127.0.0.1):
 *    - Uses relative "/api" (proxied cleanly by Vite in vite.config.js).
 *    - Network tab only shows clean relative requests (e.g. "/api/bikes", "/api/areas").
 *    - "onrender.com" is completely hidden from the browser.
 *
 * 2. Production (pipip.in):
 *    - Uses the Cloudflare reverse proxy: "https://api.pipip.in/api".
 *    - Direct Render URLs are never exposed.
 *    - Overridable via VITE_API_URL or VITE_BACKEND_URL environment variables.
 */

const isLocalhost =
  typeof window !== "undefined" &&
  (window.location.hostname === "localhost" ||
    window.location.hostname === "127.0.0.1");

const isPipipCustomDomain =
  typeof window !== "undefined" &&
  (window.location.hostname === "pipip.in" ||
    window.location.hostname.endsWith(".pipip.in"));

const defaultProdBackend = isPipipCustomDomain
  ? "https://api.pipip.in"
  : "https://pipip-backend.onrender.com";

// Root backend domain (used for Socket.io, auth redirects, etc.)
export const BACKEND_URL =
  import.meta.env.VITE_BACKEND_URL ||
  (isLocalhost ? "" : defaultProdBackend);

// Base API endpoint for all REST queries (e.g., /api/bikes)
export const API_BASE_URL =
  import.meta.env.VITE_API_URL ||
  (isLocalhost ? "/api" : `${defaultProdBackend}/api`);

import axios from "axios";

// 🚀 Request Interceptor: Immediately attach Bearer token to all outgoing requests
// Eliminates race conditions during token hydration before React useEffects execute
if (typeof window !== "undefined") {
  axios.interceptors.request.use(
    (config) => {
      const token = localStorage.getItem("token");
      if (token && !config.headers["Authorization"]) {
        config.headers["Authorization"] = `Bearer ${token}`;
      }
      return config;
    },
    (error) => Promise.reject(error)
  );
}

export default API_BASE_URL;

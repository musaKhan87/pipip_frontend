const rateLimit = require("express-rate-limit");
const { ipKeyGenerator } = rateLimit;

/**
 * Helper to resolve accurate client IP behind Cloudflare and reverse proxies (e.g. Render)
 */
const getClientIp = (req) => {
  const rawIp =
    req.headers["cf-connecting-ip"] ||
    req.headers["x-forwarded-for"]?.split(",")[0].trim() ||
    req.ip ||
    "127.0.0.1";
  return ipKeyGenerator(rawIp);
};

/**
 * Strict Rate Limiter for Public Booking Creation
 * Max 5 booking creation attempts per 15 minutes per IP
 */
const bookingCreationLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => getClientIp(req),
  statusCode: 429,
  message: {
    message: "Too many booking requests from this IP. Please try again after 15 minutes.",
  },
});

/**
 * Strict Rate Limiter for Customer Profile Creation
 * Max 5 customer creation attempts per 15 minutes per IP
 */
const customerCreationLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => getClientIp(req),
  statusCode: 429,
  message: {
    message: "Too many customer creation requests from this IP. Please try again after 15 minutes.",
  },
});

module.exports = {
  getClientIp,
  bookingCreationLimiter,
  customerCreationLimiter,
};

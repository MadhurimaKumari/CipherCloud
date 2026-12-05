const rateLimit = require('express-rate-limit');

/**
 * General API rate limiter to protect backend and Supabase resources from abuse.
 */
const apiRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: 'RATE_LIMIT_EXCEEDED',
      message: 'Too many requests from this IP. Please try again in a few minutes.',
    },
  },
});

/**
 * Tighter limiter for cryptographic upload and decryption endpoints.
 */
const cryptoOperationLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: 'CRYPTO_RATE_LIMIT_EXCEEDED',
      message: 'Too many encryption/decryption operations. Please wait before retrying.',
    },
  },
});

module.exports = {
  apiRateLimiter,
  cryptoOperationLimiter,
};

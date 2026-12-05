const multer = require('multer');
const env = require('../config/env');
const AppError = require('../utils/AppError');
const logger = require('../utils/logger');

/**
 * Handles unknown routes cleanly.
 */
function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    error: {
      code: 'ROUTE_NOT_FOUND',
      message: `Endpoint not found: ${req.method} ${req.originalUrl}`,
    },
  });
}

/**
 * Global error handler that returns safe JSON responses without exposing
 * internal stack traces, Supabase keys, or encryption keys.
 */
function errorHandler(err, req, res, _next) {
  if (err instanceof multer.MulterError) {
    const message =
      err.code === 'LIMIT_FILE_SIZE'
        ? `File exceeds maximum allowed size of ${env.maxFileSizeMb} MB.`
        : `Upload error: ${err.message}`;

    return res.status(err.code === 'LIMIT_FILE_SIZE' ? 413 : 400).json({
      success: false,
      error: {
        code: err.code || 'UPLOAD_ERROR',
        message,
      },
    });
  }

  if (err instanceof AppError) {
    logger.warn('Operational API error', {
      path: req.originalUrl,
      method: req.method,
      code: err.code,
      statusCode: err.statusCode,
    });

    return res.status(err.statusCode).json({
      success: false,
      error: {
        code: err.code,
        message: err.message,
      },
    });
  }

  logger.error('Unexpected server error', {
    path: req.originalUrl,
    method: req.method,
    errorName: err?.name,
    errorMessage: err?.message,
  });

  return res.status(500).json({
    success: false,
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message:
        env.nodeEnv === 'development'
          ? err?.message || 'An unexpected server error occurred.'
          : 'An unexpected server error occurred.',
    },
  });
}

module.exports = {
  notFoundHandler,
  errorHandler,
};

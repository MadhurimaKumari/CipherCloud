const path = require('path');
const env = require('../config/env');
const AppError = require('./AppError');

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'text/plain',
  'text/csv',
  'text/markdown',
  'application/json',
  'image/png',
  'image/jpeg',
  'image/gif',
  'image/webp',
  'application/zip',
  'application/x-zip-compressed',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
]);

const ALLOWED_EXTENSIONS = new Set([
  '.pdf',
  '.txt',
  '.csv',
  '.md',
  '.json',
  '.png',
  '.jpg',
  '.jpeg',
  '.gif',
  '.webp',
  '.zip',
  '.doc',
  '.docx',
  '.xls',
  '.xlsx',
  '.ppt',
  '.pptx',
]);

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * Validates that a string is a valid UUID v1-v5.
 */
function isValidUuid(value) {
  return typeof value === 'string' && UUID_REGEX.test(value.trim());
}

/**
 * Sanitizes a filename to prevent path traversal, null bytes, and unsafe header characters.
 */
function sanitizeFilename(rawName) {
  const baseName = path.basename(String(rawName || 'untitled-file'));
  const cleaned = baseName
    .replace(/[\x00-\x1f\x7f<>:"/\\|?*]+/g, '_')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned || cleaned === '.' || cleaned === '..') {
    return 'untitled-file';
  }

  return cleaned.slice(0, 180);
}

/**
 * Validates an uploaded Multer file buffer against size, extension, and MIME allowlists.
 */
function validateUploadedFile(file) {
  if (!file) {
    throw new AppError('No file provided. Please select a file to upload.', 400, 'FILE_REQUIRED');
  }

  if (!Buffer.isBuffer(file.buffer) || file.size === 0) {
    throw new AppError('Uploaded file is empty.', 400, 'EMPTY_FILE');
  }

  if (file.size > env.maxFileSizeBytes) {
    throw new AppError(
      `File exceeds maximum allowed size of ${env.maxFileSizeMb} MB.`,
      413,
      'FILE_TOO_LARGE'
    );
  }

  const ext = path.extname(file.originalname || '').toLowerCase();
  const mimeType = (file.mimetype || 'application/octet-stream').toLowerCase();

  // Some browsers send application/octet-stream or text/plain for .md/.csv/.json
  const isAllowedMime = ALLOWED_MIME_TYPES.has(mimeType);
  const isAllowedExt = ALLOWED_EXTENSIONS.has(ext);

  if (!isAllowedExt || (!isAllowedMime && mimeType !== 'application/octet-stream')) {
    throw new AppError(
      `Unsupported file type (${ext || 'unknown'} / ${mimeType}). Allowed: PDF, TXT, CSV, MD, JSON, PNG, JPG, GIF, WEBP, ZIP, Office docs.`,
      400,
      'UNSUPPORTED_FILE_TYPE'
    );
  }

  return {
    sanitizedFilename: sanitizeFilename(file.originalname),
    extension: ext,
    mimeType: isAllowedMime ? mimeType : 'application/octet-stream',
  };
}

module.exports = {
  ALLOWED_MIME_TYPES,
  ALLOWED_EXTENSIONS,
  isValidUuid,
  sanitizeFilename,
  validateUploadedFile,
};

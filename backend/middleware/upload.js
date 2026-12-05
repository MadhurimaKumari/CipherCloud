const multer = require('multer');
const env = require('../config/env');

/**
 * Multer configured exclusively with memoryStorage() so uploaded plaintext
 * files remain in RAM during encryption and are NEVER written to local disk.
 */
const storage = multer.memoryStorage();

const upload = multer({
  storage,
  limits: {
    fileSize: env.maxFileSizeBytes,
    files: 1,
  },
});

module.exports = upload;

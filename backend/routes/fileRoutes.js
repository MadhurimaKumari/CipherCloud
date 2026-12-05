const express = require('express');
const fileController = require('../controllers/fileController');
const upload = require('../middleware/upload');
const { cryptoOperationLimiter } = require('../middleware/rateLimiter');
const { validateUuidParam } = require('../middleware/validate');

const router = express.Router();

router.post(
  '/upload',
  cryptoOperationLimiter,
  upload.single('file'),
  fileController.uploadFile
);

router.get('/', fileController.getFiles);
router.get('/:id', validateUuidParam('id'), fileController.getFileById);
router.post(
  '/:id/decrypt',
  cryptoOperationLimiter,
  validateUuidParam('id'),
  fileController.decryptFile
);
router.delete('/:id', validateUuidParam('id'), fileController.deleteFile);

module.exports = router;

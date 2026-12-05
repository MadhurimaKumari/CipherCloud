const fileService = require('../services/fileService');

/**
 * POST /api/files/upload
 * Uploads a single file into memory, encrypts with AES-256-GCM, and stores in Supabase.
 */
async function uploadFile(req, res, next) {
  try {
    const fileRecord = await fileService.uploadAndEncryptFile(req.file);
    res.status(201).json({
      success: true,
      message: 'File encrypted with AES-256-GCM and stored securely.',
      data: fileRecord,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/files
 * Lists encrypted files with optional search, type, and status filters.
 */
async function getFiles(req, res, next) {
  try {
    const { search, type, status } = req.query;
    const files = await fileService.listFiles({ search, type, status });
    res.json({
      success: true,
      data: files,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/files/:id
 * Returns safe metadata for a single encrypted file.
 */
async function getFileById(req, res, next) {
  try {
    const file = await fileService.getFileById(req.params.id);
    res.json({
      success: true,
      data: file,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/files/:id/decrypt
 * Downloads encrypted bytes from Supabase, verifies auth tag, decrypts, and streams original file.
 */
async function decryptFile(req, res, next) {
  try {
    const result = await fileService.decryptAndRetrieveFile(req.params.id);
    const encodedName = encodeURIComponent(result.originalFilename);
    const fallbackName = result.originalFilename.replace(/["\\]/g, '_');

    res.setHeader('Content-Type', result.mimeType);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${fallbackName}"; filename*=UTF-8''${encodedName}`
    );
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Decryption-Duration-Ms', String(result.decryptionDurationMs));
    res.setHeader('X-Cipher-Algorithm', result.algorithm || 'AES-256-GCM');
    res.setHeader('X-Auth-Tag-Verified', 'true');
    res.setHeader('X-Original-Filename', encodedName);

    res.status(200).send(result.decryptedBuffer);
  } catch (error) {
    next(error);
  }
}

/**
 * DELETE /api/files/:id
 * Deletes encrypted object from Supabase Storage and metadata row from PostgreSQL.
 */
async function deleteFile(req, res, next) {
  try {
    const result = await fileService.deleteFileById(req.params.id);
    res.json({
      success: true,
      message: 'Encrypted file permanently deleted from cloud storage and database.',
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  uploadFile,
  getFiles,
  getFileById,
  decryptFile,
  deleteFile,
};

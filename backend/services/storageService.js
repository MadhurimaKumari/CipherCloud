const { getSupabaseClient } = require('../config/supabase');
const env = require('../config/env');
const AppError = require('../utils/AppError');

/**
 * Uploads an already-encrypted binary buffer to the private Supabase Storage bucket.
 */
async function uploadEncryptedFile(encryptedPath, encryptedBuffer) {
  const supabase = getSupabaseClient();

  const { data, error } = await supabase.storage
    .from(env.supabaseStorageBucket)
    .upload(encryptedPath, encryptedBuffer, {
      contentType: 'application/octet-stream',
      cacheControl: 'no-store',
      upsert: false,
    });

  if (error) {
    throw new AppError(
      `Failed to store encrypted file in Supabase Storage: ${error.message}`,
      502,
      'STORAGE_UPLOAD_FAILED'
    );
  }

  return data;
}

/**
 * Downloads an encrypted binary buffer from the private Supabase Storage bucket.
 */
async function downloadEncryptedFile(encryptedPath) {
  const supabase = getSupabaseClient();

  const { data, error } = await supabase.storage
    .from(env.supabaseStorageBucket)
    .download(encryptedPath);

  if (error || !data) {
    throw new AppError(
      `Failed to retrieve encrypted file from Supabase Storage: ${error?.message || 'Object not found'}`,
      error?.statusCode === 404 ? 404 : 502,
      'STORAGE_DOWNLOAD_FAILED'
    );
  }

  const arrayBuffer = await data.arrayBuffer();
  return Buffer.from(arrayBuffer);
}

/**
 * Permanently deletes an encrypted object from the private Supabase Storage bucket.
 */
async function deleteEncryptedFile(encryptedPath) {
  const supabase = getSupabaseClient();

  const { error } = await supabase.storage
    .from(env.supabaseStorageBucket)
    .remove([encryptedPath]);

  if (error) {
    throw new AppError(
      `Failed to delete encrypted file from Supabase Storage: ${error.message}`,
      502,
      'STORAGE_DELETE_FAILED'
    );
  }
}

module.exports = {
  uploadEncryptedFile,
  downloadEncryptedFile,
  deleteEncryptedFile,
};

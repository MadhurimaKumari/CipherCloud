const crypto = require('crypto');
const { getSupabaseClient } = require('../config/supabase');
const env = require('../config/env');
const AppError = require('../utils/AppError');
const { validateUploadedFile, isValidUuid } = require('../utils/fileValidation');
const cryptoService = require('./cryptoService');
const storageService = require('./storageService');
const activityService = require('./activityService');

/**
 * Maps a database row to a safe frontend DTO.
 * Explicitly omits `wrapped_key` and `owner_scope` internals so secrets are never exposed.
 */
function toSafeFileDto(row) {
  if (!row) return null;
  return {
    id: row.id,
    original_filename: row.original_filename,
    sanitized_filename: row.sanitized_filename,
    encrypted_path: row.encrypted_path,
    file_size: Number(row.file_size),
    encrypted_size: Number(row.encrypted_size),
    mime_type: row.mime_type,
    algorithm: row.algorithm,
    iv: row.iv,
    auth_tag: row.auth_tag,
    key_wrapped: Boolean(row.wrapped_key),
    encryption_duration_ms: Number(row.encryption_duration_ms || 0),
    last_decryption_duration_ms:
      row.last_decryption_duration_ms !== null && row.last_decryption_duration_ms !== undefined
        ? Number(row.last_decryption_duration_ms)
        : null,
    decryption_count: Number(row.decryption_count || 0),
    status: row.status,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

/**
 * Validates single-user educational demo ownership boundary.
 */
function assertOwnership(row) {
  if (!row || row.owner_scope !== env.demoOwnerScope) {
    throw new AppError('You do not have permission to access this file.', 403, 'ACCESS_DENIED');
  }
}

/**
 * Validates, encrypts in memory (AES-256-GCM), uploads to private Supabase Storage,
 * stores metadata in PostgreSQL, and records audit logs.
 */
async function uploadAndEncryptFile(file) {
  let validated;
  try {
    validated = validateUploadedFile(file);
  } catch (validationError) {
    await activityService.recordActivity({
      fileName: file?.originalname || 'unknown',
      operationType: 'UPLOAD_FAILED',
      status: 'FAILED',
      details: validationError.message,
    });
    throw validationError;
  }

  let cryptoResult;
  try {
    cryptoResult = cryptoService.encryptBuffer(file.buffer);
  } catch (cryptoError) {
    await activityService.recordActivity({
      fileName: validated.sanitizedFilename,
      operationType: 'ENCRYPT_FAILED',
      status: 'FAILED',
      details: cryptoError.message,
    });
    throw cryptoError;
  }

  const fileId = crypto.randomUUID();
  const encryptedPath = `${env.demoOwnerScope}/${fileId}.enc`;
  const supabase = getSupabaseClient();

  await storageService.uploadEncryptedFile(encryptedPath, cryptoResult.encryptedBuffer);

  const { data: insertedFile, error: dbError } = await supabase
    .from('files')
    .insert({
      id: fileId,
      owner_scope: env.demoOwnerScope,
      original_filename: file.originalname,
      sanitized_filename: validated.sanitizedFilename,
      encrypted_path: encryptedPath,
      file_size: file.size,
      encrypted_size: cryptoResult.encryptedBuffer.length,
      mime_type: validated.mimeType,
      algorithm: cryptoResult.algorithm,
      iv: cryptoResult.ivHex,
      auth_tag: cryptoResult.authTagHex,
      wrapped_key: cryptoResult.wrappedKey,
      encryption_duration_ms: cryptoResult.encryptionDurationMs,
      status: 'ENCRYPTED',
    })
    .select()
    .single();

  if (dbError) {
    // Roll back storage upload if metadata insert fails
    try {
      await storageService.deleteEncryptedFile(encryptedPath);
    } catch {
      // Best-effort cleanup
    }

    await activityService.recordActivity({
      fileName: validated.sanitizedFilename,
      operationType: 'UPLOAD_FAILED',
      status: 'FAILED',
      details: `Database insert failed: ${dbError.message}`,
    });

    throw new AppError(
      `Failed to save file metadata: ${dbError.message}`,
      502,
      'DATABASE_INSERT_FAILED'
    );
  }

  await activityService.recordActivity({
    fileId: insertedFile.id,
    fileName: insertedFile.original_filename,
    operationType: 'UPLOAD',
    status: 'SUCCESS',
    details: `Uploaded ${insertedFile.file_size} bytes to memory buffer`,
  });

  await activityService.recordActivity({
    fileId: insertedFile.id,
    fileName: insertedFile.original_filename,
    operationType: 'ENCRYPT',
    status: 'SUCCESS',
    durationMs: cryptoResult.encryptionDurationMs,
    details: `Encrypted with AES-256-GCM and stored at ${encryptedPath}`,
  });

  return toSafeFileDto(insertedFile);
}

/**
 * Lists encrypted files from PostgreSQL with search and filtering.
 */
async function listFiles({ search, type, status } = {}) {
  const supabase = getSupabaseClient();

  let query = supabase
    .from('files')
    .select('*')
    .eq('owner_scope', env.demoOwnerScope)
    .order('created_at', { ascending: false });

  if (status && status !== 'ALL') {
    query = query.eq('status', status);
  } else {
    query = query.neq('status', 'DELETED');
  }

  if (search && search.trim()) {
    query = query.ilike('original_filename', `%${search.trim()}%`);
  }

  if (type && type !== 'ALL') {
    if (type === 'image') {
      query = query.ilike('mime_type', 'image/%');
    } else if (type === 'pdf') {
      query = query.eq('mime_type', 'application/pdf');
    } else if (type === 'text') {
      query = query.or('mime_type.ilike.text/%,mime_type.eq.application/json');
    } else if (type === 'archive') {
      query = query.ilike('mime_type', '%zip%');
    } else if (type === 'document') {
      query = query.or(
        'mime_type.ilike.%word%,mime_type.ilike.%excel%,mime_type.ilike.%powerpoint%,mime_type.ilike.%officedocument%'
      );
    } else {
      query = query.eq('mime_type', type);
    }
  }

  const { data, error } = await query;

  if (error) {
    throw new AppError(`Failed to list files: ${error.message}`, 502, 'FILES_FETCH_FAILED');
  }

  return (data || []).map(toSafeFileDto);
}

/**
 * Fetches raw file row internally (includes wrapped_key for decryption service only).
 */
async function getRawFileRecord(id) {
  if (!isValidUuid(id)) {
    throw new AppError('Invalid file ID format.', 400, 'INVALID_FILE_ID');
  }

  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('files')
    .select('*')
    .eq('id', id)
    .single();

  if (error || !data) {
    throw new AppError('File not found.', 404, 'FILE_NOT_FOUND');
  }

  assertOwnership(data);
  return data;
}

/**
 * Public-safe single file metadata lookup.
 */
async function getFileById(id) {
  const row = await getRawFileRecord(id);
  return toSafeFileDto(row);
}

/**
 * Downloads encrypted buffer from private Supabase Storage, unwraps DEK, verifies
 * AES-256-GCM auth tag, and returns decrypted buffer only if verification passes.
 */
async function decryptAndRetrieveFile(id) {
  const row = await getRawFileRecord(id);
  const supabase = getSupabaseClient();

  let encryptedBuffer;
  try {
    encryptedBuffer = await storageService.downloadEncryptedFile(row.encrypted_path);
  } catch (downloadError) {
    await activityService.recordActivity({
      fileId: row.id,
      fileName: row.original_filename,
      operationType: 'DECRYPT_FAILED',
      status: 'FAILED',
      details: downloadError.message,
    });
    throw downloadError;
  }

  try {
    const { decryptedBuffer, decryptionDurationMs } = cryptoService.decryptBuffer({
      encryptedBuffer,
      ivHex: row.iv,
      authTagHex: row.auth_tag,
      wrappedKey: row.wrapped_key,
    });

    await supabase
      .from('files')
      .update({
        decryption_count: Number(row.decryption_count || 0) + 1,
        last_decryption_duration_ms: decryptionDurationMs,
        status: 'ENCRYPTED',
      })
      .eq('id', row.id);

    await activityService.recordActivity({
      fileId: row.id,
      fileName: row.original_filename,
      operationType: 'DECRYPT',
      status: 'SUCCESS',
      durationMs: decryptionDurationMs,
      details: 'AES-256-GCM auth tag verified and file decrypted in memory',
    });

    return {
      decryptedBuffer,
      originalFilename: row.sanitized_filename || row.original_filename,
      mimeType: row.mime_type || 'application/octet-stream',
      decryptionDurationMs,
      algorithm: row.algorithm,
    };
  } catch (decryptError) {
    if (decryptError.code === 'AUTH_TAG_VERIFICATION_FAILED') {
      await supabase
        .from('files')
        .update({ status: 'CORRUPTED' })
        .eq('id', row.id);
    }

    await activityService.recordActivity({
      fileId: row.id,
      fileName: row.original_filename,
      operationType: 'DECRYPT_FAILED',
      status: 'FAILED',
      details: decryptError.message,
    });

    throw decryptError;
  }
}

/**
 * Deletes a file from both private Supabase Storage and PostgreSQL.
 */
async function deleteFileById(id) {
  const row = await getRawFileRecord(id);
  const supabase = getSupabaseClient();

  try {
    await storageService.deleteEncryptedFile(row.encrypted_path);
  } catch (storageError) {
    await activityService.recordActivity({
      fileId: row.id,
      fileName: row.original_filename,
      operationType: 'DELETE_FAILED',
      status: 'FAILED',
      details: storageError.message,
    });
    throw storageError;
  }

  const { error: dbDeleteError } = await supabase
    .from('files')
    .delete()
    .eq('id', row.id)
    .eq('owner_scope', env.demoOwnerScope);

  if (dbDeleteError) {
    await activityService.recordActivity({
      fileId: row.id,
      fileName: row.original_filename,
      operationType: 'DELETE_FAILED',
      status: 'FAILED',
      details: `Database deletion failed: ${dbDeleteError.message}`,
    });
    throw new AppError(
      `Failed to delete file record: ${dbDeleteError.message}`,
      502,
      'DATABASE_DELETE_FAILED'
    );
  }

  await activityService.recordActivity({
    fileId: null,
    fileName: row.original_filename,
    operationType: 'DELETE',
    status: 'SUCCESS',
    details: `Removed encrypted object (${row.encrypted_path}) and metadata record`,
  });

  return {
    deletedId: row.id,
    original_filename: row.original_filename,
  };
}

/**
 * Computes dashboard metrics and recent performance series from Supabase PostgreSQL.
 */
async function getDashboardStats() {
  const supabase = getSupabaseClient();

  const [filesResponse, activitiesResponse] = await Promise.all([
    supabase
      .from('files')
      .select(
        'id, original_filename, file_size, encrypted_size, encryption_duration_ms, last_decryption_duration_ms, decryption_count, status, mime_type, created_at'
      )
      .eq('owner_scope', env.demoOwnerScope)
      .neq('status', 'DELETED')
      .order('created_at', { ascending: false }),
    supabase
      .from('activities')
      .select('id, file_id, file_name, operation_type, status, duration_ms, details, created_at')
      .eq('owner_scope', env.demoOwnerScope)
      .order('created_at', { ascending: false })
      .limit(100),
  ]);

  if (filesResponse.error) {
    throw new AppError(
      `Failed to load dashboard file statistics: ${filesResponse.error.message}`,
      502,
      'DASHBOARD_FILES_ERROR'
    );
  }

  if (activitiesResponse.error) {
    throw new AppError(
      `Failed to load dashboard activity statistics: ${activitiesResponse.error.message}`,
      502,
      'DASHBOARD_ACTIVITIES_ERROR'
    );
  }

  const files = filesResponse.data || [];
  const activities = activitiesResponse.data || [];

  const totalUploadedFiles = files.length;
  const totalEncryptedFiles = files.filter((f) => f.status === 'ENCRYPTED').length;
  const totalCorruptedFiles = files.filter((f) => f.status === 'CORRUPTED').length;

  const totalStorageUsedBytes = files.reduce(
    (sum, f) => sum + Number(f.encrypted_size || 0),
    0
  );
  const totalOriginalSizeBytes = files.reduce((sum, f) => sum + Number(f.file_size || 0), 0);

  const decryptSuccessActivities = activities.filter(
    (a) => a.operation_type === 'DECRYPT' && a.status === 'SUCCESS'
  );
  const encryptSuccessActivities = activities.filter(
    (a) => a.operation_type === 'ENCRYPT' && a.status === 'SUCCESS'
  );
  const failedActivities = activities.filter((a) => a.status === 'FAILED');

  const totalDecryptedOperations = Math.max(
    decryptSuccessActivities.length,
    files.reduce((sum, f) => sum + Number(f.decryption_count || 0), 0)
  );

  const avgEncryptionDurationMs =
    files.length > 0
      ? Number(
          (
            files.reduce((sum, f) => sum + Number(f.encryption_duration_ms || 0), 0) / files.length
          ).toFixed(2)
        )
      : 0;

  const decryptDurations = decryptSuccessActivities
    .map((a) => Number(a.duration_ms))
    .filter((d) => Number.isFinite(d));

  const avgDecryptionDurationMs =
    decryptDurations.length > 0
      ? Number(
          (decryptDurations.reduce((sum, d) => sum + d, 0) / decryptDurations.length).toFixed(2)
        )
      : 0;

  const performanceSeries = [...encryptSuccessActivities, ...decryptSuccessActivities]
    .sort((a, b) => new Date(a.created_at) - new Date(b.created_at))
    .slice(-12)
    .map((item) => ({
      id: item.id,
      file_name: item.file_name,
      operation_type: item.operation_type,
      duration_ms: Number(item.duration_ms || 0),
      created_at: item.created_at,
    }));

  return {
    totalUploadedFiles,
    totalEncryptedFiles,
    totalCorruptedFiles,
    totalDecryptedOperations,
    totalFailedOperations: failedActivities.length,
    totalStorageUsedBytes,
    totalOriginalSizeBytes,
    avgEncryptionDurationMs,
    avgDecryptionDurationMs,
    recentActivities: activities.slice(0, 8),
    performanceSeries,
  };
}

module.exports = {
  uploadAndEncryptFile,
  listFiles,
  getFileById,
  decryptAndRetrieveFile,
  deleteFileById,
  getDashboardStats,
  toSafeFileDto,
};

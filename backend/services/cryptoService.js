const crypto = require('crypto');
const { performance } = require('perf_hooks');
const env = require('../config/env');
const AppError = require('../utils/AppError');

const ALGORITHM = 'aes-256-gcm';
const KEY_LENGTH_BYTES = 32; // 256 bits
const IV_LENGTH_BYTES = 12;  // 96 bits (NIST SP 800-38D standard for GCM)
const AUTH_TAG_LENGTH_BYTES = 16; // 128 bits

/**
 * Parses and validates the 256-bit master Key Encryption Key (KEK) from environment variables.
 */
function getMasterKey(masterKeyHex = env.encryptionMasterKey) {
  if (!masterKeyHex || typeof masterKeyHex !== 'string') {
    throw new AppError(
      'Server encryption master key is not configured.',
      500,
      'MASTER_KEY_MISSING'
    );
  }

  const trimmed = masterKeyHex.trim();
  if (!/^[0-9a-fA-F]{64}$/.test(trimmed)) {
    throw new AppError(
      'ENCRYPTION_MASTER_KEY must be a 64-character hex string (256 bits).',
      500,
      'MASTER_KEY_INVALID'
    );
  }

  return Buffer.from(trimmed, 'hex');
}

/**
 * Wraps (encrypts) a per-file Data Encryption Key (DEK) using the server master key (KEK)
 * with AES-256-GCM authenticated encryption.
 */
function wrapDataEncryptionKey(dekBuffer, masterKeyBuffer) {
  const wrapIv = crypto.randomBytes(IV_LENGTH_BYTES);
  const cipher = crypto.createCipheriv(ALGORITHM, masterKeyBuffer, wrapIv, {
    authTagLength: AUTH_TAG_LENGTH_BYTES,
  });

  const encryptedDek = Buffer.concat([cipher.update(dekBuffer), cipher.final()]);
  const wrapTag = cipher.getAuthTag();

  return `v1:${wrapIv.toString('hex')}:${wrapTag.toString('hex')}:${encryptedDek.toString('hex')}`;
}

/**
 * Unwraps (decrypts and authenticates) a wrapped per-file Data Encryption Key (DEK).
 */
function unwrapDataEncryptionKey(wrappedKey, masterKeyBuffer) {
  if (!wrappedKey || typeof wrappedKey !== 'string') {
    throw new AppError('Missing wrapped encryption key metadata.', 422, 'WRAPPED_KEY_INVALID');
  }

  const parts = wrappedKey.split(':');
  if (parts.length !== 4 || parts[0] !== 'v1') {
    throw new AppError('Unsupported wrapped encryption key format.', 422, 'WRAPPED_KEY_INVALID');
  }

  const [, wrapIvHex, wrapTagHex, encryptedDekHex] = parts;
  const wrapIv = Buffer.from(wrapIvHex, 'hex');
  const wrapTag = Buffer.from(wrapTagHex, 'hex');
  const encryptedDek = Buffer.from(encryptedDekHex, 'hex');

  if (
    wrapIv.length !== IV_LENGTH_BYTES ||
    wrapTag.length !== AUTH_TAG_LENGTH_BYTES ||
    encryptedDek.length !== KEY_LENGTH_BYTES
  ) {
    throw new AppError('Corrupted wrapped encryption key metadata.', 422, 'WRAPPED_KEY_CORRUPTED');
  }

  try {
    const decipher = crypto.createDecipheriv(ALGORITHM, masterKeyBuffer, wrapIv, {
      authTagLength: AUTH_TAG_LENGTH_BYTES,
    });
    decipher.setAuthTag(wrapTag);
    const dek = Buffer.concat([decipher.update(encryptedDek), decipher.final()]);
    return dek;
  } catch {
    throw new AppError(
      'Failed to unwrap file encryption key. Master key mismatch or key metadata tampering detected.',
      422,
      'KEY_UNWRAP_FAILED'
    );
  }
}

/**
 * Encrypts a plaintext file buffer using AES-256-GCM with a freshly generated
 * per-file 256-bit Data Encryption Key (DEK) and 96-bit IV.
 */
function encryptBuffer(plaintextBuffer, masterKeyHex) {
  if (!Buffer.isBuffer(plaintextBuffer)) {
    throw new AppError('Plaintext payload must be a binary Buffer.', 400, 'INVALID_BUFFER');
  }

  const masterKey = getMasterKey(masterKeyHex);
  const dek = crypto.randomBytes(KEY_LENGTH_BYTES);
  const iv = crypto.randomBytes(IV_LENGTH_BYTES);

  try {
    const start = performance.now();
    const cipher = crypto.createCipheriv(ALGORITHM, dek, iv, {
      authTagLength: AUTH_TAG_LENGTH_BYTES,
    });

    const encryptedBuffer = Buffer.concat([cipher.update(plaintextBuffer), cipher.final()]);
    const authTag = cipher.getAuthTag();
    const wrappedKey = wrapDataEncryptionKey(dek, masterKey);
    const encryptionDurationMs = Number((performance.now() - start).toFixed(2));

    return {
      encryptedBuffer,
      ivHex: iv.toString('hex'),
      authTagHex: authTag.toString('hex'),
      wrappedKey,
      algorithm: 'AES-256-GCM',
      encryptionDurationMs,
    };
  } finally {
    // Scrub sensitive key material from memory after use
    dek.fill(0);
    masterKey.fill(0);
  }
}

/**
 * Decrypts an AES-256-GCM ciphertext buffer after unwrapping the DEK and verifying
 * the GCM authentication tag. Never returns partial plaintext if authentication fails.
 */
function decryptBuffer({ encryptedBuffer, ivHex, authTagHex, wrappedKey }, masterKeyHex) {
  if (!Buffer.isBuffer(encryptedBuffer) || encryptedBuffer.length === 0) {
    throw new AppError('Encrypted file buffer is missing or empty.', 422, 'ENCRYPTED_BUFFER_EMPTY');
  }

  if (typeof ivHex !== 'string' || typeof authTagHex !== 'string') {
    throw new AppError('Missing IV or authentication tag metadata.', 422, 'CRYPTO_METADATA_MISSING');
  }

  const iv = Buffer.from(ivHex, 'hex');
  const authTag = Buffer.from(authTagHex, 'hex');

  if (iv.length !== IV_LENGTH_BYTES || authTag.length !== AUTH_TAG_LENGTH_BYTES) {
    throw new AppError('Invalid IV or authentication tag length.', 422, 'CRYPTO_METADATA_INVALID');
  }

  const masterKey = getMasterKey(masterKeyHex);
  let dek = null;

  try {
    const start = performance.now();
    dek = unwrapDataEncryptionKey(wrappedKey, masterKey);

    const decipher = crypto.createDecipheriv(ALGORITHM, dek, iv, {
      authTagLength: AUTH_TAG_LENGTH_BYTES,
    });
    decipher.setAuthTag(authTag);

    // Hold decrypted chunks internally and only combine/return if decipher.final() succeeds
    const decryptedChunk = decipher.update(encryptedBuffer);
    const finalChunk = decipher.final();
    const decryptedBuffer = Buffer.concat([decryptedChunk, finalChunk]);
    const decryptionDurationMs = Number((performance.now() - start).toFixed(2));

    return {
      decryptedBuffer,
      decryptionDurationMs,
    };
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    throw new AppError(
      'AES-256-GCM authentication tag verification failed. File integrity check rejected corrupted or tampered data.',
      422,
      'AUTH_TAG_VERIFICATION_FAILED'
    );
  } finally {
    if (dek) dek.fill(0);
    masterKey.fill(0);
  }
}

module.exports = {
  encryptBuffer,
  decryptBuffer,
  getMasterKey,
  wrapDataEncryptionKey,
  unwrapDataEncryptionKey,
};

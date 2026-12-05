const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');

const {
  encryptBuffer,
  decryptBuffer,
  getMasterKey,
} = require('../services/cryptoService');

const TEST_MASTER_KEY = crypto.randomBytes(32).toString('hex');
const OTHER_MASTER_KEY = crypto.randomBytes(32).toString('hex');

test('encryptBuffer and decryptBuffer round-trip text and binary buffers accurately', () => {
  const plaintext = Buffer.from('CipherCloud AES-256-GCM confidential payload 🔐', 'utf8');
  const encrypted = encryptBuffer(plaintext, TEST_MASTER_KEY);

  assert.equal(encrypted.algorithm, 'AES-256-GCM');
  assert.equal(Buffer.from(encrypted.ivHex, 'hex').length, 12);
  assert.equal(Buffer.from(encrypted.authTagHex, 'hex').length, 16);
  assert.ok(encrypted.wrappedKey.startsWith('v1:'));
  assert.notEqual(encrypted.encryptedBuffer.toString('hex'), plaintext.toString('hex'));

  const decrypted = decryptBuffer(
    {
      encryptedBuffer: encrypted.encryptedBuffer,
      ivHex: encrypted.ivHex,
      authTagHex: encrypted.authTagHex,
      wrappedKey: encrypted.wrappedKey,
    },
    TEST_MASTER_KEY
  );

  assert.equal(Buffer.compare(decrypted.decryptedBuffer, plaintext), 0);
  assert.ok(decrypted.decryptionDurationMs >= 0);
});

test('encryptBuffer generates unique DEK, IV, and wrapped key per encryption', () => {
  const payload = Buffer.from('Identical content should produce different ciphertexts');
  const first = encryptBuffer(payload, TEST_MASTER_KEY);
  const second = encryptBuffer(payload, TEST_MASTER_KEY);

  assert.notEqual(first.ivHex, second.ivHex);
  assert.notEqual(first.wrappedKey, second.wrappedKey);
  assert.notEqual(first.authTagHex, second.authTagHex);
  assert.notEqual(
    first.encryptedBuffer.toString('hex'),
    second.encryptedBuffer.toString('hex')
  );
});

test('decryptBuffer rejects tampered ciphertext and never returns partial data', () => {
  const payload = Buffer.from('Sensitive financial statement 2026 - confidential');
  const encrypted = encryptBuffer(payload, TEST_MASTER_KEY);

  const tamperedBuffer = Buffer.from(encrypted.encryptedBuffer);
  tamperedBuffer[0] = tamperedBuffer[0] ^ 0xff;

  assert.throws(
    () =>
      decryptBuffer(
        {
          encryptedBuffer: tamperedBuffer,
          ivHex: encrypted.ivHex,
          authTagHex: encrypted.authTagHex,
          wrappedKey: encrypted.wrappedKey,
        },
        TEST_MASTER_KEY
      ),
    (err) => err.code === 'AUTH_TAG_VERIFICATION_FAILED' && err.statusCode === 422
  );
});

test('decryptBuffer rejects tampered authentication tag', () => {
  const payload = Buffer.from('Integrity protected buffer');
  const encrypted = encryptBuffer(payload, TEST_MASTER_KEY);

  const tamperedTag = Buffer.from(encrypted.authTagHex, 'hex');
  tamperedTag[0] = tamperedTag[0] ^ 0xff;

  assert.throws(
    () =>
      decryptBuffer(
        {
          encryptedBuffer: encrypted.encryptedBuffer,
          ivHex: encrypted.ivHex,
          authTagHex: tamperedTag.toString('hex'),
          wrappedKey: encrypted.wrappedKey,
        },
        TEST_MASTER_KEY
      ),
    (err) => err.code === 'AUTH_TAG_VERIFICATION_FAILED'
  );
});

test('decryptBuffer rejects wrong master key during DEK unwrapping', () => {
  const payload = Buffer.from('Key-wrapped secret');
  const encrypted = encryptBuffer(payload, TEST_MASTER_KEY);

  assert.throws(
    () =>
      decryptBuffer(
        {
          encryptedBuffer: encrypted.encryptedBuffer,
          ivHex: encrypted.ivHex,
          authTagHex: encrypted.authTagHex,
          wrappedKey: encrypted.wrappedKey,
        },
        OTHER_MASTER_KEY
      ),
    (err) => err.code === 'KEY_UNWRAP_FAILED'
  );
});

test('getMasterKey validates 64-char hex format', () => {
  assert.throws(() => getMasterKey(''), (err) => err.code === 'MASTER_KEY_MISSING');
  assert.throws(() => getMasterKey('short-key'), (err) => err.code === 'MASTER_KEY_INVALID');
  assert.equal(getMasterKey(TEST_MASTER_KEY).length, 32);
});

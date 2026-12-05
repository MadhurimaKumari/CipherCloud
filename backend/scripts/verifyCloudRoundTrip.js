/**
 * Live end-to-end verification script for CipherCloud + Supabase integration.
 * Requires the backend server to be running with valid Supabase credentials in backend/.env.
 *
 * Usage: node scripts/verifyCloudRoundTrip.js [baseUrl]
 */
const assert = require('node:assert/strict');
const crypto = require('node:crypto');

const BASE_URL = (process.argv[2] || 'http://127.0.0.1:5000').replace(/\/+$/, '');

async function run() {
  console.log(`Verifying CipherCloud live API & Supabase round trip at ${BASE_URL}...\n`);

  // 1. Health check
  const healthRes = await fetch(`${BASE_URL}/api/health`);
  const health = await healthRes.json();
  console.log('1. GET /api/health ->', healthRes.status, health.status, health.checks);
  assert.equal(healthRes.status, 200, `Expected healthy 200, got ${healthRes.status}: ${JSON.stringify(health)}`);
  assert.equal(health.checks.supabaseDatabase, 'connected');

  // 2. Upload & Encrypt
  const originalContent = `CipherCloud live Supabase verification payload\nTimestamp: ${new Date().toISOString()}\nNonce: ${crypto.randomBytes(16).toString('hex')}\n`;
  const originalBuffer = Buffer.from(originalContent, 'utf8');
  const testFilename = `ciphercloud-verify-${Date.now()}.txt`;

  const form = new FormData();
  form.append('file', new Blob([originalBuffer], { type: 'text/plain' }), testFilename);

  const uploadRes = await fetch(`${BASE_URL}/api/files/upload`, {
    method: 'POST',
    body: form,
  });
  const uploadJson = await uploadRes.json();
  console.log('2. POST /api/files/upload ->', uploadRes.status, uploadJson.success ? uploadJson.data.id : uploadJson);
  assert.equal(uploadRes.status, 201, `Upload failed: ${JSON.stringify(uploadJson)}`);
  const fileId = uploadJson.data.id;
  assert.equal(uploadJson.data.wrapped_key, undefined, 'wrapped_key must NEVER be exposed');

  // 3. List files
  const listRes = await fetch(`${BASE_URL}/api/files?search=${encodeURIComponent(testFilename)}`);
  const listJson = await listRes.json();
  console.log('3. GET /api/files ->', listRes.status, `matched=${listJson.data.length}`);
  assert.equal(listRes.status, 200);
  assert.ok(listJson.data.some((f) => f.id === fileId));

  // 4. Get file metadata by ID
  const metaRes = await fetch(`${BASE_URL}/api/files/${fileId}`);
  const metaJson = await metaRes.json();
  console.log('4. GET /api/files/:id ->', metaRes.status, metaJson.data.algorithm, metaJson.data.encrypted_path);
  assert.equal(metaRes.status, 200);
  assert.equal(metaJson.data.wrapped_key, undefined, 'wrapped_key must NEVER be exposed');
  assert.equal(metaJson.data.key_wrapped, true);

  // 5. Decrypt & verify exact byte-for-byte match
  const decryptRes = await fetch(`${BASE_URL}/api/files/${fileId}/decrypt`, { method: 'POST' });
  const decryptedArrayBuf = await decryptRes.arrayBuffer();
  const decryptedBuffer = Buffer.from(decryptedArrayBuf);
  console.log(
    '5. POST /api/files/:id/decrypt ->',
    decryptRes.status,
    `verified=${decryptRes.headers.get('x-auth-tag-verified')}`,
    `duration=${decryptRes.headers.get('x-decryption-duration-ms')}ms`
  );
  assert.equal(decryptRes.status, 200);
  assert.equal(decryptRes.headers.get('x-auth-tag-verified'), 'true');
  assert.equal(Buffer.compare(decryptedBuffer, originalBuffer), 0, 'Decrypted bytes did not match original!');

  // 6. Activities log check
  const actRes = await fetch(`${BASE_URL}/api/activities?search=${encodeURIComponent(testFilename)}`);
  const actJson = await actRes.json();
  console.log('6. GET /api/activities ->', actRes.status, `entries=${actJson.data.length}`);
  assert.equal(actRes.status, 200);
  const ops = new Set(actJson.data.map((a) => a.operation_type));
  assert.ok(ops.has('UPLOAD') && ops.has('ENCRYPT') && ops.has('DECRYPT'));

  // 7. Dashboard stats check
  const statsRes = await fetch(`${BASE_URL}/api/dashboard/stats`);
  const statsJson = await statsRes.json();
  console.log('7. GET /api/dashboard/stats ->', statsRes.status, `files=${statsJson.data.totalUploadedFiles}`);
  assert.equal(statsRes.status, 200);

  // 8. Delete test file from Supabase Storage & PostgreSQL
  const delRes = await fetch(`${BASE_URL}/api/files/${fileId}`, { method: 'DELETE' });
  const delJson = await delRes.json();
  console.log('8. DELETE /api/files/:id ->', delRes.status, delJson.message);
  assert.equal(delRes.status, 200);

  // Confirm 404 after deletion
  const confirmGoneRes = await fetch(`${BASE_URL}/api/files/${fileId}`);
  console.log('9. Confirm deleted (GET /api/files/:id) ->', confirmGoneRes.status);
  assert.equal(confirmGoneRes.status, 404);

  console.log('\nALL LIVE SUPABASE CLOUD OPERATIONS & CRYPTO ROUND-TRIP CHECKS PASSED!');
}

run().catch((err) => {
  console.error('\nVerification failed:', err.message);
  process.exit(1);
});

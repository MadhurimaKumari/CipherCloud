const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');

const app = require('../app');

let server;
let baseUrl;

test.before(async () => {
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  baseUrl = `http://127.0.0.1:${address.port}`;
});

test.after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('GET / returns API metadata', async () => {
  const res = await fetch(`${baseUrl}/`);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.service, 'CipherCloud Backend API');
  assert.equal(body.status, 'running');
});

test('GET /api/health returns structured status payload', async () => {
  const res = await fetch(`${baseUrl}/api/health`);
  assert.ok([200, 503].includes(res.status));
  const body = await res.json();
  assert.equal(body.service, 'CipherCloud API');
  assert.ok(body.checks);
  assert.equal(body.checks.api, 'up');
});

test('GET /api/nonexistent returns 404 JSON error', async () => {
  const res = await fetch(`${baseUrl}/api/nonexistent`);
  assert.equal(res.status, 404);
  const body = await res.json();
  assert.equal(body.success, false);
  assert.equal(body.error.code, 'ROUTE_NOT_FOUND');
});

test('UUID validation rejects malformed file IDs across endpoints', async () => {
  for (const [method, endpoint] of [
    ['GET', '/api/files/not-a-uuid'],
    ['POST', '/api/files/not-a-uuid/decrypt'],
    ['DELETE', '/api/files/not-a-uuid'],
  ]) {
    const res = await fetch(`${baseUrl}${endpoint}`, { method });
    assert.equal(res.status, 400);
    const body = await res.json();
    assert.equal(body.success, false);
    assert.equal(body.error.code, 'INVALID_ID');
  }
});

test('POST /api/files/upload rejects missing file', async () => {
  const form = new FormData();
  const res = await fetch(`${baseUrl}/api/files/upload`, {
    method: 'POST',
    body: form,
  });
  assert.equal(res.status, 400);
  const body = await res.json();
  assert.equal(body.success, false);
  assert.equal(body.error.code, 'FILE_REQUIRED');
});

test('POST /api/files/upload rejects unsupported file extension', async () => {
  const form = new FormData();
  const blob = new Blob(['MZ executable bytes'], { type: 'application/x-msdownload' });
  form.append('file', blob, 'malware.exe');

  const res = await fetch(`${baseUrl}/api/files/upload`, {
    method: 'POST',
    body: form,
  });

  assert.equal(res.status, 400);
  const body = await res.json();
  assert.equal(body.success, false);
  assert.equal(body.error.code, 'UNSUPPORTED_FILE_TYPE');
});

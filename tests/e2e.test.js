import assert from 'node:assert/strict';
import test, { after, before } from 'node:test';
import { spawn } from 'node:child_process';
import mongoose from 'mongoose';

import User from '../models/User.js';
import { totpCode } from '../security.js';

const port = 13001;
const origin = `http://127.0.0.1:${port}`;
let server;
let adminCookie;
let adminCsrf;
let userCookie;
let userCsrf;
let clinicId;
let locumId;

const request = async (path, { cookie, csrf, ...options } = {}) => {
  const headers = { ...options.headers };
  if (options.body) headers['Content-Type'] = 'application/json';
  if (cookie) headers.Cookie = cookie;
  if (csrf) headers['X-CSRF-Token'] = csrf;
  const response = await fetch(`${origin}${path}`, { ...options, headers });
  const data = response.status === 204 ? {} : await response.json();
  return { response, data, cookie: response.headers.getSetCookie?.()[0]?.split(';')[0] };
};

const login = async (email, password) => {
  const result = await request('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) });
  assert.equal(result.response.status, 200);
  assert.ok(result.data.user);
  return { cookie: result.cookie, csrf: result.data.user.csrfToken };
};

before(async () => {
  process.env.MONGODB_URI = process.env.E2E_MONGODB_URI;
  await mongoose.connect(process.env.E2E_MONGODB_URI);
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  server = spawn(process.execPath, ['server.js'], {
    env: { ...process.env, PORT: String(port), PUBLIC_URL: origin, APP_URL: origin, EMAIL_API_URL: '', EMAIL_API_TOKEN: '', OTP_PEPPER: '' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('Server E2E tidak bermula.')), 15_000);
    server.stdout.on('data', (chunk) => {
      if (chunk.toString().includes('klini listening')) { clearTimeout(timeout); resolve(); }
    });
    server.stderr.on('data', (chunk) => reject(new Error(chunk.toString())));
    server.on('exit', (code) => reject(new Error(`Server E2E berhenti: ${code}`)));
  });
});

after(async () => {
  server?.kill('SIGTERM');
  await mongoose.connect(process.env.E2E_MONGODB_URI);
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

test('password-only fallback supports registration, approval, and secure sessions', async () => {
  const adminRegister = await request('/api/auth/register', { method: 'POST', body: JSON.stringify({ name: 'Admin Test', email: 'admin@example.com', password: 'admin-password-123' }) });
  assert.equal(adminRegister.response.status, 201);
  assert.equal(adminRegister.data.verifyEmail, false);
  const userRegister = await request('/api/auth/register', { method: 'POST', body: JSON.stringify({ name: 'User Test', email: 'user@example.com', password: 'user-password-123' }) });
  assert.equal(userRegister.response.status, 201);
  assert.equal(userRegister.data.verifyEmail, false);

  await mongoose.connect(process.env.E2E_MONGODB_URI);
  await User.updateOne({ email: 'admin@example.com' }, { role: 'admin', status: 'approved' });
  await mongoose.disconnect();

  ({ cookie: adminCookie, csrf: adminCsrf } = await login('admin@example.com', 'admin-password-123'));
  const users = await request('/api/admin/users', { cookie: adminCookie });
  assert.equal(users.response.status, 200);
  const target = users.data.users.find((user) => user.email === 'user@example.com');
  const rejectedCsrf = await request(`/api/admin/users/${target._id}`, { cookie: adminCookie, method: 'PATCH', body: JSON.stringify({ status: 'approved' }) });
  assert.equal(rejectedCsrf.response.status, 403);
  const approved = await request(`/api/admin/users/${target._id}`, { cookie: adminCookie, csrf: adminCsrf, method: 'PATCH', body: JSON.stringify({ status: 'approved' }) });
  assert.equal(approved.response.status, 200);

  ({ cookie: userCookie, csrf: userCsrf } = await login('user@example.com', 'user-password-123'));
  const session = await request('/api/auth/session', { cookie: userCookie });
  assert.equal(session.response.status, 200);
  assert.equal(session.data.user.email, 'user@example.com');
});

test('clinic, locum, and appointment data stay scoped', async () => {
  const clinic = await request('/api/clinics', { cookie: adminCookie, csrf: adminCsrf, method: 'POST', body: JSON.stringify({ name: 'Klinik Aman', city: 'Kuantan', state: 'Pahang' }) });
  assert.equal(clinic.response.status, 201);
  clinicId = clinic.data.clinic._id;

  const blocked = await request(`/api/clinics/${clinicId}/appointments`, { cookie: userCookie });
  assert.equal(blocked.response.status, 403);

  const locum = await request(`/api/clinics/${clinicId}/locums`, { cookie: adminCookie, csrf: adminCsrf, method: 'POST', body: JSON.stringify({ title: 'Locum Sabtu', startsAt: '2030-01-01T08:00:00.000Z', endsAt: '2030-01-01T12:00:00.000Z', rate: 50, notes: 'Empat jam' }) });
  assert.equal(locum.response.status, 201);
  locumId = locum.data.locum._id;

  const applied = await request(`/api/locums/${locumId}/apply`, { cookie: userCookie, csrf: userCsrf, method: 'POST' });
  assert.equal(applied.response.status, 201);
  const duplicate = await request(`/api/locums/${locumId}/apply`, { cookie: userCookie, csrf: userCsrf, method: 'POST' });
  assert.equal(duplicate.response.status, 404);

  const appointment = await request(`/api/clinics/${clinicId}/appointments`, { cookie: adminCookie, csrf: adminCsrf, method: 'POST', body: JSON.stringify({ patientName: 'Pesakit Ujian', patientPhone: '0123456789', startsAt: '2030-01-02T08:00:00.000Z', reason: 'Pemeriksaan' }) });
  assert.equal(appointment.response.status, 201);
  const updated = await request(`/api/clinics/${clinicId}/appointments/${appointment.data.appointment._id}`, { cookie: adminCookie, csrf: adminCsrf, method: 'PATCH', body: JSON.stringify({ status: 'confirmed' }) });
  assert.equal(updated.response.status, 200);
  assert.equal(updated.data.appointment.status, 'confirmed');
});

test('TOTP cannot be overwritten after activation and remains usable without email provider', async () => {
  const setupRequests = await Promise.all([
    request('/api/auth/totp/setup', { cookie: userCookie, csrf: userCsrf, method: 'POST' }),
    request('/api/auth/totp/setup', { cookie: userCookie, csrf: userCsrf, method: 'POST' }),
  ]);
  assert.deepEqual(setupRequests.map(({ response }) => response.status), [200, 200]);
  assert.equal(setupRequests[0].data.secret, setupRequests[1].data.secret);
  const setup = setupRequests[0];
  const repeatedSetup = await request('/api/auth/totp/setup', { cookie: userCookie, csrf: userCsrf, method: 'POST' });
  assert.equal(repeatedSetup.data.secret, setup.data.secret);
  const enabled = await request('/api/auth/totp/enable', { cookie: userCookie, csrf: userCsrf, method: 'POST', body: JSON.stringify({ code: totpCode(setup.data.secret) }) });
  assert.equal(enabled.response.status, 200);
  const reset = await request('/api/auth/totp/setup', { cookie: userCookie, csrf: userCsrf, method: 'POST' });
  assert.equal(reset.response.status, 409);

  const challenge = await request('/api/auth/login', { method: 'POST', body: JSON.stringify({ email: 'user@example.com', password: 'user-password-123' }) });
  assert.equal(challenge.response.status, 200);
  assert.equal(challenge.data.method, 'totp');
  const verified = await request('/api/auth/verify-login', { method: 'POST', body: JSON.stringify({ challenge: challenge.data.challenge, code: totpCode(setup.data.secret) }) });
  assert.equal(verified.response.status, 200);
  assert.ok(verified.cookie);
  const replay = await request('/api/auth/verify-login', { method: 'POST', body: JSON.stringify({ challenge: challenge.data.challenge, code: totpCode(setup.data.secret) }) });
  assert.equal(replay.response.status, 401);
  const secondChallenge = await request('/api/auth/login', { method: 'POST', body: JSON.stringify({ email: 'user@example.com', password: 'user-password-123' }) });
  const sameStepReplay = await request('/api/auth/verify-login', { method: 'POST', body: JSON.stringify({ challenge: secondChallenge.data.challenge, code: totpCode(setup.data.secret) }) });
  assert.equal(sameStepReplay.response.status, 401);

  await mongoose.connect(process.env.E2E_MONGODB_URI);
  await User.updateOne({ email: 'user@example.com' }, { $unset: { lastTotpCounter: 1 } });
  await mongoose.disconnect();
  const concurrentChallenge = await request('/api/auth/login', { method: 'POST', body: JSON.stringify({ email: 'user@example.com', password: 'user-password-123' }) });
  const payload = { method: 'POST', body: JSON.stringify({ challenge: concurrentChallenge.data.challenge, code: totpCode(setup.data.secret) }) };
  const concurrent = await Promise.all([request('/api/auth/verify-login', payload), request('/api/auth/verify-login', payload)]);
  assert.deepEqual(concurrent.map(({ response }) => response.status).sort(), [200, 401]);

  await mongoose.connect(process.env.E2E_MONGODB_URI);
  await User.updateOne({ email: 'user@example.com' }, { lastTotpCounter: Math.floor(Date.now() / 30_000) + 1 });
  await mongoose.disconnect();
  const olderChallenge = await request('/api/auth/login', { method: 'POST', headers: { 'X-Forwarded-For': '198.51.100.10' }, body: JSON.stringify({ email: 'user@example.com', password: 'user-password-123' }) });
  const olderWindow = await request('/api/auth/verify-login', { method: 'POST', headers: { 'X-Forwarded-For': '198.51.100.11' }, body: JSON.stringify({ challenge: olderChallenge.data.challenge, code: totpCode(setup.data.secret) }) });
  assert.equal(olderWindow.response.status, 401);
});

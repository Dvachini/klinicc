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
  const blockedEmr = await request(`/api/clinics/${clinicId}/emr/patients`, { cookie: userCookie });
  assert.equal(blockedEmr.response.status, 403);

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

  const patient = await request(`/api/clinics/${clinicId}/emr/patients`, { cookie: adminCookie, csrf: adminCsrf, method: 'POST', body: JSON.stringify({ name: 'Pesakit EMR', phone: '01122334455', dateOfBirth: '1990-01-02', allergies: 'Penicillin' }) });
  assert.equal(patient.response.status, 201);
  const patientId = patient.data.patient._id;
  const invalidDob = await request(`/api/clinics/${clinicId}/emr/patients`, { cookie: adminCookie, csrf: adminCsrf, method: 'POST', body: JSON.stringify({ name: 'Tarikh Salah', phone: '01122334455', dateOfBirth: '2023-02-31' }) });
  assert.equal(invalidDob.response.status, 400);
  const malformedJson = await request(`/api/clinics/${clinicId}/emr/patients`, { cookie: adminCookie, csrf: adminCsrf, method: 'POST', body: '{' });
  assert.equal(malformedJson.response.status, 400);
  assert.equal(malformedJson.data.msg, 'JSON tidak sah.');
  const oversized = await request(`/api/clinics/${clinicId}/emr/patients`, { cookie: adminCookie, csrf: adminCsrf, method: 'POST', body: JSON.stringify({ name: 'x'.repeat(523_000) }) });
  assert.equal(oversized.response.status, 413);
  assert.equal(oversized.data.msg, 'Permintaan terlalu besar.');
  const rejectedPatientCsrf = await request(`/api/clinics/${clinicId}/emr/patients`, { cookie: adminCookie, method: 'POST', body: JSON.stringify({ name: 'Pesakit Tanpa CSRF', phone: '01122334455' }) });
  assert.equal(rejectedPatientCsrf.response.status, 403);
  const patientList = await request(`/api/clinics/${clinicId}/emr/patients?q=Pesakit%20EMR`, { cookie: adminCookie });
  assert.equal(patientList.response.status, 200);
  assert.equal(patientList.data.patients[0]._id, patientId);
  assert.deepEqual(Object.keys(patientList.data.patients[0]).sort(), ['_id', 'medicalRecordNumber', 'name', 'phone']);
  assert.equal(patientList.response.headers.get('cache-control'), 'no-store');
  const escapedSearch = await request(`/api/clinics/${clinicId}/emr/patients?q=${encodeURIComponent('[')}`, { cookie: adminCookie });
  assert.equal(escapedSearch.response.status, 200);

  const malformedChart = await request(`/api/clinics/${clinicId}/emr/patients/${patientId}/chart`, { cookie: adminCookie, csrf: adminCsrf, method: 'PUT', body: JSON.stringify({ teeth: [null] }) });
  assert.equal(malformedChart.response.status, 400);
  const chart = await request(`/api/clinics/${clinicId}/emr/patients/${patientId}/chart`, { cookie: adminCookie, csrf: adminCsrf, method: 'PUT', body: JSON.stringify({ teeth: [{ tooth: '36', status: 'caries', surfaces: ['O'], note: 'Caries occlusal' }] }) });
  assert.equal(chart.response.status, 200);
  assert.equal(chart.data.chart.teeth[0].status, 'caries');
  const note = await request(`/api/clinics/${clinicId}/emr/patients/${patientId}/notes`, { cookie: adminCookie, csrf: adminCsrf, method: 'POST', body: JSON.stringify({ assessment: 'Karies gigi 36', plan: 'Restorasi komposit' }) });
  assert.equal(note.response.status, 201);
  const payment = await request(`/api/clinics/${clinicId}/emr/patients/${patientId}/payments`, { cookie: adminCookie, csrf: adminCsrf, method: 'POST', body: JSON.stringify({ amount: 50, method: 'cash', description: 'Deposit' }) });
  assert.equal(payment.response.status, 201);
  const booleanPayment = await request(`/api/clinics/${clinicId}/emr/patients/${patientId}/payments`, { cookie: adminCookie, csrf: adminCsrf, method: 'POST', body: JSON.stringify({ amount: true, method: 'cash' }) });
  assert.equal(booleanPayment.response.status, 400);
  const cardPayment = await request(`/api/clinics/${clinicId}/emr/patients/${patientId}/payments`, { cookie: adminCookie, csrf: adminCsrf, method: 'POST', body: JSON.stringify({ amount: 10, method: 'card', description: 'Visa 4111 1111 1111 1111' }) });
  assert.equal(cardPayment.response.status, 400);
  const dottedCard = await request(`/api/clinics/${clinicId}/emr/patients/${patientId}/payments`, { cookie: adminCookie, csrf: adminCsrf, method: 'POST', body: JSON.stringify({ amount: 10, method: 'card', description: 'Visa 4111.1111.1111.1111' }) });
  assert.equal(dottedCard.response.status, 400);
  const cvvPayment = await request(`/api/clinics/${clinicId}/emr/patients/${patientId}/payments`, { cookie: adminCookie, csrf: adminCsrf, method: 'POST', body: JSON.stringify({ amount: 10, method: 'card', reference: 'CVV is 123' }) });
  assert.equal(cvvPayment.response.status, 400);
  const editNote = await request(`/api/clinics/${clinicId}/emr/patients/${patientId}/notes/${note.data.note._id}`, { cookie: adminCookie, csrf: adminCsrf, method: 'PATCH', body: JSON.stringify({ assessment: 'Changed' }) });
  assert.equal(editNote.response.status, 404);
  const record = await request(`/api/clinics/${clinicId}/emr/patients/${patientId}`, { cookie: adminCookie });
  assert.equal(record.response.status, 200);
  assert.equal(record.data.notes.length, 1);
  assert.equal(record.data.paidTotal, 50);
});

test('AI ops drafts stay clinic scoped, need approval, and dedupe runs', async () => {
  const blocked = await request(`/api/clinics/${clinicId}/ops/drafts`, { cookie: userCookie });
  assert.equal(blocked.response.status, 403);
  const noCsrf = await request(`/api/clinics/${clinicId}/ops/context`, { cookie: adminCookie, method: 'PUT', body: JSON.stringify({}) });
  assert.equal(noCsrf.response.status, 403);
  const badContext = await request(`/api/clinics/${clinicId}/ops/context`, { cookie: adminCookie, csrf: adminCsrf, method: 'PUT', body: JSON.stringify({ slotTimes: ['99:99'] }) });
  assert.equal(badContext.response.status, 400);
  const context = await request(`/api/clinics/${clinicId}/ops/context`, { cookie: adminCookie, csrf: adminCsrf, method: 'PUT', body: JSON.stringify({ signOff: 'Terima kasih, Klinik Aman', hours: '9am–5pm', prices: [{ item: 'Scaling', price: '80' }], slotTimes: ['09:00', '10:00'], workDays: [0, 1, 2, 3, 4, 5, 6] }) });
  assert.equal(context.response.status, 200);
  assert.equal(context.data.context.prices[0].priceCents, 8000);

  const reply = await request(`/api/clinics/${clinicId}/ops/drafts/reply`, { cookie: adminCookie, csrf: adminCsrf, method: 'POST', body: JSON.stringify({ message: 'Berapa harga scaling? gigi bengkak', patientName: 'Puan Aina', phone: '0123456789' }) });
  assert.equal(reply.response.status, 201);
  assert.match(reply.data.draft.body, /RM80\.00/);
  assert.ok(reply.data.draft.flags.some((flag) => flag.includes('bengkak')));
  assert.ok(reply.data.draft.waUrl.startsWith('https://wa.me/60123456789?text='));
  const draftId = reply.data.draft._id;
  const skipApproval = await request(`/api/clinics/${clinicId}/ops/drafts/${draftId}`, { cookie: adminCookie, csrf: adminCsrf, method: 'PATCH', body: JSON.stringify({ status: 'sent' }) });
  assert.equal(skipApproval.response.status, 400);
  const approved = await request(`/api/clinics/${clinicId}/ops/drafts/${draftId}`, { cookie: adminCookie, csrf: adminCsrf, method: 'PATCH', body: JSON.stringify({ status: 'approved', body: 'Salam Puan Aina, scaling RM80.00. Doktor akan semak bengkak.' }) });
  assert.equal(approved.response.status, 200);
  assert.ok(approved.data.draft.reviewedBy);
  const lockedBody = await request(`/api/clinics/${clinicId}/ops/drafts/${draftId}`, { cookie: adminCookie, csrf: adminCsrf, method: 'PATCH', body: JSON.stringify({ body: 'ubah lepas lulus' }) });
  assert.equal(lockedBody.response.status, 400);
  const sent = await request(`/api/clinics/${clinicId}/ops/drafts/${draftId}`, { cookie: adminCookie, csrf: adminCsrf, method: 'PATCH', body: JSON.stringify({ status: 'sent' }) });
  assert.equal(sent.data.draft.status, 'sent');
  const sentList = await request(`/api/clinics/${clinicId}/ops/drafts?status=sent`, { cookie: adminCookie });
  assert.equal(sentList.data.drafts.length, 1);
  assert.equal(sentList.response.headers.get('cache-control'), 'no-store');

  const oldVisit = await request(`/api/clinics/${clinicId}/appointments`, { cookie: adminCookie, csrf: adminCsrf, method: 'POST', body: JSON.stringify({ patientName: 'Pesakit EMR', patientPhone: '01122334455', startsAt: new Date(Date.now() - 200 * 86_400_000).toISOString() }) });
  await request(`/api/clinics/${clinicId}/appointments/${oldVisit.data.appointment._id}`, { cookie: adminCookie, csrf: adminCsrf, method: 'PATCH', body: JSON.stringify({ status: 'completed' }) });
  const recall = await request(`/api/clinics/${clinicId}/ops/runs/recall`, { cookie: adminCookie, csrf: adminCsrf, method: 'POST' });
  assert.equal(recall.response.status, 201);
  assert.equal(recall.data.run.handled, 1);
  assert.equal(recall.data.drafts[0].patientName, 'Pesakit EMR');
  const recallAgain = await request(`/api/clinics/${clinicId}/ops/runs/recall`, { cookie: adminCookie, csrf: adminCsrf, method: 'POST' });
  assert.equal(recallAgain.data.run.handled, 0);

  await request(`/api/clinics/${clinicId}/appointments`, { cookie: adminCookie, csrf: adminCsrf, method: 'POST', body: JSON.stringify({ patientName: 'Adik Baru', patientPhone: '0191112222', startsAt: new Date(Date.now() + 2 * 86_400_000).toISOString() }) });
  const firstVisit = await request(`/api/clinics/${clinicId}/ops/runs/first-visit`, { cookie: adminCookie, csrf: adminCsrf, method: 'POST' });
  assert.equal(firstVisit.response.status, 201);
  assert.equal(firstVisit.data.drafts.length, 1);
  assert.equal(firstVisit.data.drafts[0].patientName, 'Adik Baru');

  const runs = await request(`/api/clinics/${clinicId}/ops/runs`, { cookie: adminCookie });
  assert.equal(runs.data.runs.length, 4);
  const otherClinic = await request('/api/clinics', { cookie: adminCookie, csrf: adminCsrf, method: 'POST', body: JSON.stringify({ name: 'Klinik Lain', city: 'Kuantan', state: 'Pahang' }) });
  const crossClinic = await request(`/api/clinics/${otherClinic.data.clinic._id}/ops/drafts/${draftId}`, { cookie: adminCookie, csrf: adminCsrf, method: 'PATCH', body: JSON.stringify({ status: 'rejected' }) });
  assert.equal(crossClinic.response.status, 404);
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

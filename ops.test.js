import assert from 'node:assert/strict';
import test from 'node:test';

import { buildFirstVisitDrafts, buildRecallDrafts, buildReplyDraft, cleanDraftUpdate, cleanOpsContext, cleanReplyInput, escalationFlags, freeSlots, normalizePhone, unknownAmounts, waLink } from './ops.js';

// Isnin 1 Dis 2026, 9 pagi waktu Malaysia
const now = new Date('2026-12-01T01:00:00.000Z');
const context = cleanOpsContext({
  signOff: 'Terima kasih 😊\nKlinik Senyum',
  hours: 'Isn–Sab 9am–5pm',
  prices: [{ item: 'Scaling', price: '80' }, { item: 'Tampalan gigi', price: 120.5 }],
  slotTimes: ['15:00', '14:00', '16:00'],
  workDays: [1, 2, 3, 4, 5, 6],
  escalateKeywords: ['gusi'],
});

test('context validation trims, sorts slots, and rejects bad values', () => {
  assert.deepEqual(context.slotTimes, ['14:00', '15:00', '16:00']);
  assert.deepEqual(context.prices[1], { item: 'Tampalan gigi', priceCents: 12050 });
  assert.equal(cleanOpsContext({}).prices.length, 0);
  assert.throws(() => cleanOpsContext({ slotTimes: ['25:00'] }), /HH:MM/);
  assert.throws(() => cleanOpsContext({ prices: [{ item: 'X ray', price: '-1' }] }), /Harga/);
  assert.throws(() => cleanOpsContext({ workDays: [7] }), /Hari/);
  assert.throws(() => cleanOpsContext({ firstVisitStoryUrl: 'javascript:alert(1)' }), /https/);
  assert.throws(() => cleanOpsContext({ examples: ['a', 'b', 'c', 'd'] }), /Contoh/);
});

test('phone normalises to Malaysian wa.me link', () => {
  assert.equal(normalizePhone('012-345 6789'), '60123456789');
  assert.equal(normalizePhone('+60 12 345 6789'), '60123456789');
  assert.ok(waLink('0123456789', 'Salam & hai').endsWith('?text=Salam%20%26%20hai'));
});

test('free slots skip taken times and give consecutive runs for siblings', () => {
  const taken = [{ startsAt: '2026-12-02T06:00:00.000Z', status: 'confirmed' }]; // Rabu 2pm MY
  const single = freeSlots(taken, context, now, 1);
  assert.equal(single.length, 3);
  assert.equal(single[0][0].toISOString(), '2026-12-02T07:00:00.000Z'); // Rabu 3pm
  const siblings = freeSlots(taken, context, now, 2);
  assert.equal(siblings[0].length, 2);
  assert.deepEqual(siblings[0].map((date) => date.toISOString()), ['2026-12-02T07:00:00.000Z', '2026-12-02T08:00:00.000Z']);
  assert.deepEqual(freeSlots([], { slotTimes: [], workDays: [] }, now), []);
  const sundayOff = freeSlots([], { slotTimes: ['09:00'], workDays: [0] }, now, 1, 1);
  assert.equal(sundayOff[0][0].toISOString(), '2026-12-06T01:00:00.000Z'); // Ahad
});

test('recall groups siblings by phone and skips recent or booked patients', () => {
  const patients = [
    { name: 'Haura', phone: '0123456789', dateOfBirth: '2018-03-01' },
    { name: 'Hasif', phone: '012-3456789', dateOfBirth: '2020-05-01' },
    { name: 'Baru Datang', phone: '0199999999' },
    { name: 'Ada Temujanji', phone: '0188888888' },
  ];
  const appointments = [
    { patientName: 'Haura', patientPhone: '0123456789', startsAt: '2026-04-01T02:00:00.000Z', status: 'completed' },
    { patientName: 'hasif', patientPhone: '0123456789', startsAt: '2026-03-01T02:00:00.000Z', status: 'completed' },
    { patientName: 'Baru Datang', patientPhone: '0199999999', startsAt: '2026-10-01T02:00:00.000Z', status: 'completed' },
    { patientName: 'Ada Temujanji', patientPhone: '0188888888', startsAt: '2026-01-01T02:00:00.000Z', status: 'completed' },
    { patientName: 'Ada Temujanji', patientPhone: '0188888888', startsAt: '2026-12-10T02:00:00.000Z', status: 'confirmed' },
  ];
  const { drafts, skipped } = buildRecallDrafts({ patients, appointments, context, clinicName: 'Klinik Senyum', now });
  assert.equal(drafts.length, 1);
  assert.equal(skipped, 2);
  assert.equal(drafts[0].patientName, 'Haura, Hasif');
  assert.equal(drafts[0].sourceKey, 'recall:60123456789:2026-12');
  assert.match(drafts[0].body, /anak Haura, Hasif/);
  assert.match(drafts[0].body, /berturut untuk adik-beradik/);
  assert.match(drafts[0].body, /Klinik Senyum$/);
});

test('first visit drafts only new patients and flags children without picture story', () => {
  const patients = [{ name: 'Adik Baru', phone: '0111111111', dateOfBirth: '2021-01-01' }];
  const appointments = [
    { _id: 'a1', patientName: 'Adik Baru', patientPhone: '0111111111', startsAt: '2026-12-03T02:00:00.000Z', status: 'requested' },
    { _id: 'a2', patientName: 'Lama', patientPhone: '0122222222', startsAt: '2026-12-03T03:00:00.000Z', status: 'confirmed' },
    { _id: 'a3', patientName: 'Lama', patientPhone: '0122222222', startsAt: '2026-01-03T03:00:00.000Z', status: 'completed' },
    { _id: 'a4', patientName: 'Jauh', patientPhone: '0133333333', startsAt: '2026-12-30T03:00:00.000Z', status: 'confirmed' },
  ];
  const { drafts, skipped } = buildFirstVisitDrafts({ patients, appointments, context, clinicName: 'Klinik Senyum', now });
  assert.equal(drafts.length, 1);
  assert.equal(skipped, 1);
  assert.equal(drafts[0].sourceKey, 'first-visit:a1');
  assert.equal(drafts[0].flags.length, 2);
  const withStory = buildFirstVisitDrafts({ patients, appointments, context: { ...context, firstVisitStoryUrl: 'https://example.com/cerita' }, clinicName: 'Klinik Senyum', now });
  assert.match(withStory.drafts[0].body, /cerita bergambar/);
});

test('reply drafts quote only listed prices and flag escalation', () => {
  const input = cleanReplyInput({ message: 'Berapa harga scaling? Anak saya bengkak gusi', patientName: 'Puan Aina', phone: '0123456789' });
  const draft = buildReplyDraft({ input, appointments: [], context, clinicName: 'Klinik Senyum', now });
  assert.match(draft.body, /Scaling: RM80\.00/);
  assert.match(draft.body, /Slot terdekat/);
  assert.ok(draft.flags.some((flag) => flag.includes('bengkak')));
  assert.ok(draft.flags.some((flag) => flag.includes('gusi')));
  const unknown = buildReplyDraft({ input: cleanReplyInput({ message: 'Berapa caj braces?' }), appointments: [], context, clinicName: 'Klinik Senyum', now });
  assert.ok(unknown.flags.some((flag) => flag.includes('harga yang tiada')));
  const missed = buildReplyDraft({ input: cleanReplyInput({ kind: 'missed-call', phone: '0123456789' }), appointments: [], context, clinicName: 'Klinik Senyum', now });
  assert.match(missed.body, /terlepas panggilan/);
  assert.throws(() => cleanReplyInput({ kind: 'missed-call' }), /Telefon/);
  assert.throws(() => cleanReplyInput({ kind: 'sms', message: 'hai' }), /Jenis/);
  assert.deepEqual(escalationFlags('ok terima kasih', context), []);
});

test('llm output check catches invented ringgit amounts', () => {
  assert.deepEqual(unknownAmounts('Scaling RM80 dan tampalan RM 120.50', context.prices), []);
  assert.deepEqual(unknownAmounts('Braces RM5000', context.prices), ['RM5000']);
});

test('draft status moves forward only and locks body after approval', () => {
  assert.deepEqual(cleanDraftUpdate({ status: 'draft' }, { body: ' Salam ', status: 'approved' }), { body: 'Salam', status: 'approved' });
  assert.deepEqual(cleanDraftUpdate({ status: 'approved' }, { status: 'sent' }), { status: 'sent' });
  assert.throws(() => cleanDraftUpdate({ status: 'draft' }, { status: 'sent' }), /Status/);
  assert.throws(() => cleanDraftUpdate({ status: 'approved' }, { body: 'ubah' }), /diubah/);
  assert.throws(() => cleanDraftUpdate({ status: 'sent' }, { status: 'rejected' }), /Status/);
  assert.throws(() => cleanDraftUpdate({ status: 'draft' }, {}), /Tiada/);
});

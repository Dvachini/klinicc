import assert from 'node:assert/strict';
import test from 'node:test';
import { canManageClinic, cleanDateRange, cleanText } from './clinic.js';

test('only active clinic owner and admin can manage clinic', () => {
  assert.equal(canManageClinic({ role: 'owner', status: 'active' }), true);
  assert.equal(canManageClinic({ role: 'admin', status: 'active' }), true);
  assert.equal(canManageClinic({ role: 'staff', status: 'active' }), false);
  assert.equal(canManageClinic({ role: 'owner', status: 'invited' }), false);
});
test('date range rejects invalid or reversed times', () => {
  assert.deepEqual(cleanDateRange('2026-08-01T08:00:00Z', '2026-08-01T09:00:00Z'), { startsAt: new Date('2026-08-01T08:00:00Z'), endsAt: new Date('2026-08-01T09:00:00Z') });
  assert.throws(() => cleanDateRange('bad', 'bad'), /tidak sah/);
  assert.throws(() => cleanDateRange('2026-08-01T09:00:00Z', '2026-08-01T08:00:00Z'), /tidak sah/);
});
test('text validation trims and bounds input', () => {
  assert.equal(cleanText(' Klinik Aman ', 'Nama', 2, 20), 'Klinik Aman');
  assert.throws(() => cleanText('', 'Nama', 2, 20), /2–20/);
});

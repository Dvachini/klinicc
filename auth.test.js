import assert from 'node:assert/strict';
import test from 'node:test';

import { canLogin, hashPassword, normalizeEmail, readSession, signSession, verifyPassword } from './auth.js';

test('password hash verifies correct password only', async () => {
  const hash = await hashPassword('correct horse battery staple');
  assert.equal(await verifyPassword('correct horse battery staple', hash), true);
  assert.equal(await verifyPassword('wrong password', hash), false);
});

test('session rejects changed signature', () => {
  const token = signSession('user-id', 'secret');
  assert.equal(readSession(token, 'secret'), 'user-id');
  assert.equal(readSession(`${token}x`, 'secret'), null);
});

test('email is normalized and validated', () => {
  assert.equal(normalizeEmail(' Owner@KLINIK.MY '), 'owner@klinik.my');
  assert.throws(() => normalizeEmail('not-email'), /valid email/);
});

test('only approved users and admins can log in', () => {
  assert.equal(canLogin({ role: 'user', status: 'pending' }), false);
  assert.equal(canLogin({ role: 'user', status: 'rejected' }), false);
  assert.equal(canLogin({ role: 'user', status: 'approved' }), true);
  assert.equal(canLogin({ role: 'admin', status: 'pending' }), true);
});



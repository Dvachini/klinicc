import assert from 'node:assert/strict';
import test from 'node:test';

import {
  createOtp,
  createSessionToken,
  createTotpSecret,
  hashToken,
  totpCounter,
  totpCode,
  verifyOtp,
  verifyTotp,
} from './security.js';

test('OTP verifies once before expiry and never stores plain code', () => {
  const otp = createOtp('pepper', 1_000);
  assert.notEqual(otp.hash, otp.code);
  assert.equal(verifyOtp(otp.code, otp.hash, otp.expiresAt, 'pepper', 1_001), true);
  assert.equal(verifyOtp('000000', otp.hash, otp.expiresAt, 'pepper', 1_001), false);
  assert.equal(verifyOtp(otp.code, otp.hash, otp.expiresAt, 'pepper', otp.expiresAt + 1), false);
});

test('TOTP follows RFC 6238 SHA-1 test vector and accepts bounded clock drift', () => {
  const secret = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
  assert.equal(totpCode(secret, 59_000, 8), '94287082');
  const now = 1_710_000_000_000;
  const generated = totpCode(secret, now);
  assert.equal(verifyTotp(generated, secret, now), true);
  assert.equal(totpCounter(generated, secret, now), Math.floor(now / 30_000));
  assert.equal(verifyTotp(generated, secret, now + 60_000), false);
});

test('session token uses selector and stores verifier hash only', () => {
  const session = createSessionToken();
  assert.match(session.token, /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/);
  assert.notEqual(session.verifierHash, session.token);
  assert.equal(hashToken(session.token.split('.')[1]), session.verifierHash);
});

test('generated TOTP secret has enough entropy', () => {
  assert.match(createTotpSecret(), /^[A-Z2-7]{32}$/);
});

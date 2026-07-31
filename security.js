import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';

const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const safeEqual = (left, right) => {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
};

const base32Decode = (value) => {
  let bits = '';
  for (const character of value.replace(/=+$/g, '').toUpperCase()) {
    const index = alphabet.indexOf(character);
    if (index < 0) throw new Error('TOTP secret tidak sah.');
    bits += index.toString(2).padStart(5, '0');
  }
  return Buffer.from(bits.match(/.{8}/g)?.map((byte) => Number.parseInt(byte, 2)) || []);
};

export const hashToken = (value, pepper = '') => createHash('sha256').update(`${pepper}:${value}`).digest('base64url');

export const createOtp = (pepper, now = Date.now()) => {
  const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
  return { code, hash: hashToken(code, pepper), expiresAt: new Date(now + 10 * 60 * 1000) };
};

export const verifyOtp = (code, hash, expiresAt, pepper, now = Date.now()) =>
  Number(expiresAt) >= now && safeEqual(hashToken(String(code), pepper), hash || '');

export const createTotpSecret = () => {
  const bytes = randomBytes(20);
  let bits = [...bytes].map((byte) => byte.toString(2).padStart(8, '0')).join('');
  return bits.match(/.{5}/g).map((chunk) => alphabet[Number.parseInt(chunk, 2)]).join('');
};

export const totpCode = (secret, now = Date.now(), digits = 6) => {
  const counter = BigInt(Math.floor(now / 30_000));
  const message = Buffer.alloc(8);
  message.writeBigUInt64BE(counter);
  const digest = createHmac('sha1', base32Decode(secret)).update(message).digest();
  const offset = digest.at(-1) & 15;
  const number = (digest.readUInt32BE(offset) & 0x7fffffff) % (10 ** digits);
  return String(number).padStart(digits, '0');
};

export const verifyTotp = (code, secret, now = Date.now()) => [-1, 0, 1]
  .some((window) => safeEqual(totpCode(secret, now + window * 30_000), String(code)));

export const totpCounter = (code, secret, now = Date.now()) => [-1, 0, 1]
  .map((window) => Math.floor((now + window * 30_000) / 30_000))
  .find((counter) => safeEqual(totpCode(secret, counter * 30_000), String(code)));

export const createSessionToken = () => {
  const selector = randomBytes(16).toString('base64url');
  const verifier = randomBytes(32).toString('base64url');
  return { token: `${selector}.${verifier}`, selector, verifierHash: hashToken(verifier) };
};

export const createCsrfToken = () => randomBytes(32).toString('base64url');

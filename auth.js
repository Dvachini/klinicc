import { createHmac, randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(scryptCallback);

const safeEqual = (left, right) => {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);
  return leftBuffer.length === rightBuffer.length && timingSafeEqual(leftBuffer, rightBuffer);
};

export const canLogin = ({ role, status }) => role === 'admin' || status === 'approved';

export const normalizeEmail = (value = '') => {
  const email = value.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    throw new Error('Enter a valid email address.');
  }
  return email;
};

export const hashPassword = async (password = '') => {
  if (password.length < 12 || password.length > 128) {
    throw new Error('Password must be 12–128 characters.');
  }
  const salt = randomBytes(16).toString('hex');
  const hash = await scrypt(password, salt, 64);
  return `${salt}:${hash.toString('hex')}`;
};

export const verifyPassword = async (password = '', stored = '') => {
  const [salt, expected] = stored.split(':');
  if (!salt || !expected) return false;
  const hash = await scrypt(password, salt, 64);
  return safeEqual(hash.toString('hex'), expected);
};

export const signSession = (userId, secret) => {
  const expires = Date.now() + 7 * 24 * 60 * 60 * 1000;
  const value = `${userId}.${expires}`;
  const signature = createHmac('sha256', secret).update(value).digest('base64url');
  return `${value}.${signature}`;
};

export const readSession = (token = '', secret = '') => {
  const [userId, expires, signature] = token.split('.');
  if (!userId || !expires || !signature || Number(expires) < Date.now()) return null;
  const expected = createHmac('sha256', secret).update(`${userId}.${expires}`).digest('base64url');
  return safeEqual(signature, expected) ? userId : null;
};

export const parseCookies = (header = '') => Object.fromEntries(header.split(';').map((part) => {
  const [key, ...value] = part.trim().split('=');
  return [key, decodeURIComponent(value.join('='))];
}).filter(([key]) => key));



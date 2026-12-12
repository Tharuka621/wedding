import 'server-only';
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

// Same format the old Express backend used ("salt:hash"), so existing password hashes keep working.
export function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  return `${salt}:${scryptSync(password, salt, 64).toString('hex')}`;
}

export function passwordMatches(password, stored) {
  if (!stored || typeof password !== 'string') return false;
  const [salt, digest] = String(stored).split(':');
  if (!salt || !digest) return false;
  const expected = Buffer.from(digest, 'hex');
  const actual = scryptSync(password, salt, expected.length);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export const isValidPassword = (value) => typeof value === 'string' && value.length >= 8 && value.length <= 200;

import 'server-only';
import { createHmac } from 'node:crypto';

let warned = false;

function masterSecret() {
  const value = process.env.SESSION_SECRET;
  if (value && value.length >= 32) return value;
  if (process.env.NODE_ENV === 'production') {
    throw new Error('SESSION_SECRET must be set to a random value of at least 32 characters.');
  }
  if (!warned) {
    warned = true;
    console.warn('[secrets] SESSION_SECRET is not set. Using a development-only secret.');
  }
  return 'development-only-secret-not-for-production-use';
}

/** A separate signing key for each purpose (user sessions, admin sessions, password resets), all from SESSION_SECRET. */
export function secretFor(purpose) {
  return createHmac('sha256', masterSecret()).update(purpose).digest('hex');
}

import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { createUser, findUserByEmail, touchLogin } from '../models/authModel.js';

export function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  return `${salt}:${scryptSync(password, salt, 64).toString('hex')}`;
}

export function matches(password, stored) {
  if (!stored) return false;
  const [salt, digest] = stored.split(':');
  if (!salt || !digest) return false;
  const expected = Buffer.from(digest, 'hex');
  const actual = scryptSync(password, salt, expected.length);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

function publicUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    provider: user.provider,
    role: user.role,
    last_login_at: user.last_login_at,
  };
}

export async function authController(request, response) {
  const { action, email, password, name } = request.body ?? {};
  const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  if (!['signup', 'login'].includes(action) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail) ||
      typeof password !== 'string' || password.length < 8 || password.length > 200) {
    return response.status(400).json({ error: 'Enter a valid email and password of at least 8 characters.' });
  }

  try {
    const existing = await findUserByEmail(normalizedEmail);
    if (action === 'signup') {
      if (existing || typeof name !== 'string' || !name.trim() || name.length > 120) {
        return response.status(400).json({ error: 'Account already exists or profile is invalid.' });
      }
      const user = await createUser({
        id: randomBytes(16).toString('hex'),
        name: name.trim(),
        email: normalizedEmail,
        passwordHash: hashPassword(password),
      });
      return response.status(201).json({ user: publicUser(user) });
    }

    if (!existing || existing.status !== 'active' || !matches(password, existing.password_hash)) {
      return response.status(401).json({ error: 'Invalid email or password.' });
    }
    await touchLogin(existing.id);
    return response.json({ user: publicUser({ ...existing, last_login_at: new Date().toISOString() }) });
  } catch (error) {
    console.error('[auth]', error);
    return response.status(503).json({ error: 'Database is unavailable. Please try again shortly.' });
  }
}

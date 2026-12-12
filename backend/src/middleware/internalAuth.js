import { createHash, timingSafeEqual } from 'node:crypto';
import { config } from '../config/env.js';

const digest = (value) => createHash('sha256').update(value).digest();

// Customer management is only for the frontend server, which has already checked the admin or user session.
export function requireInternalKey(request, response, next) {
  if (!config.internalApiKey) {
    return response.status(503).json({ error: 'INTERNAL_API_KEY is not configured on the backend.' });
  }
  const given = request.get('x-internal-key') ?? '';
  if (!timingSafeEqual(digest(given), digest(config.internalApiKey))) {
    return response.status(401).json({ error: 'Unauthorized.' });
  }
  return next();
}

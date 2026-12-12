import { getHealth } from '../models/healthModel.js';

export async function healthController(_request, response) {
  try {
    response.json(await getHealth());
  } catch (error) {
    console.error('[health]', error);
    response.status(503).json({ ok: false, database: 'unavailable' });
  }
}

export function apiHealthController(_request, response) {
  response.json({ ok: true, service: 'invitation-backend' });
}

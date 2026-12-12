import { checkDatabase } from '../config/database.js';

export async function getHealth() {
  await checkDatabase();
  return { ok: true, database: 'mysql' };
}

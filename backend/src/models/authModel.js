import { pool } from '../config/database.js';

export async function findUserByEmail(email) {
  const [rows] = await pool.query('SELECT * FROM users WHERE LOWER(email) = ? LIMIT 1', [email]);
  return rows[0] ?? null;
}

export async function createUser({ id, name, email, passwordHash }) {
  await pool.execute(
    `INSERT INTO users
      (id, name, email, phone, provider, role, plan, status, created_at, last_login_at, admin_notes, password_hash)
     VALUES (?, ?, ?, '', 'email', 'user', 'free', 'active', UTC_TIMESTAMP(), UTC_TIMESTAMP(), '', ?)`,
    [id, name, email, passwordHash],
  );
  return findUserByEmail(email);
}

export async function touchLogin(id) {
  await pool.execute('UPDATE users SET last_login_at = UTC_TIMESTAMP() WHERE id = ?', [id]);
}

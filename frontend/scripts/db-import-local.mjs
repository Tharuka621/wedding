// Copies the data from the old local setup into the new single database:
//   - data/dev.db (SQLite): users, invitations, guests, designs, songs, settings, audit log
//   - the old backend's MySQL (settings in ../backend/.env): password hashes, payments, payment archive
// Rows that already exist in the target (same id) are skipped, so it is safe to run again.
// Usage: npm run db:import-local          (target = .env.cloud, or .env when there is no .env.cloud)
import { existsSync, readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import mysql from 'mysql2/promise';
import { connect } from './db-connect.mjs';

const SQLITE_PATH = process.env.INVITATION_DB_PATH || 'data/dev.db';
const BACKEND_ENV = '../backend/.env';

function parseEnvFile(path) {
  const values = {};
  for (const line of readFileSync(path, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (match) values[match[1]] = match[2].replace(/^["']|["']$/g, '');
  }
  return values;
}
const iso = (value) => (value == null ? null : value instanceof Date ? value.toISOString() : String(value));
const plain = (row) => Object.fromEntries(Object.entries(row));
const toBuffer = (value) => (value instanceof Uint8Array ? Buffer.from(value.buffer, value.byteOffset, value.byteLength) : value);

async function readOldMysql() {
  if (!existsSync(BACKEND_ENV)) return { users: [], payments: [], archive: [] };
  const env = parseEnvFile(BACKEND_ENV);
  let connection;
  try {
    connection = await mysql.createConnection({
      host: env.MYSQL_HOST || '127.0.0.1', port: Number(env.MYSQL_PORT || 3306), user: env.MYSQL_USER || 'root',
      password: env.MYSQL_PASSWORD || '', database: env.MYSQL_DATABASE || 'invitation', connectTimeout: 5000,
    });
  } catch (error) {
    console.warn(`! Old backend MySQL is not reachable (${error.code || error.message}). Passwords and payments are skipped.`);
    return { users: [], payments: [], archive: [] };
  }
  try {
    const [users] = await connection.query('SELECT * FROM users');
    const [payments] = await connection.query('SELECT * FROM payments');
    const [archive] = await connection.query('SELECT * FROM payment_archive').catch(() => [[]]);
    return { users, payments, archive };
  } finally {
    await connection.end();
  }
}

if (!existsSync(SQLITE_PATH)) {
  console.error(`No SQLite database at ${SQLITE_PATH}.`);
  process.exit(1);
}
const sqlite = new DatabaseSync(SQLITE_PATH, { readOnly: true });
const all = (sql) => sqlite.prepare(sql).all().map(plain);
const tableExists = (name) => !!sqlite.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?").get(name);
const old = await readOldMysql();

const { connection: target, options } = await connect();
if (options.database === 'invitation' && ['127.0.0.1', 'localhost'].includes(options.host)) {
  console.error('The target is the old backend database. Point .env.cloud (or .env) at the new database first.');
  process.exit(1);
}

let inserted = 0;
async function insert(table, row) {
  const columns = Object.keys(row);
  const [result] = await target.query(
    `INSERT IGNORE INTO ${table} (${columns.map((c) => `\`${c}\``).join(',')}) VALUES (?)`,
    [columns.map((c) => toBuffer(row[c]))],
  );
  inserted += result.affectedRows;
  return result.affectedRows;
}
async function copy(label, rows, table, map = (row) => row) {
  let count = 0;
  for (const row of rows) count += await insert(table, map(row));
  console.log(`  ${label}: ${count} of ${rows.length} copied`);
}

try {
  // Users: SQLite holds the portal accounts; the old MySQL holds the password hashes (matched by id, then email).
  const oldById = new Map(old.users.map((u) => [String(u.id), u]));
  const oldByEmail = new Map(old.users.filter((u) => u.email).map((u) => [String(u.email).toLowerCase(), u]));
  const sqliteUsers = all('SELECT * FROM users');
  const seen = new Set(sqliteUsers.map((u) => String(u.id)));
  const users = [
    ...sqliteUsers.map((u) => {
      const login = oldById.get(String(u.id)) ?? oldByEmail.get(String(u.email ?? '').toLowerCase());
      return {
        id: u.id, name: u.name, email: u.email ?? '', phone: u.phone ?? '', provider: u.provider, role: login?.role === 'admin' ? 'admin' : u.role,
        plan: u.plan, plan_until: u.plan_until, status: u.status, created_at: u.created_at, last_login_at: u.last_login_at,
        admin_notes: u.admin_notes ?? '', password_hash: login?.password_hash ?? u.password_hash ?? null,
        is_demo: Number(u.is_demo ?? 0), password_is_temp: Number(u.password_is_temp ?? 0),
      };
    }),
    // Logins that never opened the portal exist only in MySQL.
    ...old.users.filter((u) => !seen.has(String(u.id)) && !sqliteUsers.some((s) => String(s.email ?? '').toLowerCase() === String(u.email ?? '').toLowerCase())).map((u) => ({
      id: u.id, name: u.name, email: u.email ?? '', phone: u.phone ?? '', provider: u.provider, role: u.role, plan: u.plan,
      plan_until: iso(u.plan_until), status: u.status, created_at: iso(u.created_at), last_login_at: iso(u.last_login_at),
      admin_notes: u.admin_notes ?? '', password_hash: u.password_hash ?? null, is_demo: Number(u.is_demo ?? 0), password_is_temp: 0,
    })),
  ];
  console.log('Copying...');
  await copy('users', users, 'users');
  await copy('invitations', all('SELECT * FROM invitations'), 'invitations');
  await copy('guests', all('SELECT * FROM guests'), 'guests');
  await copy('audit log', all('SELECT * FROM audit_log'), 'audit_log');
  await copy('template settings', all('SELECT * FROM template_settings'), 'template_settings');
  await copy('designs', all('SELECT * FROM custom_templates'), 'custom_templates');
  await copy('design files', all('SELECT * FROM custom_template_assets'), 'custom_template_assets');
  // Songs over the 4 MB limit cannot be stored (TiDB rows max 6 MB) or played on Vercel (4.5 MB responses).
  const songs = all('SELECT * FROM invitation_music');
  const tooLarge = songs.filter((song) => Number(song.size) > 4 * 1024 * 1024);
  await copy('songs', songs.filter((song) => !tooLarge.includes(song)), 'invitation_music');
  for (const song of tooLarge) {
    console.log(`  ! skipped song "${song.name}" (${(Number(song.size) / 1048576).toFixed(1)} MB, over 4 MB). Re-upload a smaller version in the invitation editor.`);
  }
  if (tableExists('phone_otp_issues')) await copy('phone codes', all('SELECT * FROM phone_otp_issues'), 'phone_otp_issues');
  await copy('payments', old.payments, 'payments');
  await copy('payment archive', old.archive, 'payment_archive');
  console.log(`Done: ${inserted} rows copied.`);
  const missing = users.filter((u) => !u.password_hash && !u.is_demo).map((u) => u.email).filter(Boolean);
  if (missing.length) console.log(`These accounts have no password and must use "Forgot password" to sign in: ${missing.join(', ')}`);
} finally {
  await target.end();
  sqlite.close();
}

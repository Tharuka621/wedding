import 'server-only';
import mysql from 'mysql2/promise';
import { connectionOptions } from './config.mjs';

// Serverless functions are short-lived and many can run at once, so each keeps only a few connections.
// The pool is kept on globalThis so hot reloads in development do not open a new pool each time.
const globalForPool = globalThis;

export const pool = globalForPool.__invitationPool ??= mysql.createPool({
  ...connectionOptions(),
  waitForConnections: true,
  connectionLimit: Number(process.env.MYSQL_POOL_SIZE || 5),
  maxIdle: 2,
  idleTimeout: 60_000,
  enableKeepAlive: true,
});

/** Runs a query and returns its rows (for SELECT) or its result header (for writes). */
export async function query(sql, params = [], connection = pool) {
  const [result] = await connection.query(sql, params);
  return result;
}

export async function queryOne(sql, params = [], connection = pool) {
  const rows = await query(sql, params, connection);
  return rows[0] ?? null;
}

/** Runs a write and returns how many rows it changed. */
export async function execute(sql, params = [], connection = pool) {
  const result = await query(sql, params, connection);
  return result.affectedRows;
}

/** Runs work(connection) inside one transaction: all of its writes are kept, or none are. */
export async function transaction(work) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const result = await work(connection);
    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback().catch(() => {});
    throw error;
  } finally {
    connection.release();
  }
}

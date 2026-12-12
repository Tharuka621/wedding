// Shared by the database scripts. Reads connection settings from .env.cloud when it exists, otherwise .env,
// so the cloud database URL can be kept out of the file the local app uses.
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import mysql from 'mysql2/promise';
import { connectionOptions } from '../lib/db/config.mjs';

export function loadEnv() {
  const preferred = process.env.ENV_FILE || (existsSync('.env.cloud') ? '.env.cloud' : '.env');
  if (existsSync(preferred)) process.loadEnvFile(resolve(preferred));
  return preferred;
}

/** Opens one connection. With { database: false } it connects to the server without choosing a database. */
export async function connect({ database = true } = {}) {
  const envFile = loadEnv();
  const options = connectionOptions();
  const target = `${options.user}@${options.host}:${options.port}/${options.database}`;
  console.log(`Settings from ${envFile}: ${target}${options.ssl ? ' (TLS)' : ''}`);
  const connection = await mysql.createConnection({
    ...options,
    database: database ? options.database : undefined,
    multipleStatements: false,
  });
  return { connection, options };
}

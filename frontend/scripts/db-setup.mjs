// Creates the database and its tables. Safe to run again: existing tables and data are left alone.
// Usage: npm run db:setup
import { readFileSync } from 'node:fs';
import { connect } from './db-connect.mjs';

const { connection, options } = await connect({ database: false });
try {
  await connection.query(`CREATE DATABASE IF NOT EXISTS \`${options.database.replace(/`/g, '')}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
  await connection.changeUser({ database: options.database });
  const schema = readFileSync(new URL('../lib/db/schema.sql', import.meta.url), 'utf8')
    .split('\n').filter((line) => !line.trim().startsWith('--')).join('\n');
  const statements = schema.split(/;\s*(?:\n|$)/).map((statement) => statement.trim()).filter(Boolean);
  for (const statement of statements) {
    await connection.query(statement);
    console.log(`  ok  ${statement.match(/CREATE TABLE IF NOT EXISTS (\w+)/)?.[1] ?? statement.slice(0, 40)}`);
  }
  console.log(`Done: ${statements.length} tables are ready in "${options.database}".`);
} finally {
  await connection.end();
}

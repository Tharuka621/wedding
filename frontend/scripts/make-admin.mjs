// Gives an existing account admin access. Sign up on the site first, then run:
//   npm run make-admin -- you@example.com
import { connect } from './db-connect.mjs';

const email = String(process.argv[2] ?? '').trim().toLowerCase();
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  console.error('Give the account email: npm run make-admin -- you@example.com');
  process.exit(1);
}
const { connection } = await connect();
try {
  const [result] = await connection.query("UPDATE users SET role='admin', status='active' WHERE LOWER(email)=?", [email]);
  if (!result.affectedRows) {
    console.error(`No account uses ${email}. Sign up on the site with that email first, then run this again.`);
    process.exitCode = 1;
  } else {
    console.log(`${email} is now an admin. Sign in at /admin-login.`);
  }
} finally {
  await connection.end();
}

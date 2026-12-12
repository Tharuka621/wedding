import { pool } from '../config/database.js';
import { findUserByEmail } from './authModel.js';

let archiveTable;
function ensurePaymentArchive() {
  archiveTable ??= pool.query(
    `CREATE TABLE IF NOT EXISTS payment_archive (
      reference VARCHAR(64) PRIMARY KEY,
      package_code ENUM('basic', 'standard', 'premium') NOT NULL,
      amount DECIMAL(10,2) NOT NULL,
      currency CHAR(3) NOT NULL,
      status ENUM('pending', 'approved', 'rejected') NOT NULL,
      paid_at DATETIME NOT NULL,
      reviewed_at DATETIME NULL,
      archived_at DATETIME NOT NULL
    ) ENGINE=InnoDB`,
  ).catch((error) => {
    archiveTable = undefined;
    throw error;
  });
  return archiveTable;
}

export async function createManagedCustomer({ id, name, email, phone, passwordHash }) {
  await pool.execute(
    `INSERT INTO users
      (id, name, email, phone, provider, role, plan, status, created_at, last_login_at, admin_notes, password_hash)
     VALUES (?, ?, ?, ?, 'email', 'user', 'free', 'active', UTC_TIMESTAMP(), NULL, '', ?)`,
    [id, name, email, phone, passwordHash],
  );
  return findUserByEmail(email);
}

export async function setPasswordHash(id, passwordHash) {
  await pool.execute('UPDATE users SET password_hash = ? WHERE id = ?', [passwordHash, id]);
}

/**
 * Removes the customer and everything that cascades from them (invitations, guests, payments and slips).
 * Only an anonymous copy of each payment survives: no name, contact details, note, slip or link to the customer.
 */
export async function deleteCustomerData(id, email) {
  await ensurePaymentArchive();
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [users] = await connection.query(
      "SELECT id, role FROM users WHERE id = ? OR (? <> '' AND LOWER(email) = ?) FOR UPDATE",
      [id, email, email],
    );
    if (users.some((user) => user.role === 'admin')) {
      const error = new Error('Admin accounts cannot be deleted here.');
      error.code = 'ADMIN_ACCOUNT';
      throw error;
    }
    if (!users.length) {
      await connection.commit();
      return { archivedPayments: 0 };
    }
    const ids = users.map((user) => user.id);
    const [archived] = await connection.query(
      `INSERT IGNORE INTO payment_archive
        (reference, package_code, amount, currency, status, paid_at, reviewed_at, archived_at)
       SELECT id, package_code, amount, currency, status, created_at, reviewed_at, UTC_TIMESTAMP()
       FROM payments
       WHERE user_id IN (?) OR invitation_id IN (SELECT id FROM invitations WHERE owner_id IN (?))`,
      [ids, ids],
    );
    await connection.query('DELETE FROM users WHERE id IN (?)', [ids]);
    await connection.commit();
    return { archivedPayments: archived.affectedRows };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

export async function listPaymentArchive() {
  await ensurePaymentArchive();
  const [rows] = await pool.query('SELECT * FROM payment_archive ORDER BY paid_at DESC');
  return rows;
}

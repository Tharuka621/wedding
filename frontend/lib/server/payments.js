import 'server-only';
import { execute, query, queryOne } from '@/lib/db/pool';

export const PACKAGES = {
  basic: { name: 'Basic', amount: 2500 },
  standard: { name: 'Standard', amount: 3000 },
  premium: { name: 'Premium', amount: 5000 },
};

// Vercel accepts request bodies up to 4.5 MB, so the slip (sent as base64 text) must stay below that.
export const MAX_SLIP_DATA_LENGTH = 4_000_000;

export async function createPayment({ invitationId, userId, packageCode, slipData, slipName, slipType }) {
  const packageInfo = PACKAGES[packageCode];
  const id = `pay-${invitationId}-${Date.now()}`;
  await execute(
    `INSERT INTO payments
      (id, invitation_id, user_id, package_code, amount, currency, slip_data, slip_name, slip_type, created_at)
     VALUES (?, ?, ?, ?, ?, 'LKR', ?, ?, ?, UTC_TIMESTAMP())
     ON DUPLICATE KEY UPDATE package_code=VALUES(package_code), amount=VALUES(amount),
       slip_data=VALUES(slip_data), slip_name=VALUES(slip_name), slip_type=VALUES(slip_type),
       status='pending', admin_note=NULL, reviewed_by=NULL, reviewed_at=NULL`,
    [id, invitationId, userId, packageCode, packageInfo.amount, slipData, slipName, slipType],
  );
  return getPayment(invitationId);
}

export async function getPayment(invitationId) {
  return queryOne(
    'SELECT id, invitation_id, user_id, package_code, amount, currency, status, slip_name, slip_type, admin_note, reviewed_by, reviewed_at, created_at FROM payments WHERE invitation_id=?',
    [invitationId],
  );
}

export async function listPayments() {
  return query(
    `SELECT p.id, p.invitation_id, p.user_id, p.package_code, p.amount, p.currency, p.status,
      p.slip_name, p.slip_type, p.admin_note, p.reviewed_at, p.created_at, u.name AS user_name, u.email
     FROM payments p JOIN users u ON u.id=p.user_id ORDER BY p.created_at DESC`,
  );
}

export async function reviewPayment(id, status, adminNote, reviewedBy) {
  await execute(
    'UPDATE payments SET status=?, admin_note=?, reviewed_by=?, reviewed_at=UTC_TIMESTAMP() WHERE id=?',
    [status, adminNote || null, reviewedBy, id],
  );
  // The slip itself is left out: it can be megabytes, and the admin screen loads it separately.
  return queryOne(
    'SELECT id, invitation_id, user_id, package_code, amount, currency, status, slip_name, slip_type, admin_note, reviewed_by, reviewed_at, created_at FROM payments WHERE id=?',
    [id],
  );
}

export async function getPaymentSlip(id) {
  return queryOne('SELECT slip_data, slip_name, slip_type FROM payments WHERE id=?', [id]);
}

export async function listPaymentArchive() {
  return query('SELECT * FROM payment_archive ORDER BY paid_at DESC');
}

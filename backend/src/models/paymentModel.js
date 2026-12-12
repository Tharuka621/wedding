import { pool } from '../config/database.js';

export const PACKAGES = {
  basic: { name: 'Basic', amount: 2500 },
  standard: { name: 'Standard', amount: 3000 },
  premium: { name: 'Premium', amount: 5000 },
};

export async function syncPaymentOwner({ id, name, email, phone = '', provider = 'email', role = 'user' }) {
  await pool.execute(
    `INSERT INTO users (id, name, email, phone, provider, role, plan, status, created_at, admin_notes)
     VALUES (?, ?, ?, ?, ?, ?, 'free', 'active', UTC_TIMESTAMP(), '')
     ON DUPLICATE KEY UPDATE name=VALUES(name), phone=VALUES(phone), provider=VALUES(provider)`,
    [id, name, email, phone, provider, role === 'admin' ? 'admin' : 'user'],
  );
}

export async function syncPaymentInvitation({ id, userId, title, templateId, customData, type, slug, status }) {
  await pool.execute(
    `INSERT INTO invitations
      (id, owner_id, template_id, title, custom_data, type, slug, created_at, updated_at, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, UTC_TIMESTAMP(), UTC_TIMESTAMP(), ?)
     ON DUPLICATE KEY UPDATE owner_id=VALUES(owner_id), template_id=VALUES(template_id),
       title=VALUES(title), custom_data=VALUES(custom_data), type=VALUES(type), slug=VALUES(slug)`,
    [id, userId, templateId, title, JSON.stringify(customData), type, slug || null, status === 'published' ? 'draft' : status],
  );
}

export async function createPayment(input) {
  const packageInfo = PACKAGES[input.packageCode];
  const id = `pay-${input.invitationId}-${Date.now()}`;
  await pool.execute(
    `INSERT INTO payments
      (id, invitation_id, user_id, package_code, amount, currency, slip_data, slip_name, slip_type, created_at)
     VALUES (?, ?, ?, ?, ?, 'LKR', ?, ?, ?, UTC_TIMESTAMP())
     ON DUPLICATE KEY UPDATE package_code=VALUES(package_code), amount=VALUES(amount),
       slip_data=VALUES(slip_data), slip_name=VALUES(slip_name), slip_type=VALUES(slip_type),
       status='pending', admin_note=NULL, reviewed_by=NULL, reviewed_at=NULL`,
    [id, input.invitationId, input.userId, input.packageCode, packageInfo.amount, input.slipData, input.slipName, input.slipType],
  );
  return getPayment(input.invitationId);
}

export async function getPayment(invitationId) {
  const [rows] = await pool.query(
    'SELECT id, invitation_id, user_id, package_code, amount, currency, status, slip_name, slip_type, admin_note, reviewed_by, reviewed_at, created_at FROM payments WHERE invitation_id=?',
    [invitationId],
  );
  return rows[0] ?? null;
}

export async function listPayments() {
  const [rows] = await pool.query(
    `SELECT p.id, p.invitation_id, p.user_id, p.package_code, p.amount, p.currency, p.status,
      p.slip_name, p.slip_type, p.admin_note, p.reviewed_at, p.created_at, u.name AS user_name, u.email
     FROM payments p JOIN users u ON u.id=p.user_id ORDER BY p.created_at DESC`,
  );
  return rows;
}

export async function reviewPayment(id, status, adminNote, reviewedBy) {
  await pool.execute(
    'UPDATE payments SET status=?, admin_note=?, reviewed_by=?, reviewed_at=UTC_TIMESTAMP() WHERE id=?',
    [status, adminNote || null, reviewedBy, id],
  );
  const [rows] = await pool.query('SELECT * FROM payments WHERE id=?', [id]);
  return rows[0] ?? null;
}

export async function getPaymentSlip(id) {
  const [rows] = await pool.query('SELECT slip_data, slip_name, slip_type FROM payments WHERE id=?', [id]);
  return rows[0] ?? null;
}

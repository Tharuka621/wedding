import { hashPassword, matches } from './authController.js';
import { findUserByEmail } from '../models/authModel.js';
import { createManagedCustomer, deleteCustomerData, listPaymentArchive, setPasswordHash } from '../models/customerModel.js';

const normalizeEmail = (value) => (typeof value === 'string' ? value.trim().toLowerCase() : '');
const validPassword = (value) => typeof value === 'string' && value.length >= 8 && value.length <= 200;
const unavailable = (response) => response.status(503).json({ error: 'Database is unavailable. Please try again shortly.' });

export async function createCustomer(request, response) {
  const { id, name, phone = '', password } = request.body ?? {};
  const email = normalizeEmail(request.body?.email);
  if (typeof id !== 'string' || !id || typeof name !== 'string' || !name.trim() || name.length > 120 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || typeof phone !== 'string' || phone.length > 40 || !validPassword(password)) {
    return response.status(400).json({ error: 'Invalid customer details.' });
  }
  try {
    if (await findUserByEmail(email)) return response.status(409).json({ error: 'An account with this email already exists.' });
    const user = await createManagedCustomer({ id, name: name.trim(), email, phone: phone.trim(), passwordHash: hashPassword(password) });
    return response.status(201).json({ user: { id: user.id, name: user.name, email: user.email } });
  } catch (error) {
    console.error('[internal] create customer failed', error);
    return unavailable(response);
  }
}

// currentPassword is checked when given. The frontend omits it only after verifying a password-reset code.
export async function changePassword(request, response) {
  const { password, currentPassword } = request.body ?? {};
  const email = normalizeEmail(request.body?.email);
  if (!email || !validPassword(password)) return response.status(400).json({ error: 'The new password must be at least 8 characters.' });
  try {
    const user = await findUserByEmail(email);
    if (!user) return response.status(404).json({ error: 'No account found for this email address.' });
    if (currentPassword !== undefined && !(typeof currentPassword === 'string' && matches(currentPassword, user.password_hash))) {
      return response.status(400).json({ error: 'Current password is incorrect.' });
    }
    await setPasswordHash(user.id, hashPassword(password));
    return response.json({ ok: true });
  } catch (error) {
    console.error('[internal] change password failed', error);
    return unavailable(response);
  }
}

export async function deleteCustomer(request, response) {
  try {
    return response.json(await deleteCustomerData(request.params.id, normalizeEmail(request.body?.email)));
  } catch (error) {
    if (error.code === 'ADMIN_ACCOUNT') return response.status(400).json({ error: error.message });
    console.error('[internal] delete customer failed', error);
    return unavailable(response);
  }
}

export async function paymentArchive(_request, response) {
  try {
    return response.json(await listPaymentArchive());
  } catch (error) {
    console.error('[internal] payment archive failed', error);
    return unavailable(response);
  }
}

import 'server-only';
import { randomBytes } from 'node:crypto';
import { customAlphabet } from 'nanoid';
import { AdminAccountError, dbAdapter } from '@/lib/db';
import { createGuestLink, createInvitationLink } from '@/lib/links';
import { logAudit } from '@/lib/server/admin';
import { getMailer, mailFrom } from '@/lib/server/mailer';
import { hashPassword } from '@/lib/server/passwords';

// No look-alike characters (0/O, 1/l/I), so a password can be read out or retyped.
const tempPassword = customAlphabet('23456789abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ', 12);

export class CustomerError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

async function sendWelcomeEmail(user, password, siteUrl) {
  const mailer = getMailer();
  if (!mailer) return false;
  try {
    await mailer.sendMail({
      from: mailFrom(),
      to: user.email,
      subject: 'Your Invitely invitation portal is ready',
      text: [
        `Hello ${user.name},`,
        '',
        'Your invitation portal is ready. Sign in here:',
        `${siteUrl}/login`,
        '',
        `Email: ${user.email}`,
        `Temporary password: ${password}`,
        '',
        'You can keep using this password, or change it any time from your profile page.',
      ].join('\n'),
    });
    return true;
  } catch (cause) {
    console.error('[customers] welcome email failed:', cause instanceof Error ? cause.message : 'unknown error');
    return false;
  }
}

/** Creates the customer's account with a temporary password, and emails it to them when email is set up. */
export async function createCustomer(admin, { name, email, phone }, siteUrl) {
  if (await dbAdapter.findUserByEmail(email)) throw new CustomerError('An account with this email already exists.', 409);
  const id = randomBytes(16).toString('hex');
  const password = tempPassword();
  const user = await dbAdapter.createManagedCustomer({ id, name, email, phone, passwordHash: hashPassword(password) });
  await logAudit(admin.id, 'customer.created', 'user', id, {});
  return { user, tempPassword: password, emailSent: await sendWelcomeEmail(user, password, siteUrl) };
}

export async function createOwnedInvitation(userId, input) {
  const invitation = await dbAdapter.insertInvitation({ ...input, userId });
  await createInvitationLink(invitation.id);
  if (input.type === 'personal' && input.customData.guestName?.trim()) {
    const guest = await dbAdapter.insertGuest(invitation.id, { name: input.customData.guestName, phone: '' });
    await createGuestLink(guest.id);
  }
  return dbAdapter.getInvitation(invitation.id);
}

const today = () => new Date().toLocaleDateString('en-CA');
const eventHasPassed = (invitation) => /^\d{4}-\d{2}-\d{2}$/.test(invitation.customData.date ?? '') && invitation.customData.date < today();

/** Customers whose every invitation is for an event that has already happened. */
export async function listCustomersReadyForDeletion() {
  const [users, allInvitations] = await Promise.all([dbAdapter.listAdminUsers(), dbAdapter.listAllInvitations()]);
  const guestsByInvitation = await dbAdapter.getGuestsByInvitation(allInvitations.map((invitation) => invitation.id));
  return users.filter((user) => user.role !== 'admin').flatMap((user) => {
    const invitations = allInvitations.filter((invitation) => invitation.userId === user.id);
    if (!invitations.length || !invitations.every(eventHasPassed)) return [];
    return [{
      id: user.id,
      name: user.name,
      email: user.email,
      invitations: invitations.map((invitation) => ({ id: invitation.id, title: invitation.title, date: invitation.customData.date })),
      guests: invitations.reduce((total, invitation) => total + guestsByInvitation.get(invitation.id).length, 0),
      lastEventDate: invitations.map((invitation) => invitation.customData.date).sort().at(-1),
    }];
  }).sort((a, b) => a.lastEventDate.localeCompare(b.lastEventDate));
}

/** Deletes the customer and everything they own in one transaction. Their payments are kept anonymously. */
export async function deleteCustomerData(admin, id, { confirmation, force }) {
  const user = await dbAdapter.getAdminUser(id);
  if (!user) throw new CustomerError('Customer not found.', 404);
  if (user.role === 'admin') throw new CustomerError('Admin accounts cannot be deleted here.', 400);
  if (typeof confirmation !== 'string' || confirmation.trim().toLowerCase() !== (user.email || user.name).toLowerCase()) {
    throw new CustomerError('The confirmation does not match this customer.', 400);
  }
  const invitations = await dbAdapter.listInvitations(id);
  const allPassed = invitations.length > 0 && invitations.every(eventHasPassed);
  if (!allPassed && force !== true) throw new CustomerError('This customer has an event that has not passed yet.', 409);

  let result;
  try {
    result = await dbAdapter.deleteCustomerData(id, String(user.email ?? '').toLowerCase());
  } catch (error) {
    if (error instanceof AdminAccountError) throw new CustomerError(error.message, 400);
    throw error;
  }
  await logAudit(admin.id, 'customer.data.deleted', 'user', id, { ...result, beforeEventPassed: !allPassed });
  return result;
}

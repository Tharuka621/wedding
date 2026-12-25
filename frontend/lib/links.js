import 'server-only';
import { after } from 'next/server';
import { customAlphabet } from 'nanoid';
import { dbAdapter } from '@/lib/db';
import { guestByCode, invitationById, invitationBySlug } from '@/lib/server/public-invitation';
const randomCode = customAlphabet('23456789abcdefghjkmnpqrstuvwxyz');
function slugify(title) {
    return title.toLowerCase().trim().replace(/[^\w\s-]/g, '').replace(/[\s_-]+/g, '-').replace(/^-+|-+$/g, '') || 'invitation';
}
export async function createInvitationLink(invitationId) {
    const invitation = await dbAdapter.getInvitation(invitationId);
    if (!invitation)
        throw new Error('Invitation not found.');
    if (invitation.slug)
        return { slug: invitation.slug };
    const base = slugify(invitation.title);
    for (let attempt = 0; attempt < 20; attempt += 1) {
        const slug = `${base}-${randomCode(4)}`;
        if (await dbAdapter.getInvitationBySlug(slug))
            continue;
        try {
            await dbAdapter.setInvitationSlug(invitationId, slug);
            return { slug };
        }
        catch {
            // A concurrent request may have claimed this UNIQUE slug; generate another.
        }
    }
    throw new Error('Could not allocate a unique invitation slug. Try again.');
}
export async function createGuestLink(guestId) {
    const guest = await dbAdapter.getGuest(guestId);
    if (!guest)
        throw new Error('Guest not found.');
    if (guest.code)
        return { code: guest.code };
    for (let attempt = 0; attempt < 20; attempt += 1) {
        const code = randomCode(8);
        try {
            await dbAdapter.setGuestCode(guestId, code);
            return { code };
        }
        catch {
            // A concurrent request may have claimed this UNIQUE code; generate another.
        }
    }
    throw new Error('Could not allocate a unique guest code. Try again.');
}
/** Adds guests with their personal link codes already set. Retries with fresh codes if one was already taken. */
export async function createGuestsWithLinks(invitationId, inputs) {
    for (let attempt = 0; attempt < 5; attempt += 1) {
        try {
            return await dbAdapter.insertGuestsWithCodes(invitationId, inputs, () => randomCode(8));
        }
        catch (error) {
            if (error?.code !== 'ER_DUP_ENTRY')
                throw error;
        }
    }
    throw new Error('Could not allocate unique guest codes. Try again.');
}
export async function resolveCommonLink(slug) {
    const invitation = await invitationBySlug(slug);
    return invitation?.status === 'published' ? invitation : null;
}
export async function resolveGuestLink(code) {
    const foundGuest = await guestByCode(code);
    if (!foundGuest || foundGuest.revoked)
        return null;
    const invitation = await invitationById(foundGuest.invitationId);
    if (!invitation || invitation.status !== 'published')
        return null;
    if (foundGuest.openedAt)
        return { guest: foundGuest, invitation };
    // Recorded after the page is sent, so the guest does not wait for it.
    after(() => dbAdapter.markGuestOpened(foundGuest.id));
    return { guest: { ...foundGuest, openedAt: new Date().toISOString() }, invitation };
}

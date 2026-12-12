import { dbAdapter } from '@/lib/db';
import { USER_COOKIE, userFromToken } from '@/lib/server/user-session';
async function userFromCookie(request) {
    const prefix = `${USER_COOKIE}=`;
    const cookie = request.headers.get('cookie')?.split(';').map((part) => part.trim()).find((part) => part.startsWith(prefix));
    if (!cookie)
        return null;
    return userFromToken(decodeURIComponent(cookie.slice(prefix.length)));
}
export async function requireApiUser(request) {
    return (await userFromCookie(request)) ?? Response.json({ error: 'Authentication required.' }, { status: 401 });
}
export async function requireInvitationOwner(request, invitationId) {
    const user = await userFromCookie(request);
    if (!user)
        return Response.json({ error: 'Authentication required.' }, { status: 401 });
    const invitation = await dbAdapter.getInvitation(invitationId);
    if (!invitation || invitation.userId !== user.id)
        return Response.json({ error: 'Invitation not found.' }, { status: 404 });
    return user;
}
export async function requireGuestOwner(request, guestId) {
    const user = await userFromCookie(request);
    if (!user)
        return Response.json({ error: 'Authentication required.' }, { status: 401 });
    const guest = await dbAdapter.getGuest(guestId);
    const invitation = guest ? await dbAdapter.getInvitation(guest.invitationId) : null;
    if (!invitation || invitation.userId !== user.id)
        return Response.json({ error: 'Guest not found.' }, { status: 404 });
    return user;
}
export function isAuthFailure(value) {
    return value instanceof Response;
}

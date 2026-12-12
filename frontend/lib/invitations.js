async function api(path, init) {
    const response = await fetch(path, Object.assign(Object.assign({}, init), { headers: Object.assign({ 'content-type': 'application/json' }, init === null || init === void 0 ? void 0 : init.headers) }));
    if (!response.ok) {
        const text = await response.text().catch((cause) => `Unable to read response body: ${String(cause)}`);
        let serverMessage = '';
        try {
            serverMessage = JSON.parse(text).error || '';
        }
        catch {
            serverMessage = '';
        }
        const message = response.status === 402
            ? 'Your invitation cannot be published yet. Please submit the payment slip and wait for admin approval.'
            : serverMessage || `Request failed (${response.status}). Please try again.`;
        const error = new Error(message);
        error.status = response.status;
        throw error;
    }
    if (response.status === 204)
        return undefined;
    return await response.json();
}
const json = (body) => ({ method: 'POST', body: JSON.stringify(body) });
export function normalizeSriLankanPhone(phone) {
    const digits = phone.replace(/\D/g, '');
    if (/^947\d{8}$/.test(digits))
        return digits;
    if (/^07\d{8}$/.test(digits))
        return `94${digits.slice(1)}`;
    if (/^7\d{8}$/.test(digits))
        return `94${digits}`;
    if (/^94\d{9}$/.test(digits))
        return digits;
    return phone.trim();
}
export const getCommonInvitationUrl = (invitation) => `${process.env.NEXT_PUBLIC_SITE_URL || window.location.origin}/i/${encodeURIComponent(invitation.slug)}`;
export const getGuestInvitationUrl = (guest) => `${process.env.NEXT_PUBLIC_SITE_URL || window.location.origin}/s/${encodeURIComponent(guest.code || guest.personalToken)}`;
export const listInvitations = (userId) => api(`/api/invitations?userId=${encodeURIComponent(userId)}`);
export const getInvitation = (id) => api(`/api/invitations/${encodeURIComponent(id)}`);
export const getInvitationBySlug = (slug) => api(`/api/links/common/${encodeURIComponent(slug)}`);
export const createInvitation = (data) => api('/api/invitations', json(data));
export const updateInvitation = (id, data) => api(`/api/invitations/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(data) });
export const deleteInvitation = (id) => api(`/api/invitations/${encodeURIComponent(id)}`, { method: 'DELETE' });
export const getGuests = (invitationId) => api(`/api/invitations/${encodeURIComponent(invitationId)}/guests`);
export const addGuest = (invitationId, input) => api(`/api/invitations/${encodeURIComponent(invitationId)}/guests`, json({ input }));
export async function addGuests(invitationId, inputs) {
    const path = `/api/invitations/${encodeURIComponent(invitationId)}/guests`;
    const created = [];
    for (let index = 0; index < inputs.length; index += 100) {
        const batch = inputs.slice(index, index + 100);
        created.push(...await api(path, json({ inputs: batch })));
    }
    return created;
}
export const updateGuest = (guestId, data) => api(`/api/guests/${encodeURIComponent(guestId)}`, { method: 'PATCH', body: JSON.stringify(data) });
export const revokeGuestLink = (guestId) => updateGuest(guestId, { revoked: true });
export const deleteGuest = (guestId) => api(`/api/guests/${encodeURIComponent(guestId)}`, { method: 'DELETE' });
export async function getGuestByToken(code) {
    var _a;
    const result = await api(`/api/links/guest/${encodeURIComponent(code)}`);
    return (_a = result === null || result === void 0 ? void 0 : result.guest) !== null && _a !== void 0 ? _a : null;
}
export const submitRsvp = (guestId, rsvp) => api(`/api/guests/${encodeURIComponent(guestId)}/rsvp`, json(rsvp));
export const submitCommonRsvp = (invitationId, rsvp) => api(`/api/invitations/${encodeURIComponent(invitationId)}/rsvps`, json(rsvp));

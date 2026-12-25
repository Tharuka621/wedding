import { dbAdapter } from '@/lib/db';
import { apiErrorResponse } from '@/lib/api-errors';
import { isAuthFailure, requireGuestOwner } from '@/lib/api-auth';
import { validateGuestPatch, validateHostRsvp } from '@/lib/api-validation';
import { getPartyLimit } from '@/lib/rsvp-rules';
export async function PATCH(request, { params }) {
    var _a;
    try {
        const { id } = await params;
        const owner = await requireGuestOwner(request, id);
        if (isAuthFailure(owner))
            return owner;
        const body = await request.json();
        const currentGuest = await dbAdapter.getGuest(id);
        const invitation = currentGuest ? await dbAdapter.getInvitation(currentGuest.invitationId) : null;
        if (!currentGuest || !invitation)
            return Response.json({ error: 'Guest not found.' }, { status: 404 });
        const invalid = validateGuestPatch(body, getPartyLimit(invitation.customData.maxPartySize));
        if (invalid)
            return Response.json({ error: invalid }, { status: 400 });
        const guestBody = body;
        const patch = {};
        for (const key of ['name', 'phone', 'email', 'revoked'])
            if (key in guestBody)
                patch[key] = guestBody[key];
        if ('maxPartySize' in guestBody) {
            if (guestBody.maxPartySize != null && Number(guestBody.maxPartySize) > ((_a = invitation.customData.maxPartySize) !== null && _a !== void 0 ? _a : 6))
                return Response.json({ error: 'A guest limit cannot exceed the invitation limit.' }, { status: 400 });
            patch.maxPartySize = guestBody.maxPartySize == null ? undefined : Number(guestBody.maxPartySize);
        }
        // The host records a reply given by phone or in person. The RSVP deadline is only for guests.
        if ('rsvpStatus' in guestBody) {
            const guestLimit = 'maxPartySize' in patch ? patch.maxPartySize : currentGuest.maxPartySize;
            const invalidRsvp = validateHostRsvp(guestBody, getPartyLimit(invitation.customData.maxPartySize, guestLimit));
            if (invalidRsvp)
                return Response.json({ error: invalidRsvp }, { status: 400 });
            const noReply = guestBody.rsvpStatus === 'pending';
            patch.rsvpStatus = guestBody.rsvpStatus;
            patch.partySize = noReply ? undefined : guestBody.rsvpStatus === 'attending' ? guestBody.partySize : 0;
            patch.respondedAt = noReply ? undefined : new Date().toISOString();
        }
        const updatedGuest = await dbAdapter.updateGuest(id, patch);
        return updatedGuest ? Response.json(updatedGuest) : Response.json({ error: 'Guest not found.' }, { status: 404 });
    }
    catch (error) {
        const invalidJson = error instanceof SyntaxError;
        return apiErrorResponse('PATCH /api/guests/[id]', error, invalidJson ? 'Request body must be valid JSON.' : 'Could not update the guest.', invalidJson ? 400 : 500);
    }
}
export async function DELETE(request, { params }) {
    try {
        const { id } = await params;
        const owner = await requireGuestOwner(request, id);
        if (isAuthFailure(owner))
            return owner;
        return await dbAdapter.deleteGuest(id) ? new Response(null, { status: 204 }) : Response.json({ error: 'Guest not found.' }, { status: 404 });
    }
    catch (error) {
        return apiErrorResponse('DELETE /api/guests/[id]', error, 'Could not delete the guest.');
    }
}

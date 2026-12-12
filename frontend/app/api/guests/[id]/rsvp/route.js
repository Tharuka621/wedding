import { dbAdapter } from '@/lib/db';
import { apiErrorResponse } from '@/lib/api-errors';
import { allowRateLimit, rateLimitedResponse } from '@/lib/rate-limit';
import { getPartyLimit, isRsvpClosed } from '@/lib/rsvp-rules';
import { validateRsvp } from '@/lib/api-validation';
export async function POST(request, { params }) {
    var _a, _b;
    try {
        if (!allowRateLimit(request.headers, 'guest-rsvp', 5))
            return rateLimitedResponse();
        const { id } = await params;
        const guest = await dbAdapter.getGuest(id);
        if (!guest || guest.revoked)
            return Response.json({ error: 'Invitation not found.' }, { status: 404 });
        const invitation = await dbAdapter.getInvitation(guest.invitationId);
        if (!invitation || invitation.status !== 'published')
            return Response.json({ error: 'Invitation not found.' }, { status: 404 });
        if (isRsvpClosed(invitation.customData.rsvpDeadline))
            return Response.json({ error: 'RSVP closed.' }, { status: 409 });
        const partyLimit = getPartyLimit(invitation.customData.maxPartySize, guest.maxPartySize);
        const body = await request.json();
        const invalid = validateRsvp(body, partyLimit);
        if (invalid)
            return Response.json({ error: invalid }, { status: 400 });
        const validBody = body;
        const updated = await dbAdapter.updateGuest(id, { rsvpStatus: validBody.rsvpStatus, partySize: (_a = validBody.partySize) !== null && _a !== void 0 ? _a : 0, rsvpMessage: ((_b = validBody.rsvpMessage) === null || _b === void 0 ? void 0 : _b.trim()) || undefined, respondedAt: new Date().toISOString() });
        return updated ? Response.json(updated) : Response.json({ error: 'Invitation not found.' }, { status: 404 });
    }
    catch (error) {
        const invalidJson = error instanceof SyntaxError;
        return apiErrorResponse('POST /api/guests/[id]/rsvp', error, invalidJson ? 'Request body must be valid JSON.' : 'Could not save your RSVP.', invalidJson ? 400 : 500);
    }
}

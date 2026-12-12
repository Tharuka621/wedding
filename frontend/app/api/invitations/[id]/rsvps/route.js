import { dbAdapter } from '@/lib/db';
import { createGuestLink } from '@/lib/links';
import { apiErrorResponse } from '@/lib/api-errors';
import { allowRateLimit, rateLimitedResponse } from '@/lib/rate-limit';
import { getPartyLimit, isRsvpClosed } from '@/lib/rsvp-rules';
import { validateRsvp } from '@/lib/api-validation';
export async function POST(request, { params }) {
    var _a, _b, _c, _d, _e;
    try {
        if (!allowRateLimit(request.headers, 'common-rsvp', 5))
            return rateLimitedResponse();
        const { id } = await params;
        const invitation = await dbAdapter.getInvitation(id);
        if (!invitation || invitation.status !== 'published')
            return Response.json({ error: 'Invitation not found.' }, { status: 404 });
        if (isRsvpClosed(invitation.customData.rsvpDeadline))
            return Response.json({ error: 'RSVP closed.' }, { status: 409 });
        const partyLimit = getPartyLimit(invitation.customData.maxPartySize);
        const body = await request.json();
        const invalid = validateRsvp(body, partyLimit, true);
        if (invalid)
            return Response.json({ error: invalid }, { status: 400 });
        const validBody = body;
        const guest = await dbAdapter.insertGuest(id, { name: validBody.name.trim(), phone: (_b = (_a = validBody.phone) === null || _a === void 0 ? void 0 : _a.trim()) !== null && _b !== void 0 ? _b : '', email: (_c = validBody.email) === null || _c === void 0 ? void 0 : _c.trim() });
        await createGuestLink(guest.id);
        const updated = await dbAdapter.updateGuest(guest.id, { rsvpStatus: validBody.rsvpStatus, partySize: (_d = validBody.partySize) !== null && _d !== void 0 ? _d : 0, rsvpMessage: ((_e = validBody.rsvpMessage) === null || _e === void 0 ? void 0 : _e.trim()) || undefined, respondedAt: new Date().toISOString() });
        return Response.json(updated, { status: 201 });
    }
    catch (error) {
        const invalidJson = error instanceof SyntaxError;
        return apiErrorResponse('POST /api/invitations/[id]/rsvps', error, invalidJson ? 'Request body must be valid JSON.' : 'Could not save your RSVP.', invalidJson ? 400 : 500);
    }
}

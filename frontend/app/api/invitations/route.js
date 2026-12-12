import { dbAdapter } from '@/lib/db';
import { apiErrorResponse } from '@/lib/api-errors';
import { isAuthFailure, requireApiUser } from '@/lib/api-auth';
import { isRecord, validateInvitationCustomData } from '@/lib/api-validation';
import { canUseTemplate } from '@/lib/server/admin';
import { createOwnedInvitation } from '@/lib/server/customers';
import { withPhotoUrls } from '@/lib/server/invitation-photos';
export async function GET(request) {
    try {
        const user = await requireApiUser(request);
        if (isAuthFailure(user))
            return user;
        const owned = await dbAdapter.listInvitations(user.id);
        const guestsByInvitation = await dbAdapter.getGuestsByInvitation(owned.map((invitation) => invitation.id));
        const invitations = owned.map((invitation) => {
            const guests = guestsByInvitation.get(invitation.id);
            return Object.assign(withPhotoUrls(invitation), { guestCount: guests.length, rsvpCount: guests.filter((guest) => guest.rsvpStatus !== 'pending').length });
        });
        return Response.json(invitations);
    }
    catch (error) {
        return apiErrorResponse('GET /api/invitations', error, 'Could not load invitations.');
    }
}
export async function POST(request) {
    try {
        const user = await requireApiUser(request);
        if (isAuthFailure(user))
            return user;
        const input = await request.json();
        if (!isRecord(input) || typeof input.title !== 'string' || !input.title.trim() || input.title.length > 160 ||
            typeof input.templateId !== 'string' || !input.templateId.trim() || input.templateId.length > 100 ||
            typeof input.userId !== 'string' || !validateInvitationCustomData(input.customData) ||
            !['common', 'personal'].includes(String(input.type))) {
            return Response.json({ error: 'Invalid invitation data. Check required fields and maximum lengths.' }, { status: 400 });
        }
        if (input.userId !== user.id)
            return Response.json({ error: 'You cannot create an invitation for another user.' }, { status: 403 });
        const setting = (await dbAdapter.listTemplateSettings()).find((template) => template.id === input.templateId);
        if (setting && !setting.enabled)
            return Response.json({ error: 'This template is currently unavailable.' }, { status: 404 });
        const account = await dbAdapter.getAdminUser(user.id);
        if ((setting === null || setting === void 0 ? void 0 : setting.tier) === 'pro' && !canUseTemplate(account, setting.tier))
            return Response.json({ error: 'Upgrade to Pro to use this template.' }, { status: 403 });
        return Response.json(await createOwnedInvitation(user.id, input), { status: 201 });
    }
    catch (error) {
        const invalidJson = error instanceof SyntaxError;
        return apiErrorResponse('POST /api/invitations', error, invalidJson ? 'Request body must be valid JSON.' : 'Could not save the invitation.', invalidJson ? 400 : 500);
    }
}

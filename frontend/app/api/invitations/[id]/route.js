import { dbAdapter } from '@/lib/db';
import { apiErrorResponse } from '@/lib/api-errors';
import { isAuthFailure, requireInvitationOwner } from '@/lib/api-auth';
import { isRecord, validateInvitationCustomData, validateNewRsvpDeadline } from '@/lib/api-validation';
import { getPayment } from '@/lib/server/payments';
import { validateWhatsappMessages } from '@/lib/whatsapp-messages';
export async function GET(_request, { params }) {
    try {
        const { id } = await params;
        const owner = await requireInvitationOwner(_request, id);
        if (isAuthFailure(owner))
            return owner;
        const invitation = await dbAdapter.getInvitation(id);
        return invitation ? Response.json(invitation) : Response.json({ error: 'Invitation not found.' }, { status: 404 });
    }
    catch (error) {
        return apiErrorResponse('GET /api/invitations/[id]', error, 'Could not load the invitation.');
    }
}
export async function PATCH(request, { params }) {
    try {
        const { id } = await params;
        const owner = await requireInvitationOwner(request, id);
        if (isAuthFailure(owner))
            return owner;
        const body = await request.json();
        if (body?.status === 'published') {
            const payment = await getPayment(id);
            if (payment?.status !== 'approved')
                return Response.json({ error: 'Payment must be approved before publishing this invitation.' }, { status: 402 });
        }
        if (!isRecord(body) ||
            ('title' in body && (typeof body.title !== 'string' || !body.title.trim() || body.title.length > 160)) ||
            ('templateId' in body && (typeof body.templateId !== 'string' || !body.templateId.trim() || body.templateId.length > 100)) ||
            ('type' in body && !['common', 'personal'].includes(String(body.type))) ||
            ('status' in body && !['draft', 'published', 'archived'].includes(String(body.status))) ||
            ('slug' in body && body.slug !== null && (typeof body.slug !== 'string' || body.slug.length > 200)) ||
            ('customData' in body && !validateInvitationCustomData(body.customData)) ||
            ('whatsappMessages' in body && !validateWhatsappMessages(body.whatsappMessages)) ||
            ('userId' in body && body.userId !== owner.id)) {
            return Response.json({ error: 'Invalid invitation update. Check field types and maximum lengths.' }, { status: 400 });
        }
        const invalidDeadline = 'rsvpDeadline' in body ? validateNewRsvpDeadline(body.rsvpDeadline) : null;
        if (invalidDeadline)
            return Response.json({ error: invalidDeadline }, { status: 400 });
        const patch = Object.fromEntries(['title', 'templateId', 'type', 'status', 'slug', 'customData'].filter((key) => key in body).map((key) => [key, body[key]]));
        // The WhatsApp wording and the RSVP deadline are saved on their own, so the owner doesn't resend the whole invitation and its photos.
        if ('whatsappMessages' in body || 'rsvpDeadline' in body) {
            const current = await dbAdapter.getInvitation(id);
            const customData = patch.customData ?? current?.customData ?? {};
            patch.customData = {
                ...customData,
                ...('whatsappMessages' in body ? { whatsappMessages: { ...customData.whatsappMessages, ...body.whatsappMessages } } : {}),
                ...('rsvpDeadline' in body ? { rsvpDeadline: body.rsvpDeadline } : {}),
            };
        }
        const updated = await dbAdapter.updateInvitation(id, patch);
        return updated ? Response.json(updated) : Response.json({ error: 'Invitation not found.' }, { status: 404 });
    }
    catch (error) {
        const invalidJson = error instanceof SyntaxError;
        return apiErrorResponse('PATCH /api/invitations/[id]', error, invalidJson ? 'Request body must be valid JSON.' : 'Could not update the invitation.', invalidJson ? 400 : 500);
    }
}
export async function DELETE(request, { params }) {
    try {
        const { id } = await params;
        const owner = await requireInvitationOwner(request, id);
        if (isAuthFailure(owner))
            return owner;
        return await dbAdapter.deleteInvitation(id)
            ? new Response(null, { status: 204 })
            : Response.json({ error: 'Invitation not found.' }, { status: 404 });
    }
    catch (error) {
        return apiErrorResponse('DELETE /api/invitations/[id]', error, 'Could not delete the invitation.');
    }
}

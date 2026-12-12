import { requireAdmin, adminUnauthorized, logAudit } from '@/lib/server/admin';
import { dbAdapter } from '@/lib/db';
import { isRecord, validateInvitationCustomData } from '@/lib/api-validation';
export async function GET(_, { params }) { var _a; try {
    await requireAdmin();
    const { id } = await params;
    const i = await dbAdapter.getInvitation(id);
    return i ? Response.json(Object.assign(Object.assign({}, i), { guests: await dbAdapter.getGuests(id) })) : Response.json({ error: 'Invitation not found.' }, { status: 404 });
}
catch (e) {
    console.error('[admin invitation detail]', e);
    return (_a = adminUnauthorized(e)) !== null && _a !== void 0 ? _a : Response.json({ error: e instanceof Error ? e.message : 'Unable to load invitation.' }, { status: 500 });
} }
export async function PATCH(request, { params }) { var _a; try {
    const admin = await requireAdmin();
    const { id } = await params;
    let b;
    try {
        b = await request.json();
    }
    catch (_b) {
        return Response.json({ error: 'Invalid JSON.' }, { status: 400 });
    }
    if (!b || typeof b !== 'object')
        return Response.json({ error: 'Invalid input.' }, { status: 400 });
    const body = b;
    const current = await dbAdapter.getInvitation(id);
    if (!current)
        return Response.json({ error: 'Invitation not found.' }, { status: 404 });
    if (body.action === 'status') {
        if (!['draft', 'published', 'archived', 'suspended'].includes(String(body.status)) || typeof body.reason !== 'string' || body.reason.length > 500 || (body.status === 'suspended' && !body.reason.trim()))
            return Response.json({ error: 'Invalid status or suspension reason.' }, { status: 400 });
        const next = await dbAdapter.updateInvitation(id, { status: body.status, suspendedReason: body.status === 'suspended' ? body.reason.trim() : undefined });
        await logAudit(admin.id, 'invitation.status.changed', 'invitation', id, { before: current.status, after: body.status, reason: body.reason.trim() });
        return Response.json(next);
    }
    if (body.action === 'content') {
        if (typeof body.title !== 'string' || !body.title.trim() || body.title.length > 160 || typeof body.templateId !== 'string' || !body.templateId.trim() || body.templateId.length > 100 || !['common', 'personal'].includes(String(body.type)) || !isRecord(body.customData) || !validateInvitationCustomData(body.customData))
            return Response.json({ error: 'Invalid invitation data. Check required fields and maximum lengths.' }, { status: 400 });
        const next = await dbAdapter.updateInvitation(id, { title: body.title, templateId: body.templateId, type: body.type, customData: body.customData, lastEditedByAdmin: true });
        await logAudit(admin.id, 'invitation.edited', 'invitation', id, {});
        return Response.json(next);
    }
    return Response.json({ error: 'Unsupported action.' }, { status: 400 });
}
catch (e) {
    console.error('[admin invitation update]', e);
    return (_a = adminUnauthorized(e)) !== null && _a !== void 0 ? _a : Response.json({ error: e instanceof Error ? e.message : 'Unable to update invitation.' }, { status: 500 });
} }

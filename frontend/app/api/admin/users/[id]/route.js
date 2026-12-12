import { requireAdmin, adminUnauthorized, setUserPlan, setUserStatus, logAudit } from '@/lib/server/admin';
import { dbAdapter } from '@/lib/db';
import { CustomerError, deleteCustomerData } from '@/lib/server/customers';
import { withPhotoUrls } from '@/lib/server/invitation-photos';
export async function GET(_, { params }) { var _a; try {
    await requireAdmin();
    const { id } = await params;
    const user = await dbAdapter.getAdminUser(id);
    const invitations = await dbAdapter.listInvitations(id);
    const guests = await dbAdapter.getGuestsByInvitation(invitations.map(i => i.id));
    return user ? Response.json(Object.assign(Object.assign({}, user), { invitations: invitations.map(withPhotoUrls), responseActivity: invitations.flatMap(i => guests.get(i.id).filter(g => g.respondedAt).map(g => g.respondedAt)) })) : Response.json({ error: 'User not found.' }, { status: 404 });
}
catch (e) {
    console.error('[admin user detail]', e);
    return (_a = adminUnauthorized(e)) !== null && _a !== void 0 ? _a : Response.json({ error: e instanceof Error ? e.message : 'Unable to load user.' }, { status: 500 });
} }
export async function PATCH(request, { params }) { var _a; try {
    const admin = await requireAdmin();
    const { id } = await params;
    let body;
    try {
        body = await request.json();
    }
    catch (_b) {
        return Response.json({ error: 'Invalid JSON.' }, { status: 400 });
    }
    if (!body || typeof body !== 'object')
        return Response.json({ error: 'Invalid input.' }, { status: 400 });
    const b = body;
    if (b.action === 'plan') {
        if (!['free', 'pro'].includes(String(b.plan)) || !(b.plan_until === null || typeof b.plan_until === 'string'))
            return Response.json({ error: 'Invalid plan.' }, { status: 400 });
        const result = await setUserPlan(admin, id, b.plan, b.plan_until);
        return result ? Response.json(result) : Response.json({ error: 'User not found.' }, { status: 404 });
    }
    if (b.action === 'status') {
        if (!['active', 'suspended'].includes(String(b.status)) || typeof b.reason !== 'string' || b.reason.length > 500)
            return Response.json({ error: 'Invalid status or reason.' }, { status: 400 });
        const result = await setUserStatus(admin, id, b.status, b.reason);
        return result ? Response.json(result) : Response.json({ error: 'User not found.' }, { status: 404 });
    }
    if (typeof b.admin_notes === 'string' && b.admin_notes.length <= 4000) {
        const before = await dbAdapter.getAdminUser(id);
        const result = await dbAdapter.updateAdminUser(id, { admin_notes: b.admin_notes });
        if (before)
            await logAudit(admin.id, 'user.notes.updated', 'user', id, { before: before.admin_notes, after: b.admin_notes });
        return result ? Response.json(result) : Response.json({ error: 'User not found.' }, { status: 404 });
    }
    return Response.json({ error: 'Unsupported action.' }, { status: 400 });
}
catch (e) {
    console.error('[admin user update]', e);
    const message = e instanceof Error ? e.message : 'Unable to update user.';
    const status = ['You cannot demote yourself.', 'You cannot suspend yourself.', 'The last admin cannot be removed.', 'A suspension reason is required.'].includes(message) ? 400 : 500;
    return (_a = adminUnauthorized(e)) !== null && _a !== void 0 ? _a : Response.json({ error: message }, { status });
} }
export async function DELETE(request, { params }) { var _a; try {
    const admin = await requireAdmin();
    const { id } = await params;
    const body = await request.json().catch(() => null);
    return Response.json(await deleteCustomerData(admin, id, { confirmation: body === null || body === void 0 ? void 0 : body.confirmation, force: body === null || body === void 0 ? void 0 : body.force }));
}
catch (e) {
    if (e instanceof CustomerError)
        return Response.json({ error: e.message }, { status: e.status });
    console.error('[admin delete customer]', e);
    return (_a = adminUnauthorized(e)) !== null && _a !== void 0 ? _a : Response.json({ error: 'Unable to delete the customer data. Check that the backend is running, then try again.' }, { status: 500 });
} }

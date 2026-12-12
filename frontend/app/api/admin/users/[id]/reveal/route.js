import { requireAdmin, adminUnauthorized, logAudit } from '@/lib/server/admin';
import { dbAdapter } from '@/lib/db';
export async function POST(_, { params }) { var _a; try {
    const admin = await requireAdmin();
    const { id } = await params;
    const guest = await dbAdapter.getGuest(id);
    if (!guest)
        return Response.json({ error: 'Guest not found.' }, { status: 404 });
    await logAudit(admin.id, 'guest.phone.revealed', 'guest', id, {});
    return Response.json({ phone: guest.phone });
}
catch (e) {
    console.error('[admin reveal]', e);
    return (_a = adminUnauthorized(e)) !== null && _a !== void 0 ? _a : Response.json({ error: 'Unable to reveal phone.' }, { status: 500 });
} }

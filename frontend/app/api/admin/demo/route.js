import { requireAdmin, adminUnauthorized, logAudit } from '@/lib/server/admin';
import { dbAdapter } from '@/lib/db';
export async function DELETE(request) {
    var _a;
    try {
        const admin = await requireAdmin();
        const body = await request.json();
        if (body.confirm !== 'DELETE DEMO DATA')
            return Response.json({ error: 'Typed confirmation is required.' }, { status: 400 });
        const deleted = await dbAdapter.deleteDemoData();
        await logAudit(admin.id, 'demo.data.deleted', 'demo', 'all', deleted);
        return Response.json(deleted);
    }
    catch (error) {
        console.error('[admin demo]', error);
        return (_a = adminUnauthorized(error)) !== null && _a !== void 0 ? _a : Response.json({ error: 'Unable to delete demo data.' }, { status: 500 });
    }
}

import { requireAdmin, adminUnauthorized } from '@/lib/server/admin';
import { dbAdapter } from '@/lib/db';
export async function GET() { var _a; try {
    await requireAdmin();
    return Response.json(await dbAdapter.listAudit());
}
catch (e) {
    console.error('[admin audit]', e);
    return (_a = adminUnauthorized(e)) !== null && _a !== void 0 ? _a : Response.json({ error: 'Unable to load audit log.' }, { status: 500 });
} }

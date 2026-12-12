import { requireAdmin, adminUnauthorized, getStats } from '@/lib/server/admin';
export async function GET(request) { var _a, _b; try {
    await requireAdmin();
    const params = new URL(request.url).searchParams;
    const days = Number((_a = params.get('days')) !== null && _a !== void 0 ? _a : 30);
    if (![7, 30, 90].includes(days))
        return Response.json({ error: 'Date range must be 7, 30, or 90 days.' }, { status: 400 });
    return Response.json(await getStats(days, params.get('includeDemo') === '1'));
}
catch (e) {
    console.error('[admin stats]', e);
    return (_b = adminUnauthorized(e)) !== null && _b !== void 0 ? _b : Response.json({ error: 'Unable to load stats.' }, { status: 500 });
} }

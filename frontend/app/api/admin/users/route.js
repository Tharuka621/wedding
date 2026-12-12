import { requireAdmin, adminUnauthorized, listUsers } from '@/lib/server/admin';
import { createCustomer, CustomerError } from '@/lib/server/customers';
export async function GET(request) { var _a; try {
    await requireAdmin();
    const url = new URL(request.url);
    const page = Math.max(1, Number(url.searchParams.get('page') || 1));
    const users = await listUsers(url.searchParams.get('q') || '', url.searchParams.get('plan') || '', url.searchParams.get('status') || '', url.searchParams.get('includeDemo') === '1');
    return Response.json({ total: users.length, page, users: users.slice((page - 1) * 20, page * 20) });
}
catch (e) {
    console.error('[admin users]', e);
    return (_a = adminUnauthorized(e)) !== null && _a !== void 0 ? _a : Response.json({ error: 'Unable to load users.' }, { status: 500 });
} }
export async function POST(request) { var _a; try {
    const admin = await requireAdmin();
    const body = await request.json().catch(() => null);
    const name = typeof (body === null || body === void 0 ? void 0 : body.name) === 'string' ? body.name.trim() : '';
    const email = typeof (body === null || body === void 0 ? void 0 : body.email) === 'string' ? body.email.trim().toLowerCase() : '';
    const phone = typeof (body === null || body === void 0 ? void 0 : body.phone) === 'string' ? body.phone.trim() : '';
    if (!name || name.length > 120 || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || phone.length > 40)
        return Response.json({ error: 'Enter a customer name and a valid email address.' }, { status: 400 });
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin;
    return Response.json(await createCustomer(admin, { name, email, phone }, siteUrl), { status: 201 });
}
catch (e) {
    if (e instanceof CustomerError)
        return Response.json({ error: e.message }, { status: e.status });
    console.error('[admin create customer]', e);
    return (_a = adminUnauthorized(e)) !== null && _a !== void 0 ? _a : Response.json({ error: 'Unable to create the customer. Check that the backend is running.' }, { status: 500 });
} }

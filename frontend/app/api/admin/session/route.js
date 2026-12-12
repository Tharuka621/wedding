import { NextResponse } from 'next/server';
import { createAdminToken, ADMIN_COOKIE_NAME } from '@/lib/server/admin';
import { dbAdapter } from '@/lib/db';
import { passwordMatches } from '@/lib/server/passwords';
export async function POST(request) {
    let body;
    try {
        body = await request.json();
    }
    catch {
        return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
    }
    if (!body || typeof body !== 'object' || !('email' in body) || !('password' in body))
        return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
    if (typeof body.email !== 'string' || typeof body.password !== 'string')
        return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
    let admin;
    try {
        admin = await dbAdapter.findUserByEmail(body.email.trim().toLowerCase());
    }
    catch (error) {
        console.error('[admin session] Database lookup failed:', error);
        return NextResponse.json({ error: 'Authentication service is unavailable.' }, { status: 503 });
    }
    if (!admin || admin.role !== 'admin' || admin.status !== 'active' || !passwordMatches(body.password, admin.password_hash))
        return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
    await dbAdapter.touchLogin(admin.id);
    const response = NextResponse.json({ ok: true, user: { id: admin.id, name: admin.name, email: admin.email } });
    response.cookies.set(ADMIN_COOKIE_NAME, createAdminToken(admin.id), { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict', path: '/', maxAge: 60 * 60 * 8 });
    return response;
}
export async function DELETE() { const response = NextResponse.json({ ok: true }); response.cookies.delete(ADMIN_COOKIE_NAME); return response; }

import { NextResponse } from 'next/server';
import { randomBytes } from 'node:crypto';
import { cookies } from 'next/headers';
import { dbAdapter } from '@/lib/db';
import { currentUser, USER_COOKIE, userToken } from '@/lib/server/user-session';
import { RESET_COOKIE, verifiedResetEmail } from '@/lib/server/password-reset';
import { hashPassword, isValidPassword, passwordMatches } from '@/lib/server/passwords';
function session(user) {
    if (!user)
        return NextResponse.json({ error: 'User not found.' }, { status: 404 });
    const response = NextResponse.json({ user: { id: user.id, name: user.name, email: user.email, phone: user.phone, provider: user.provider, role: user.role, last_login_at: user.last_login_at } });
    response.cookies.set(USER_COOKIE, userToken(user.id), { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: 30 * 86400 });
    return response;
}
/** Sets a new password. currentPassword is checked when given; it is left out only after a verified reset code. */
async function changePassword(email, password, currentPassword) {
    if (!isValidPassword(password))
        return Response.json({ error: 'The new password must be at least 8 characters.' }, { status: 400 });
    const user = await dbAdapter.findUserByEmail(email);
    if (!user)
        return Response.json({ error: 'No account found for this email address.' }, { status: 404 });
    if (currentPassword !== undefined && !passwordMatches(currentPassword, user.password_hash))
        return Response.json({ error: 'Current password is incorrect.' }, { status: 400 });
    await dbAdapter.setPasswordHash(user.id, hashPassword(password));
    await dbAdapter.clearTempPassword(user.id);
    return null;
}
export async function GET() {
    const user = await currentUser();
    return Response.json(user ? { id: user.id, name: user.name, email: user.email, phone: user.phone, provider: user.provider, role: user.role, last_login_at: user.last_login_at, password_is_temp: user.password_is_temp === 1 } : null);
}
export async function PATCH(request) {
    const user = await currentUser();
    if (!user)
        return Response.json({ error: 'Authentication required.' }, { status: 401 });
    let body;
    try {
        body = await request.json();
    }
    catch {
        return Response.json({ error: 'Invalid request.' }, { status: 400 });
    }
    try {
        if (typeof body.name === 'string' && typeof body.phone === 'string') {
            if (!body.name.trim() || body.name.length > 120 || body.phone.length > 40)
                return Response.json({ error: 'Invalid profile.' }, { status: 400 });
            const updated = await dbAdapter.updateProfile(user.id, body.name.trim(), body.phone.trim());
            return session(updated);
        }
        if (typeof body.currentPassword !== 'string' || typeof body.nextPassword !== 'string' || body.nextPassword.length < 8)
            return Response.json({ error: 'Current password is incorrect or the new password is too short.' }, { status: 400 });
        const failed = await changePassword(user.email, body.nextPassword, body.currentPassword);
        return failed ?? Response.json({ ok: true });
    }
    catch (error) {
        console.error('[api auth] profile update failed', error);
        return Response.json({ error: 'Database is unavailable. Please try again shortly.' }, { status: 503 });
    }
}
export async function POST(request) {
    try {
        const body = await request.json();
        if (body.action === 'logout') {
            const r = NextResponse.json({ ok: true });
            r.cookies.delete(USER_COOKIE);
            return r;
        }
        if (body.action === 'reset-password') {
            const email = verifiedResetEmail((await cookies()).get(RESET_COOKIE)?.value ?? '');
            if (!email || email !== body.email || typeof body.password !== 'string' || body.password.length < 8 || body.password.length > 200)
                return Response.json({ error: 'Password reset verification expired. Verify your email again.' }, { status: 403 });
            const failed = await changePassword(email, body.password);
            if (failed)
                return failed;
            const r = NextResponse.json({ ok: true });
            r.cookies.delete(RESET_COOKIE);
            return r;
        }
        const action = String(body.action ?? '');
        if (action === 'signup' || action === 'login') {
            const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
            const password = typeof body.password === 'string' ? body.password : '';
            if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 8 || password.length > 200)
                return Response.json({ error: 'Enter a valid email and password of at least 8 characters.' }, { status: 400 });
            const existing = await dbAdapter.findUserByEmail(email);
            if (action === 'signup') {
                const verifiedEmail = verifiedResetEmail((await cookies()).get(RESET_COOKIE)?.value ?? '');
                if (verifiedEmail !== email)
                    return Response.json({ error: 'Verify your email address before creating an account.' }, { status: 403 });
                if (existing || typeof body.name !== 'string' || !body.name.trim() || body.name.length > 120)
                    return Response.json({ error: 'Account already exists or profile is invalid.' }, { status: 400 });
                const user = await dbAdapter.createUser({ id: randomBytes(16).toString('hex'), name: body.name.trim(), email, provider: 'email', passwordHash: hashPassword(password) });
                const r = session(user);
                r.cookies.delete(RESET_COOKIE);
                return r;
            }
            if (!existing || existing.status !== 'active' || !passwordMatches(password, existing.password_hash))
                return Response.json({ error: 'Invalid email or password.' }, { status: 401 });
            await dbAdapter.touchLogin(existing.id);
            return session(await dbAdapter.getAdminUser(existing.id));
        }
        if (action === 'google') {
            return Response.json({ error: 'Google authentication is not configured.' }, { status: 503 });
        }
        if (action === 'phone') {
            return Response.json({ error: 'Phone authentication is not configured.' }, { status: 503 });
        }
        return Response.json({ error: 'Unsupported authentication action.' }, { status: 400 });
    }
    catch (error) {
        console.error('[api auth]', error);
        return Response.json({ error: 'Unable to authenticate.' }, { status: 500 });
    }
}

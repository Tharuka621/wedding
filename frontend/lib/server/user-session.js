import 'server-only';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import { dbAdapter } from '@/lib/db';
import { secretFor } from '@/lib/server/secrets';
export const USER_COOKIE = 'invite_user_session';
const secret = () => secretFor('user-session');
export function userToken(id) { const payload = `${id}.${Date.now() + 30 * 86400000}`; return `${payload}.${createHmac('sha256', secret()).update(payload).digest('hex')}`; }
export async function userFromToken(token) {
    const split = token.lastIndexOf('.');
    if (split < 1)
        return null;
    const payload = token.slice(0, split);
    const payloadSplit = payload.lastIndexOf('.');
    if (payloadSplit < 1)
        return null;
    const id = payload.slice(0, payloadSplit);
    if (Number(payload.slice(payloadSplit + 1)) < Date.now())
        return null;
    const actual = Buffer.from(token.slice(split + 1));
    const expected = Buffer.from(createHmac('sha256', secret()).update(payload).digest('hex'));
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected))
        return null;
    const user = await dbAdapter.getAdminUser(id);
    return user?.status === 'active' ? user : null;
}
export async function currentUser() {
    const token = (await cookies()).get(USER_COOKIE)?.value ?? '';
    return userFromToken(token);
}

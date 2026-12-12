import 'server-only';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { secretFor } from '@/lib/server/secrets';
export const RESET_COOKIE = 'invite_password_reset';
const key = () => secretFor('password-reset');
export function resetToken(email) { const value = `${email}:${Date.now() + 10 * 60000}`; return `${Buffer.from(value).toString('base64url')}.${createHmac('sha256', key()).update(value).digest('hex')}`; }
export function verifiedResetEmail(token) {
    const split = token.lastIndexOf('.');
    if (split < 1)
        return null;
    const value = Buffer.from(token.slice(0, split), 'base64url').toString();
    const expected = Buffer.from(createHmac('sha256', key()).update(value).digest('hex'));
    const actual = Buffer.from(token.slice(split + 1));
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected))
        return null;
    const [email, expiry] = value.split(':');
    return Number(expiry) > Date.now() ? email : null;
}

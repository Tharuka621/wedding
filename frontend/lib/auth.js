// The server owns identity and credentials; localStorage is only a UI cache.
const STORAGE_KEY = 'auth:user';
// ─── Cookie Helpers ───────────────────────────────────────────────────────────
/**
 * Sets the auth cookie so `proxy.ts` can read it for route protection.
 * Uses `document.cookie` — only runs in the browser.
 */
// ─── localStorage Helpers ─────────────────────────────────────────────────────
export function getCurrentUser() {
    if (typeof window === 'undefined')
        return null;
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw)
            return null;
        const user = JSON.parse(raw);
        return user;
    }
    catch (_a) {
        return null;
    }
}
export function setCurrentUser(user) {
    if (typeof window === 'undefined')
        return;
    if (user) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(user));
    }
    else {
        localStorage.removeItem(STORAGE_KEY);
    }
    window.dispatchEvent(new CustomEvent('auth-change', { detail: user }));
}
export async function updateProfile(profile) {
    var _a, _b, _c;
    const current = getCurrentUser();
    if (!current)
        throw new Error('Please sign in again to update your profile.');
    const response = await fetch('/api/auth', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: profile.name, phone: (_a = profile.phone) !== null && _a !== void 0 ? _a : '' }) });
    const result = await response.json();
    if (!response.ok)
        throw new Error((_b = result.error) !== null && _b !== void 0 ? _b : 'Unable to update profile.');
    const updated = Object.assign(Object.assign(Object.assign({}, current), result.user), { avatar: ((_c = profile.avatar) === null || _c === void 0 ? void 0 : _c.trim()) || undefined });
    setCurrentUser(updated);
    return updated;
}
export async function changePassword(currentPassword, nextPassword) {
    var _a;
    const current = getCurrentUser();
    if (!current || current.provider !== 'email')
        throw new Error('Password changes are only available for email accounts.');
    const response = await fetch('/api/auth', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ currentPassword, nextPassword }) });
    const result = await response.json();
    if (!response.ok)
        throw new Error((_a = result.error) !== null && _a !== void 0 ? _a : 'Unable to change password.');
}
// ─── Helpers ──────────────────────────────────────────────────────────────────
async function authenticate(body) {
    var _a;
    const response = await fetch('/api/auth', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const result = await response.json();
    if (!response.ok)
        throw new Error((_a = result.error) !== null && _a !== void 0 ? _a : 'Authentication failed.');
    const user = result.user;
    setCurrentUser(user);
    return user;
}
/**
 * Normalises a phone number to E.164 format for Sri Lanka.
 * 0771234567 → +94771234567
 * +94771234567 → +94771234567
 * 94771234567  → +94771234567
 */
function normalizePhone(phone) {
    const digits = phone.replace(/\D/g, '');
    if (digits.startsWith('94') && digits.length === 11)
        return `+${digits}`;
    if (digits.startsWith('0') && digits.length === 10)
        return `+94${digits.slice(1)}`;
    if (digits.length === 9)
        return `+94${digits}`;
    return phone.trim(); // Return as-is if format unrecognised
}
// ─── Auth Functions ───────────────────────────────────────────────────────────
/**
 * Signs in a user with email and password.
 * TODO: Replace with Supabase signInWithPassword().
 */
export async function signInWithEmail(email, password) {
    return authenticate({ action: 'login', email, password });
}
/**
 * Signs in via Google OAuth.
 * TODO: Replace with Supabase signInWithOAuth({ provider: 'google' }).
 */
export async function signInWithGoogle() {
    return authenticate({ action: 'google' });
}
/**
 * Sends a phone OTP to the given phone number.
 * TODO: Replace with Supabase signInWithOtp({ phone }) or Twilio/SMSC call.
 */
export async function sendPhoneOtp(phone) {
    var _a;
    const response = await fetch('/api/auth', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'phone', phone }) });
    const result = await response.json();
    if (!response.ok)
        throw new Error((_a = result.error) !== null && _a !== void 0 ? _a : 'Unable to send OTP.');
    return { success: true };
}
/**
 * Verifies the OTP for a phone sign-in.
 * TODO: Replace with Supabase verifyOtp({ phone, token, type: 'sms' }).
 */
export async function verifyPhoneOtp(phone, otp) {
    return authenticate({ action: 'phone', phone, otp: otp.trim(), verify: true });
}
/**
 * Creates a new account with email and password.
 * TODO: Replace with Supabase signUp({ email, password, options: { data: { full_name } } }).
 */
export async function signUpWithEmail(fullName, email, password) {
    return authenticate({ action: 'signup', name: fullName, email, password });
}
/** Resets an account password after the email OTP has been verified. */
export async function resetPasswordWithEmail(email, nextPassword) {
    var _a;
    const response = await fetch('/api/auth', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'reset-password', email: email.trim().toLowerCase(), password: nextPassword }) });
    const result = await response.json();
    if (!response.ok)
        throw new Error((_a = result.error) !== null && _a !== void 0 ? _a : 'Unable to reset password.');
}
/**
 * Signs the current user out.
 * TODO: Replace with Supabase signOut().
 */
export async function signOut() {
    await fetch('/api/auth', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'logout' }) });
    setCurrentUser(null);
}

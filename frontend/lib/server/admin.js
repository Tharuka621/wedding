import 'server-only';
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import { dbAdapter } from '@/lib/db';
import { HARDCODED_TEMPLATES } from '@/lib/mock-data';
import { secretFor } from '@/lib/server/secrets';
const ADMIN_COOKIE = 'invite_admin_session';
const secret = () => process.env.ADMIN_SESSION_SECRET || secretFor('admin-session');
function signature(id) { return createHmac('sha256', secret()).update(id).digest('hex'); }
export function createAdminToken(id) { return `${id}.${signature(id)}`; }
export function verifyAdminToken(token) {
    const separator = token.lastIndexOf('.');
    if (separator < 1)
        return false;
    const id = token.slice(0, separator);
    const given = Buffer.from(token.slice(separator + 1));
    const expected = Buffer.from(signature(id));
    return given.length === expected.length && timingSafeEqual(given, expected);
}
export async function requireAdmin() {
    var _a;
    const cookieJar = await cookies();
    const session = (_a = cookieJar.get(ADMIN_COOKIE)) === null || _a === void 0 ? void 0 : _a.value;
    if (!session || !verifyAdminToken(session))
        throw new Error('ADMIN_UNAUTHORIZED');
    const user = await dbAdapter.getAdminUser(session.slice(0, session.lastIndexOf('.')));
    if (!user || user.role !== 'admin' || user.status !== 'active' || process.env.NODE_ENV === 'production' && (user.id === 'admin-dev' || user.email === 'admin@invite.test' || user.is_demo))
        throw new Error('ADMIN_UNAUTHORIZED');
    return user;
}
export function adminUnauthorized(error) {
    return error instanceof Error && error.message === 'ADMIN_UNAUTHORIZED' ? Response.json({ error: 'Not found.' }, { status: 404 }) : null;
}
export async function logAudit(adminId, action, targetType, targetId, details = {}) {
    const entry = { id: randomBytes(12).toString('hex'), admin_id: adminId, action, target_type: targetType, target_id: targetId, details: JSON.stringify(details), created_at: new Date().toISOString() };
    await dbAdapter.addAudit(entry);
}
export function isPro(user) { return !!user && user.plan === 'pro' && (!user.plan_until || Date.parse(user.plan_until) > Date.now()); }
export function canUseTemplate(user, tier) { return !!user && (user.role === 'admin' || tier === 'free' || isPro(user)); }
export const ADMIN_COOKIE_NAME = ADMIN_COOKIE;
export async function listUsers(search = '', plan = '', status = '', includeDemo = false) {
    const q = search.trim().toLowerCase();
    return (await dbAdapter.listAdminUsers(includeDemo)).filter((u) => (!q || `${u.name} ${u.email} ${u.phone}`.toLowerCase().includes(q)) && (!plan || u.plan === plan) && (!status || u.status === status));
}
export async function getStats(days = 30, includeDemo = false) {
    const [users, invitations, customTemplates, audit] = await Promise.all([dbAdapter.listAdminUsers(includeDemo), dbAdapter.listAllInvitations(includeDemo), dbAdapter.listCustomTemplates(), dbAdapter.listAudit()]);
    const templates = [...HARDCODED_TEMPLATES, ...customTemplates];
    const guestsByInvitation = await dbAdapter.getGuestsByInvitation(invitations.map(i => i.id));
    const guests = invitations.flatMap(i => guestsByInvitation.get(i.id).map(g => (Object.assign(Object.assign({}, g), { invitationId: i.id }))));
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const first = new Date(today);
    first.setDate(first.getDate() - days + 1);
    const previous = new Date(first);
    previous.setDate(previous.getDate() - days);
    const dayKey = (date) => date.slice(0, 10);
    const daily = Array.from({ length: days }, (_, n) => { const d = new Date(first); d.setDate(first.getDate() + n); return { date: dayKey(d.toISOString()), signups: 0, invitations: 0 }; });
    const dailyMap = new Map(daily.map(d => [d.date, d]));
    for (const u of users) {
        const row = dailyMap.get(dayKey(u.created_at));
        if (row)
            row.signups++;
    }
    for (const i of invitations) {
        const row = dailyMap.get(dayKey(i.createdAt));
        if (row)
            row.invitations++;
    }
    const newUsers = users.filter(u => Date.parse(u.created_at) >= first.getTime()).length;
    const priorUsers = users.filter(u => Date.parse(u.created_at) >= previous.getTime() && Date.parse(u.created_at) < first.getTime()).length;
    const newInvitations = invitations.filter(i => Date.parse(i.createdAt) >= first.getTime()).length;
    const priorInvitations = invitations.filter(i => Date.parse(i.createdAt) >= previous.getTime() && Date.parse(i.createdAt) < first.getTime()).length;
    const replies = guests.filter(g => g.rsvpStatus !== 'pending');
    const repliesInRange = replies.filter(g => g.respondedAt && Date.parse(g.respondedAt) >= first.getTime()).length;
    const repliesPrior = replies.filter(g => g.respondedAt && Date.parse(g.respondedAt) >= previous.getTime() && Date.parse(g.respondedAt) < first.getTime()).length;
    const count = (items, values) => values.map(name => ({ name, value: items.filter(v => v === name).length }));
    const byStatus = count(invitations.map(i => i.status), ['draft', 'published', 'suspended', 'archived']);
    const monday = (date) => { const d = new Date(date); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return d; };
    const weeklyStatus = [];
    for (let week = monday(first); week <= today; week.setDate(week.getDate() + 7)) {
        const key = week.toISOString().slice(0, 10);
        weeklyStatus.push({ week: key, draft: 0, published: 0, suspended: 0 });
    }
    const weekMap = new Map(weeklyStatus.map(w => [w.week, w]));
    for (const i of invitations) {
        const created = new Date(i.createdAt);
        if (created < first || created > today)
            continue;
        const week = weekMap.get(monday(created).toISOString().slice(0, 10));
        if (week && i.status in week)
            week[i.status]++;
    }
    const rsvp = count(guests.map(g => g.rsvpStatus), ['attending', 'not_attending', 'maybe', 'pending']);
    const byPlan = count(users.map(u => u.plan), ['free', 'pro']);
    const byMethod = count(users.map(u => u.provider), ['email', 'phone', 'google']);
    const templateUsage = Array.from(new Set(invitations.map(i => i.templateId))).map(id => { var _a, _b; return ({ name: (_b = (_a = templates.find(t => t.id === id)) === null || _a === void 0 ? void 0 : _a.name) !== null && _b !== void 0 ? _b : id, value: invitations.filter(i => i.templateId === id).length }); }).sort((a, b) => b.value - a.value).slice(0, 8);
    const byCategory = Array.from(new Set(HARDCODED_TEMPLATES.map(t => t.category))).map(category => ({ name: category, value: invitations.filter(i => { var _a; return ((_a = templates.find(t => t.id === i.templateId)) === null || _a === void 0 ? void 0 : _a.category) === category; }).length }));
    const expiringPro = users.filter(u => u.plan === 'pro' && u.plan_until && Date.parse(u.plan_until) >= Date.now() && Date.parse(u.plan_until) <= Date.now() + 30 * 86400000).map(u => ({ id: u.id, name: u.name, plan_until: u.plan_until }));
    const lowOpens = invitations.map(i => ({ i, guests: guestsByInvitation.get(i.id) })).filter(({ guests }) => guests.length >= 20 && guests.every(g => !g.openedAt)).map(({ i }) => ({ id: i.id, title: i.title }));
    const recentActivity = [...users.filter(u => Date.parse(u.created_at) >= first.getTime()).map(u => ({ kind: 'signup', label: `${u.name} signed up`, created_at: u.created_at })), ...invitations.filter(i => Date.parse(i.createdAt) >= first.getTime()).map(i => ({ kind: 'invitation', label: `${i.title} was created`, created_at: i.createdAt })), ...audit.slice(0, 30).map(a => ({ kind: a.action, label: `${a.action} · ${a.target_type} ${a.target_id}`, created_at: a.created_at }))].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at)).slice(0, 10);
    return { users: users.length, newUsers, priorUsers, pro: users.filter(isPro).length, suspended: users.filter(u => u.status === 'suspended').length, invitations: invitations.length, newInvitations, priorInvitations, guests: guests.length, responses: replies.length, responsesInRange: repliesInRange, responsesPrior: repliesPrior, byStatus, weeklyStatus, rsvp, byPlan, byMethod, daily, templateUsage, byCategory, expiringPro, lowOpens, recentActivity, attentionUsers: users.filter(u => u.status === 'suspended').length, attentionInvitations: invitations.filter(i => i.status === 'suspended').length };
}
export async function setUserPlan(admin, id, plan, planUntil) {
    if (admin.id === id && plan !== 'pro')
        throw new Error('You cannot demote yourself.');
    const user = await dbAdapter.getAdminUser(id);
    if (!user)
        return null;
    const updated = await dbAdapter.updateAdminUser(id, { plan, plan_until: plan === 'free' ? null : planUntil });
    await logAudit(admin.id, 'user.plan.changed', 'user', id, { before: { plan: user.plan, plan_until: user.plan_until }, after: { plan: updated === null || updated === void 0 ? void 0 : updated.plan, plan_until: updated === null || updated === void 0 ? void 0 : updated.plan_until } });
    return updated;
}
export async function setUserStatus(admin, id, status, reason) {
    if (admin.id === id && status === 'suspended')
        throw new Error('You cannot suspend yourself.');
    const user = await dbAdapter.getAdminUser(id);
    if (!user)
        return null;
    if (user.role === 'admin' && status === 'suspended' && await dbAdapter.countAdmins() <= 1)
        throw new Error('The last admin cannot be removed.');
    if (status === 'suspended' && !reason.trim())
        throw new Error('A suspension reason is required.');
    const updated = await dbAdapter.updateAdminUser(id, { status });
    await logAudit(admin.id, `user.${status}`, 'user', id, { reason });
    return updated;
}
export async function invitations() {
    const all = await dbAdapter.listAllInvitations();
    const guests = await dbAdapter.getGuestsByInvitation(all.map(i => i.id));
    return all.map(i => (Object.assign(Object.assign({}, i), { guests: guests.get(i.id) })));
}

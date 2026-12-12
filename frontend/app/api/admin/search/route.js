import { requireAdmin, adminUnauthorized } from '@/lib/server/admin';
import { dbAdapter } from '@/lib/db';
export async function GET(request) {
    try {
        await requireAdmin();
        const q = (new URL(request.url).searchParams.get('q') ?? '').trim().toLowerCase();
        if (q.length < 2)
            return Response.json({ users: [], invitations: [] });
        const [allUsers, allInvitations] = await Promise.all([dbAdapter.listAdminUsers(), dbAdapter.listAllInvitations()]);
        const ownerName = new Map(allUsers.map(u => [u.id, u.name]));
        const users = allUsers.filter(u => `${u.name} ${u.email} ${u.phone}`.toLowerCase().includes(q)).slice(0, 5).map(u => ({ id: u.id, label: u.name, detail: u.email, href: `/admin/users/${u.id}` }));
        const invitations = allInvitations.filter(i => `${i.title} ${ownerName.get(i.userId) ?? ''}`.toLowerCase().includes(q)).slice(0, 5).map(i => ({ id: i.id, label: i.title, detail: ownerName.get(i.userId) ?? i.userId, href: `/admin/invitations/${i.id}` }));
        return Response.json({ users, invitations });
    }
    catch (e) {
        console.error('[admin search]', e);
        return adminUnauthorized(e) ?? Response.json({ error: 'Unable to search.' }, { status: 500 });
    }
}

import { requireAdmin, adminUnauthorized } from '@/lib/server/admin';
import { dbAdapter } from '@/lib/db';
import { withPhotoUrls } from '@/lib/server/invitation-photos';
export async function GET(request) {
    try {
        await requireAdmin();
        const invitations = await dbAdapter.listAllInvitations(new URL(request.url).searchParams.get('includeDemo') === '1');
        const guests = await dbAdapter.getGuestsByInvitation(invitations.map(i => i.id));
        return Response.json(invitations.map(i => ({ ...withPhotoUrls(i), guests: guests.get(i.id) })));
    }
    catch (e) {
        console.error('[admin invitations]', e);
        return adminUnauthorized(e) ?? Response.json({ error: 'Unable to load invitations.' }, { status: 500 });
    }
}

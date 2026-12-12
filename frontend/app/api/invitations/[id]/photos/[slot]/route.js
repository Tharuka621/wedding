import { dbAdapter } from '@/lib/db';
import { requireInvitationOwner, isAuthFailure } from '@/lib/api-auth';
import { requireAdmin } from '@/lib/server/admin';
import { storedPhoto } from '@/lib/server/invitation-photos';

// Serves one photo of an invitation (see lib/server/invitation-photos.js).
// Anyone may see photos of a published invitation; drafts only their owner or an admin.
async function canView(request, invitation) {
  if (invitation.status === 'published') return true;
  if (!isAuthFailure(await requireInvitationOwner(request, invitation.id))) return true;
  try {
    await requireAdmin();
    return true;
  } catch {
    return false;
  }
}

export async function GET(request, { params }) {
  const { id, slot } = await params;
  if (!/^\w{1,20}$/.test(slot)) return new Response('Not found.', { status: 404 });
  const invitation = await dbAdapter.getInvitation(id);
  const value = invitation ? storedPhoto(invitation, slot) : null;
  if (!value || !(await canView(request, invitation))) return new Response('Not found.', { status: 404 });
  if (/^https?:\/\//i.test(value)) return Response.redirect(value, 302);
  const match = /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/.exec(value);
  if (!match) return new Response('Not found.', { status: 404 });
  return new Response(Buffer.from(match[2], 'base64'), {
    headers: {
      'Content-Type': match[1],
      // The link carries a version of the photo (?v=), so a changed photo gets a new link.
      'Cache-Control': invitation.status === 'published' ? 'public, max-age=86400' : 'private, max-age=86400',
      'Content-Security-Policy': "sandbox; default-src 'none'",
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

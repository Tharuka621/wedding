import { headers } from 'next/headers';
import { PublicInvitationPage } from '@/components/invitations/public-invitation-page';
import { FrameMessageBuffer } from '@/components/invitations/frame-message-buffer';
import { resolveGuestLink } from '@/lib/links';
import { guestByCode, invitationById, publicDesign } from '@/lib/server/public-invitation';
import { allowRateLimit } from '@/lib/rate-limit';
function notFoundPage() {
    return <main className="iv-state-page"><div className="iv-state-icon" aria-hidden="true">✉</div><p className="iv-kicker">Invitely</p><h1>Invitation not available</h1><p>This invitation link may be incorrect or no longer available. Please check the link or contact your host.</p></main>;
}
export async function generateMetadata({ params }) {
    const { code } = await params;
    const guest = await guestByCode(code);
    const invitation = guest && !guest.revoked ? await invitationById(guest.invitationId) : null;
    if (!guest || !invitation || invitation.status !== 'published')
        return {
            title: 'Invitation not available',
            description: 'This invitation link may be incorrect or no longer available.',
            robots: { index: false, follow: false },
            openGraph: { title: 'Invitation not available', description: 'This invitation link may be incorrect or no longer available.', type: 'website' },
            twitter: { card: 'summary_large_image', title: 'Invitation not available', description: 'This invitation link may be incorrect or no longer available.' },
        };
    const eventTitle = invitation.customData.eventTitle || invitation.title;
    const title = `${guest.name}, you're invited to ${eventTitle}`;
    const description = [invitation.customData.date, invitation.customData.venue].filter(Boolean).join(' · ');
    return {
        title,
        description,
        robots: { index: false, follow: false },
        openGraph: { title, description, type: 'website', url: `/s/${encodeURIComponent(code)}` },
        twitter: { card: 'summary_large_image', title, description },
    };
}
export default async function Page({ params }) {
    const { code } = await params;
    const requestHeaders = await headers();
    if (!allowRateLimit(requestHeaders, 'guest-link-page', 60))
        return notFoundPage();
    const resolved = await resolveGuestLink(code);
    if (!resolved)
        return notFoundPage();
    const invitation = { id: resolved.invitation.id, slug: resolved.invitation.slug, title: resolved.invitation.title, templateId: resolved.invitation.templateId, customData: resolved.invitation.customData };
    const guest = {
        id: resolved.guest.id, name: resolved.guest.name, rsvpStatus: resolved.guest.rsvpStatus,
        partySize: resolved.guest.partySize, rsvpMessage: resolved.guest.rsvpMessage,
        maxPartySize: resolved.guest.maxPartySize, openedAt: resolved.guest.openedAt, respondedAt: resolved.guest.respondedAt,
    };
    const design = await publicDesign(invitation.templateId);
    return <>{design && <FrameMessageBuffer />}<PublicInvitationPage invitation={invitation} guest={guest} design={design}/></>;
}

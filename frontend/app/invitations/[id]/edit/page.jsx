import { InvitationEditPage } from '@/components/invitations/invitation-edit-page';
export const metadata = {
    title: 'Edit Invitation',
    robots: { index: false, follow: false },
};
export default async function Page({ params }) {
    const { id } = await params;
    return <InvitationEditPage invitationId={id}/>;
}

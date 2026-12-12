import { notFound } from 'next/navigation';
import { AdminInvitationEditor } from '@/components/admin-invitation-editor';
import { dbAdapter } from '@/lib/db';

export default async function Page({ params }) {
  const { id } = await params;
  const invitation = await dbAdapter.getInvitation(id);
  if (!invitation) notFound();
  const customTemplate = (await dbAdapter.listCustomTemplates()).find((item) => item.id === invitation.templateId);
  return <AdminInvitationEditor templateId={invitation.templateId} customTemplate={customTemplate} customerId={invitation.userId} invitation={invitation}/>;
}

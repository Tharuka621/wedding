import { notFound } from 'next/navigation';
import { AdminInvitationEditor } from '@/components/admin-invitation-editor';
import { isCustomTemplateId } from '@/lib/custom-template-render';
import { dbAdapter } from '@/lib/db';

export default async function Page({ params, searchParams }) {
  const { id } = await params;
  const { template, package: packageCode } = await searchParams;
  if (!await dbAdapter.getAdminUser(id) || typeof template !== 'string') notFound();
  const customTemplate = isCustomTemplateId(template) ? (await dbAdapter.listCustomTemplates()).find((item) => item.id === template) : undefined;
  if (isCustomTemplateId(template) && !customTemplate) notFound();
  return <AdminInvitationEditor templateId={template} customTemplate={customTemplate} customerId={id} packageCode={typeof packageCode === 'string' ? packageCode : 'standard'}/>;
}

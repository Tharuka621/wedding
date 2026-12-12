import { notFound } from 'next/navigation';
import { AdminTemplatePreview } from '@/components/admin-template-preview';
import { dbAdapter } from '@/lib/db';

export default async function Page({ params }) {
  const { id } = await params;
  const template = await dbAdapter.getCustomTemplate(id);
  if (!template) notFound();
  return <AdminTemplatePreview template={{ id: template.id, name: template.name, colors: template.colors }}/>;
}

import { TemplateBuilderPage } from '@/components/templates/template-builder-page';
import { notFound } from 'next/navigation';
import { getTemplate } from '@/components/templates/registry';
import { isCustomTemplateId } from '@/lib/custom-template-render';
import { dbAdapter } from '@/lib/db';
const findCustomTemplate = async (id) => (await dbAdapter.listCustomTemplates()).find((template) => template.id === id);
export async function generateMetadata({ params }) {
    const { id } = await params;
    const template = isCustomTemplateId(id) ? await findCustomTemplate(id) : getTemplate(id);
    if (!template)
        return { title: 'Template not found', robots: { index: false, follow: false } };
    const description = `${template.description}. Personalize the ${template.name} invitation template and share it with your guests.`;
    return {
        title: template.name,
        description,
        openGraph: { title: `${template.name} Invitation Template`, description, type: 'website' },
    };
}
export default async function Page({ params }) {
    const { id } = await params;
    const customTemplate = isCustomTemplateId(id) ? await findCustomTemplate(id) : undefined;
    if (isCustomTemplateId(id) && !customTemplate)
        notFound();
    return <TemplateBuilderPage templateId={id} customTemplate={customTemplate}/>;
}

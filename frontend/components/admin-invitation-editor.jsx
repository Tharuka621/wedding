'use client';
import { getTemplate, registerCustomTemplates } from '@/components/templates/registry';
import { TemplateEditor } from '@/components/templates/template-editor';

/** The customer editor, saving through the admin API into the customer's account. */
export function AdminInvitationEditor({ templateId, customTemplate, customerId, packageCode, invitation }) {
  if (customTemplate) registerCustomTemplates([customTemplate]);
  const template = getTemplate(templateId);
  if (!template) return <p role="alert">This design is unavailable.</p>;
  return <TemplateEditor template={template} invitation={invitation} packageCode={packageCode} adminFor={customerId}/>;
}

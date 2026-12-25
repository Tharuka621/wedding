import 'server-only';
import { cache } from 'react';
import { headers } from 'next/headers';
import { dbAdapter } from '@/lib/db';
import { isCustomTemplateId } from '@/lib/custom-template-render';

// A guest page asks for the same rows for its title and for its content. cache() runs each query once per page view.
export const invitationBySlug = cache((slug) => dbAdapter.getInvitationBySlug(slug));
export const invitationById = cache((id) => dbAdapter.getInvitation(id));
export const guestByCode = cache((code) => dbAdapter.getGuestByCode(code));

const DESIGN_TTL_MS = 60_000;
const designs = new Map();

/** The uploaded design an invitation uses, kept in memory for a minute because every guest needs the same one. */
async function loadDesign(templateId) {
  const saved = designs.get(templateId);
  if (saved && saved.expires > Date.now()) return saved.design;
  const template = await dbAdapter.getCustomTemplate(templateId);
  if (!template) return null;
  const design = { html: template.html, version: String(template.updatedAt).replace(/\D/g, '') };
  designs.set(templateId, { design, expires: Date.now() + DESIGN_TTL_MS });
  return design;
}

/** The design and the site's address, so the invitation is already in the first response and needs no second request. */
export async function publicDesign(templateId) {
  if (!isCustomTemplateId(templateId)) return null;
  const [design, requestHeaders] = await Promise.all([loadDesign(templateId), headers()]);
  const host = requestHeaders.get('x-forwarded-host') || requestHeaders.get('host');
  if (!design || !host) return null;
  const protocol = requestHeaders.get('x-forwarded-proto')?.split(',')[0] || 'http';
  return { ...design, origin: `${protocol}://${host}` };
}

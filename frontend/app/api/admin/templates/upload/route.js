import { requireAdmin, adminUnauthorized, logAudit } from '@/lib/server/admin';
import { dbAdapter } from '@/lib/db';
import { createCustomTemplateId, MAX_ZIP_BYTES, readTemplateZip, TemplateUploadError, validateTemplateDetails } from '@/lib/server/custom-templates';

export async function POST(request) {
  try {
    const admin = await requireAdmin();
    const form = await request.formData().catch(() => null);
    const file = form?.get('file');
    if (!form || !(file instanceof File) || !file.size) return Response.json({ error: 'Choose a ZIP file to upload.' }, { status: 400 });
    if (file.size > MAX_ZIP_BYTES) return Response.json({ error: 'The ZIP must be 4 MB or smaller.' }, { status: 413 });

    const details = Object.fromEntries(['name', 'category', 'description', 'primary', 'secondary', 'accent'].map((key) => [key, String(form.get(key) ?? '')]));
    const invalid = validateTemplateDetails(details);
    if (invalid) return Response.json({ error: invalid }, { status: 400 });

    const replaceId = String(form.get('replaceId') ?? '');
    if (replaceId && !await dbAdapter.getCustomTemplate(replaceId)) return Response.json({ error: 'Design not found.' }, { status: 404 });

    const { html, assets, skipped, warnings } = readTemplateZip(new Uint8Array(await file.arrayBuffer()));
    const id = replaceId || createCustomTemplateId();
    await dbAdapter.saveCustomTemplate({
      id,
      name: details.name.trim(),
      category: details.category,
      description: details.description.trim(),
      colors: { primary: details.primary, secondary: details.secondary, accent: details.accent },
      html,
      assets,
    });
    // New designs stay hidden until the admin has previewed them and turned them on.
    if (!replaceId) await dbAdapter.setTemplateSetting(id, false, 'free');
    await logAudit(admin.id, replaceId ? 'template.replaced' : 'template.uploaded', 'template', id, { name: details.name.trim(), files: assets.length + 1 });
    return Response.json({ id, files: assets.length + 1, skipped, warnings }, { status: replaceId ? 200 : 201 });
  } catch (error) {
    if (error instanceof TemplateUploadError) return Response.json({ error: error.message }, { status: 400 });
    console.error('[admin template upload]', error);
    return adminUnauthorized(error) ?? Response.json({ error: 'Unable to upload the design.' }, { status: 500 });
  }
}

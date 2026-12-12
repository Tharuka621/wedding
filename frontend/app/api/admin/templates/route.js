import { requireAdmin, adminUnauthorized, logAudit } from '@/lib/server/admin';
import { dbAdapter } from '@/lib/db';
import { HARDCODED_TEMPLATES } from '@/lib/mock-data';
import { customTemplateCatalog } from '@/lib/server/custom-templates';
export async function GET() { var _a; try {
    await requireAdmin();
    const settingsList = await dbAdapter.listTemplateSettings();
    const settings = new Map(settingsList.map(t => [t.id, t]));
    return Response.json([...(await customTemplateCatalog(settingsList)), ...HARDCODED_TEMPLATES.map(t => { var _a; return (Object.assign(Object.assign({}, t), ((_a = settings.get(t.id)) !== null && _a !== void 0 ? _a : { enabled: true, tier: 'free' }))); })]);
}
catch (e) {
    console.error('[admin templates]', e);
    return (_a = adminUnauthorized(e)) !== null && _a !== void 0 ? _a : Response.json({ error: 'Unable to load templates.' }, { status: 500 });
} }
export async function PATCH(request) { var _a; try {
    const admin = await requireAdmin();
    const b = await request.json();
    if (typeof b.id !== 'string' || !(HARDCODED_TEMPLATES.some(t => t.id === b.id) || await dbAdapter.getCustomTemplate(b.id)) || typeof b.enabled !== 'boolean' || !['free', 'pro'].includes(String(b.tier)))
        return Response.json({ error: 'Invalid template settings.' }, { status: 400 });
    const before = (await dbAdapter.listTemplateSettings()).find(t => t.id === b.id);
    await dbAdapter.setTemplateSetting(b.id, b.enabled, b.tier);
    await logAudit(admin.id, 'template.settings.changed', 'template', b.id, { before, after: { enabled: b.enabled, tier: b.tier } });
    return Response.json({ ok: true });
}
catch (e) {
    console.error('[admin templates]', e);
    return (_a = adminUnauthorized(e)) !== null && _a !== void 0 ? _a : Response.json({ error: 'Unable to update template.' }, { status: 500 });
} }
export async function DELETE(request) { var _a; try {
    const admin = await requireAdmin();
    const id = new URL(request.url).searchParams.get('id') || '';
    const template = await dbAdapter.getCustomTemplate(id);
    if (!template)
        return Response.json({ error: 'Design not found.' }, { status: 404 });
    const used = await dbAdapter.countInvitationsUsingTemplate(id);
    if (used)
        return Response.json({ error: `This design is used by ${used} invitation${used === 1 ? '' : 's'}. Turn it off to hide it from new customers instead.` }, { status: 409 });
    await dbAdapter.deleteCustomTemplate(id);
    await logAudit(admin.id, 'template.deleted', 'template', id, { name: template.name });
    return Response.json({ ok: true });
}
catch (e) {
    console.error('[admin templates]', e);
    return (_a = adminUnauthorized(e)) !== null && _a !== void 0 ? _a : Response.json({ error: 'Unable to delete design.' }, { status: 500 });
} }

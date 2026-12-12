import { dbAdapter } from '@/lib/db';
import { HARDCODED_TEMPLATES } from '@/lib/mock-data';
import { customTemplateCatalog } from '@/lib/server/custom-templates';
export async function GET() { const settingsList = await dbAdapter.listTemplateSettings(); const settings = new Map(settingsList.map(t => [t.id, t])); return Response.json([...(await customTemplateCatalog(settingsList)), ...HARDCODED_TEMPLATES.map((template, index) => { var _a; return (Object.assign(Object.assign({}, template), ((_a = settings.get(template.id)) !== null && _a !== void 0 ? _a : { enabled: true, tier: index % 6 === 5 ? 'pro' : 'free' }))); })].filter(template => template.enabled)); }

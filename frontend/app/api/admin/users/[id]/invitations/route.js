import { requireAdmin, adminUnauthorized, logAudit } from '@/lib/server/admin';
import { dbAdapter } from '@/lib/db';
import { isRecord, validateInvitationCustomData } from '@/lib/api-validation';
import { createOwnedInvitation } from '@/lib/server/customers';

export async function POST(request, { params }) {
  try {
    const admin = await requireAdmin();
    const { id } = await params;
    if (!await dbAdapter.getAdminUser(id)) return Response.json({ error: 'Customer not found.' }, { status: 404 });
    const input = await request.json().catch(() => null);
    if (!isRecord(input) || typeof input.title !== 'string' || !input.title.trim() || input.title.length > 160 ||
        typeof input.templateId !== 'string' || !input.templateId.trim() || input.templateId.length > 100 ||
        !['common', 'personal'].includes(String(input.type)) || !validateInvitationCustomData(input.customData)) {
      return Response.json({ error: 'Invalid invitation data. Check required fields and maximum lengths.' }, { status: 400 });
    }
    const created = await createOwnedInvitation(id, input);
    await dbAdapter.updateInvitation(created.id, { lastEditedByAdmin: true });
    await logAudit(admin.id, 'invitation.created.for.customer', 'invitation', created.id, { customer: id });
    return Response.json(created, { status: 201 });
  } catch (error) {
    console.error('[admin create invitation]', error);
    return adminUnauthorized(error) ?? Response.json({ error: 'Unable to create the invitation.' }, { status: 500 });
  }
}

import { requireAdmin, adminUnauthorized } from '@/lib/server/admin';
import { listCustomersReadyForDeletion } from '@/lib/server/customers';
import { listPaymentArchive } from '@/lib/server/payments';

export async function GET() {
  try {
    await requireAdmin();
    const [customers, archive] = await Promise.all([
      listCustomersReadyForDeletion(),
      listPaymentArchive().then((rows) => ({ ok: true, rows })).catch((error) => {
        console.error('[admin cleanup] payment archive failed', error);
        return { ok: false, rows: [] };
      }),
    ]);
    return Response.json({ customers, archive: archive.rows, archiveAvailable: archive.ok });
  } catch (error) {
    console.error('[admin cleanup]', error);
    return adminUnauthorized(error) ?? Response.json({ error: 'Unable to load customers.' }, { status: 500 });
  }
}

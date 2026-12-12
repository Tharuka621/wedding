import { NextResponse } from 'next/server';
import { adminUnauthorized, logAudit, requireAdmin } from '@/lib/server/admin';
import { dbAdapter } from '@/lib/db';
import { reviewPayment } from '@/lib/server/payments';

export async function PATCH(request, { params }) {
  try {
    const admin = await requireAdmin();
    const body = await request.json().catch(() => null);
    const status = body?.status;
    if (!['approved', 'rejected'].includes(status) || (body.adminNote !== undefined && typeof body.adminNote !== 'string')) {
      return NextResponse.json({ error: 'Invalid payment review.' }, { status: 400 });
    }
    const { id } = await params;
    const payment = await reviewPayment(id, status, body.adminNote?.slice(0, 2000), admin.id);
    if (!payment) return NextResponse.json({ error: 'Payment not found.' }, { status: 404 });
    // An approved payment publishes the invitation it paid for.
    if (status === 'approved') await dbAdapter.updateInvitation(payment.invitation_id, { status: 'published' });
    await logAudit(admin.id, `payment.${status}`, 'invitation', payment.invitation_id, { payment: id });
    return NextResponse.json(payment);
  } catch (error) {
    const unauthorized = adminUnauthorized(error);
    if (unauthorized) return unauthorized;
    console.error('[admin payments] review failed', error);
    return NextResponse.json({ error: 'Unable to review payment.' }, { status: 500 });
  }
}

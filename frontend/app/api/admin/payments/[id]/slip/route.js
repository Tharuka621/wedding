import { NextResponse } from 'next/server';
import { adminUnauthorized, requireAdmin } from '@/lib/server/admin';
import { getPaymentSlip } from '@/lib/server/payments';

export async function GET(_request, { params }) {
  try {
    await requireAdmin();
    const slip = await getPaymentSlip((await params).id);
    if (!slip) return NextResponse.json({ error: 'Payment slip not found.' }, { status: 404 });
    return NextResponse.json(slip, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    const unauthorized = adminUnauthorized(error);
    if (unauthorized) return unauthorized;
    console.error('[admin payments] slip read failed', error);
    return NextResponse.json({ error: 'Unable to load payment slip.' }, { status: 503 });
  }
}

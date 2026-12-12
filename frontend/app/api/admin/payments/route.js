import { NextResponse } from 'next/server';
import { adminUnauthorized, requireAdmin } from '@/lib/server/admin';
import { listPayments } from '@/lib/server/payments';

export async function GET() {
  try {
    await requireAdmin();
    return NextResponse.json(await listPayments());
  } catch (error) {
    const unauthorized = adminUnauthorized(error);
    if (unauthorized) return unauthorized;
    console.error('[admin payments] list failed', error);
    return NextResponse.json({ error: 'Unable to load payment submissions.' }, { status: 503 });
  }
}

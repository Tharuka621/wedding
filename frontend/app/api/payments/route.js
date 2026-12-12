import { NextResponse } from 'next/server';
import { currentUser } from '@/lib/server/user-session';
import { dbAdapter } from '@/lib/db';
import { createPayment, getPayment, MAX_SLIP_DATA_LENGTH, PACKAGES } from '@/lib/server/payments';

export async function GET(request) {
  const invitationId = new URL(request.url).searchParams.get('invitationId');
  if (!invitationId) return NextResponse.json({ error: 'Invitation is required.' }, { status: 400 });
  try {
    return NextResponse.json(await getPayment(invitationId));
  } catch (error) {
    console.error('[payments] read failed', error);
    return NextResponse.json({ error: 'Unable to load payment information.' }, { status: 503 });
  }
}

export async function POST(request) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  const body = await request.json().catch(() => null);
  const invitation = await dbAdapter.getInvitation(body?.invitationId);
  if (!invitation || invitation.userId !== user.id) {
    return NextResponse.json({ error: 'Invitation not found.' }, { status: 404 });
  }
  const { packageCode, slipData, slipName, slipType } = body;
  if (!PACKAGES[packageCode] || typeof slipData !== 'string' || !slipData || typeof slipName !== 'string' || typeof slipType !== 'string') {
    return NextResponse.json({ error: 'A valid package and payment slip are required.' }, { status: 400 });
  }
  if (slipData.length > MAX_SLIP_DATA_LENGTH) {
    return NextResponse.json({ error: 'The payment slip is too large. Upload a smaller photo or PDF.' }, { status: 413 });
  }
  try {
    const payment = await createPayment({ invitationId: invitation.id, userId: user.id, packageCode, slipData, slipName: slipName.slice(0, 255), slipType: slipType.slice(0, 100) });
    return NextResponse.json(payment, { status: 201 });
  } catch (error) {
    console.error('[payments] submit failed', error);
    return NextResponse.json({ error: 'Unable to save the payment submission.' }, { status: 503 });
  }
}

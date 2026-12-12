import { createPayment, getPayment, getPaymentSlip, listPayments, PACKAGES, reviewPayment, syncPaymentInvitation, syncPaymentOwner } from '../models/paymentModel.js';

export function paymentPackages(_request, response) {
  response.json(Object.entries(PACKAGES).map(([code, value]) => ({ code, ...value, currency: 'LKR' })));
}

export async function submitPayment(request, response) {
  const { invitationId, userId, packageCode, slipData, slipName, slipType, user, invitation } = request.body ?? {};
  if (!invitationId || !userId || !PACKAGES[packageCode] || !user || !invitation || typeof slipData !== 'string' ||
      slipData.length > 7_000_000 || typeof slipName !== 'string' || typeof slipType !== 'string') {
    return response.status(400).json({ error: 'A valid package and payment slip are required.' });
  }
  try {
    await syncPaymentOwner({ ...user, id: userId });
    await syncPaymentInvitation({ ...invitation, id: invitationId, userId });
    response.status(201).json(await createPayment({ invitationId, userId, packageCode, slipData, slipName, slipType }));
  } catch (error) {
    console.error('[payments] submit failed', error);
    response.status(503).json({ error: 'Unable to save the payment submission.' });
  }
}

export async function paymentDetails(request, response) {
  try {
    response.json(await getPayment(request.params.invitationId));
  } catch (error) {
    console.error('[payments] read failed', error);
    response.status(503).json({ error: 'Unable to load payment information.' });
  }
}

export async function adminPayments(_request, response) {
  try {
    response.json(await listPayments());
  } catch (error) {
    console.error('[payments] admin list failed', error);
    response.status(503).json({ error: 'Unable to load payment submissions.' });
  }
}

export async function adminReviewPayment(request, response) {
  const { status, adminNote, adminId } = request.body ?? {};
  if (!['approved', 'rejected'].includes(status) || typeof adminId !== 'string') {
    return response.status(400).json({ error: 'Invalid payment review.' });
  }

  try {
    response.json(await reviewPayment(request.params.id, status, adminNote, adminId));
  } catch (error) {
    console.error('[payments] review failed', error);
    response.status(503).json({ error: 'Unable to review the payment.' });
  }
}

export async function adminPaymentSlip(request, response) {
  try {
    const slip = await getPaymentSlip(request.params.id);
    if (!slip) return response.status(404).json({ error: 'Payment slip not found.' });
    response.json(slip);
  } catch (error) {
    console.error('[payments] slip read failed', error);
    response.status(503).json({ error: 'Unable to load payment slip.' });
  }
}

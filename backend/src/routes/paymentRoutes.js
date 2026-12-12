import { Router } from 'express';
import { adminPaymentSlip, adminPayments, adminReviewPayment, paymentDetails, paymentPackages, submitPayment } from '../controllers/paymentController.js';

const router = Router();
router.get('/api/payments/packages', paymentPackages);
router.get('/api/payments/:invitationId', paymentDetails);
router.post('/api/payments', submitPayment);
router.get('/api/admin/payments', adminPayments);
router.patch('/api/admin/payments/:id', adminReviewPayment);
router.get('/api/admin/payments/:id/slip', adminPaymentSlip);
export default router;

import { Router } from 'express';
import { changePassword, createCustomer, deleteCustomer, paymentArchive } from '../controllers/internalController.js';
import { requireInternalKey } from '../middleware/internalAuth.js';

const router = Router();
router.use('/api/internal', requireInternalKey);
router.post('/api/internal/customers', createCustomer);
router.delete('/api/internal/customers/:id', deleteCustomer);
router.post('/api/internal/password', changePassword);
router.get('/api/internal/payment-archive', paymentArchive);

export default router;

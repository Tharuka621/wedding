import { Router } from 'express';
import { apiHealthController, healthController } from '../controllers/healthController.js';

const router = Router();

router.get('/health', healthController);
router.get('/api/health', apiHealthController);

export default router;

import cors from 'cors';
import express from 'express';
import { config } from './config/env.js';
import healthRoutes from './routes/healthRoutes.js';
import authRoutes from './routes/authRoutes.js';
import paymentRoutes from './routes/paymentRoutes.js';
import internalRoutes from './routes/internalRoutes.js';

const app = express();

app.use(cors({ origin: config.frontendUrl, credentials: true }));
// Payment slips arrive as base64 (up to 7,000,000 chars, checked in paymentController) plus invitation data.
app.use(express.json({ limit: '10mb' }));
app.use(healthRoutes);
app.use(authRoutes);
app.use(paymentRoutes);
app.use(internalRoutes);

export default app;

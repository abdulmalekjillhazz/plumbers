import express from 'express';
import mongoose from 'mongoose';
import connectDB from '../config/db.js';
import { isSmsConfigured } from '../services/sms.service.js';
import { isStripeConfigured } from '../services/stripe.service.js';

const router = express.Router();

/**
 * Liveness probe: responds if server process is running
 */
router.get('/', (req, res) => {
  res.json({
    success: true,
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    service: 'ReviewPilot API',
  });
});

/**
 * Readiness probe: checks database and external service configurations
 */
router.get('/ready', async (req, res) => {
  if (mongoose.connection.readyState !== 1 && process.env.NODE_ENV !== 'test') {
    await connectDB().catch(() => {});
  }
  const dbState = mongoose.connection.readyState;
  // 0: disconnected, 1: connected, 2: connecting, 3: disconnecting
  const isDbReady = dbState === 1;

  const checks = {
    database: {
      status: isDbReady ? 'ready' : 'unavailable',
      state: ['disconnected', 'connected', 'connecting', 'disconnecting'][dbState] || 'unknown',
    },
    googleOAuth: {
      configured: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
    },
    geminiAI: {
      configured: Boolean(process.env.GEMINI_API_KEY && !process.env.GEMINI_API_KEY.includes('placeholder')),
    },
    emailProvider: {
      configured: Boolean(
        (process.env.RESEND_API_KEY && !process.env.RESEND_API_KEY.includes('placeholder')) ||
        process.env.SMTP_USER || process.env.GMAIL_USER
      ),
    },
    smsProvider: {
      configured: isSmsConfigured(),
    },
    stripeBilling: {
      configured: isStripeConfigured(),
    },
  };

  const statusCode = isDbReady ? 200 : 503;

  res.status(statusCode).json({
    success: isDbReady,
    status: isDbReady ? 'ready' : 'degraded',
    timestamp: new Date().toISOString(),
    checks,
  });
});

export default router;

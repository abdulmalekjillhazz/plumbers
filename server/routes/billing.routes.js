import express from 'express';
import { protect } from '../middleware/auth.middleware.js';
import { requireOwnerOnly, requireOrganization } from '../middleware/rbac.middleware.js';
import {
  getSubscriptionSummary,
  createCheckoutSession,
  createBillingPortalSession,
  verifyStripeWebhook,
  handleStripeWebhookEvent,
} from '../services/stripe.service.js';

const router = express.Router();

router.get('/subscription', protect, requireOrganization, async (req, res, next) => {
  try {
    const data = await getSubscriptionSummary(req.user.organizationId);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
});

router.post('/checkout', protect, requireOwnerOnly, async (req, res, next) => {
  try {
    const { plan, interval } = req.body;
    if (!['growth', 'agency'].includes(String(plan || '').toLowerCase())) {
      return res.status(400).json({
        success: false,
        message: 'Invalid target plan. Choose growth or agency.',
      });
    }

    const session = await createCheckoutSession({
      organizationId: req.user.organizationId,
      plan,
      interval,
      userEmail: req.user.email,
    });

    res.json({ success: true, data: session });
  } catch (error) {
    next(error);
  }
});

router.post('/portal', protect, requireOwnerOnly, async (req, res, next) => {
  try {
    const portal = await createBillingPortalSession({
      organizationId: req.user.organizationId,
    });
    res.json({ success: true, data: portal });
  } catch (error) {
    next(error);
  }
});

router.post('/webhook', async (req, res) => {
  try {
    const signature = req.headers['stripe-signature'];
    const event = verifyStripeWebhook({
      rawBody: req.rawBody,
      signatureHeader: signature,
    });
    const result = await handleStripeWebhookEvent(event);
    res.json(result);
  } catch (error) {
    console.error('[Stripe Webhook Error]:', error.message);
    res.status(error.statusCode || 400).json({
      success: false,
      message: error.message,
    });
  }
});

export default router;

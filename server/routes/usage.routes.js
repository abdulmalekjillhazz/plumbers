import express from 'express';
import { protect } from '../middleware/auth.middleware.js';
import { getUsageSummary } from '../services/usage.service.js';

const router = express.Router();

router.use(protect);

router.get('/summary', async (req, res, next) => {
  try {
    const days = Math.min(Math.max(1, Number(req.query.days) || 30), 90);
    const summary = await getUsageSummary({
      organizationId: req.user.organizationId || null,
      userId: req.user.organizationId ? null : req.user._id,
      days,
    });

    res.json({ success: true, data: summary });
  } catch (error) {
    next(error);
  }
});

export default router;

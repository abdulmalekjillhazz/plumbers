import express from 'express';
import { getAnalytics } from '../controllers/analytics.controller.js';
import { protect } from '../middleware/auth.middleware.js';
import { requireOrganization } from '../middleware/rbac.middleware.js';

const router = express.Router();
router.use(protect, requireOrganization);
router.get('/', getAnalytics);

export default router;

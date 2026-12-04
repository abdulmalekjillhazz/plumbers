import express from 'express';
import {
  createReviewRequest,
  getReviewRequests,
  sendReviewRequest,
  deleteReviewRequest,
  getPublicReviewInvitation,
  recordPublicReviewClick,
} from '../controllers/reviewRequestController.js';
import { protect } from '../middleware/auth.middleware.js';
import { requireOrganization } from '../middleware/rbac.middleware.js';

const router = express.Router();

// Public compliant invitation tracking endpoints
router.get('/public/:token', getPublicReviewInvitation);
router.post('/public/:token/click', recordPublicReviewClick);

// Protected authenticated routes
router.use(protect, requireOrganization);
router.get('/', getReviewRequests);
router.post('/', createReviewRequest);
router.post('/:id/send', sendReviewRequest);
router.delete('/:id', deleteReviewRequest);

export default router;

import express from 'express';
import {
  getAuthUrl,
  handleCallback,
  getAccounts,
  getLocations,
  selectLocation,
  syncReviews,
  publishResponse,
  disconnect,
  getStatus,
  handleNotifications,
} from '../controllers/googleController.js';
import { protect } from '../middleware/auth.middleware.js';
import { requireOwnerOnly, requireAdminOrOwner, requireOrganization } from '../middleware/rbac.middleware.js';

const router = express.Router();

// OAuth flow
router.get('/auth-url', protect, requireOwnerOnly, getAuthUrl);
router.get('/callback', handleCallback);

// Account and location configuration
router.get('/accounts', protect, requireAdminOrOwner, getAccounts);
router.get('/locations', protect, requireAdminOrOwner, getLocations);
router.post('/locations/select', protect, requireAdminOrOwner, selectLocation);

// Review synchronization and response publishing
router.post('/sync', protect, requireAdminOrOwner, syncReviews);
router.post('/reviews/:id/publish', protect, requireAdminOrOwner, publishResponse);

// Connection status & management
router.get('/status', protect, requireOrganization, getStatus);
router.post('/disconnect', protect, requireOwnerOnly, disconnect);

// Google Pub/Sub push notification endpoint
router.post('/notifications', handleNotifications);

export default router;

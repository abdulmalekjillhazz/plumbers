import express from 'express';
import {
  listMarketplaceServices,
  getMyServices,
  createService,
  updateService,
  deleteService,
} from '../controllers/service.controller.js';
import { protect } from '../middleware/auth.middleware.js';
import { requireAdminOrOwner, requireOrganization } from '../middleware/rbac.middleware.js';

const router = express.Router();

// Public marketplace service discovery
router.get('/marketplace', listMarketplaceServices);

// Provider-scoped catalog management
router.use(protect, requireOrganization);
router.get('/', getMyServices);
router.post('/', requireAdminOrOwner, createService);
router.patch('/:id', requireAdminOrOwner, updateService);
router.delete('/:id', requireAdminOrOwner, deleteService);

export default router;

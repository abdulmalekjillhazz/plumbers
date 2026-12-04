import express from 'express';
import {
  getBusiness,
  updateBusiness,
  addLocation,
  updateLocation,
} from '../controllers/business.controller.js';
import { protect } from '../middleware/auth.middleware.js';
import { requireAdminOrOwner, requireOrganization } from '../middleware/rbac.middleware.js';

const router = express.Router();

router.use(protect, requireOrganization);

router.get('/', getBusiness);
router.patch('/', requireAdminOrOwner, updateBusiness);
router.post('/locations', requireAdminOrOwner, addLocation);
router.patch('/locations/:id', requireAdminOrOwner, updateLocation);

export default router;

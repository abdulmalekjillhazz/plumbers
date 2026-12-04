import express from 'express';
import {
  getAdminOverview,
  listOrganizations,
  updateOrganizationByAdmin,
  listUsers,
  updateUserByAdmin,
  listAllServices,
  updateServiceByAdmin,
  deleteServiceByAdmin,
  listAllConversations,
  updateConversationByAdmin,
  listUsageAndAuditLogs,
} from '../controllers/admin.controller.js';
import { protect } from '../middleware/auth.middleware.js';
import { requireSuperAdmin } from '../middleware/rbac.middleware.js';
import { auditLog } from '../middleware/auditLog.middleware.js';

const router = express.Router();

router.use(protect, requireSuperAdmin);

router.get('/overview', getAdminOverview);
router.get('/organizations', listOrganizations);
router.patch('/organizations/:id', auditLog('ADMIN_UPDATE_ORG', 'organization'), updateOrganizationByAdmin);
router.get('/users', listUsers);
router.patch('/users/:id', auditLog('ADMIN_UPDATE_USER', 'user'), updateUserByAdmin);
router.get('/services', listAllServices);
router.patch('/services/:id', auditLog('ADMIN_UPDATE_SERVICE', 'service'), updateServiceByAdmin);
router.delete('/services/:id', auditLog('ADMIN_DELETE_SERVICE', 'service'), deleteServiceByAdmin);
router.get('/conversations', listAllConversations);
router.patch('/conversations/:id', auditLog('ADMIN_UPDATE_CONVERSATION', 'conversation'), updateConversationByAdmin);
router.get('/logs', listUsageAndAuditLogs);

export default router;

import express from 'express';
import {
  getTeam,
  createInvitation,
  resendInvitation,
  revokeInvitation,
  removeMember,
  updateMemberRole,
} from '../controllers/team.controller.js';
import { protect } from '../middleware/auth.middleware.js';
import { requireAdminOrOwner, requireOwnerOnly } from '../middleware/rbac.middleware.js';

const router = express.Router();

router.use(protect);

router.get('/', requireAdminOrOwner, getTeam);
router.post('/invitations', requireAdminOrOwner, createInvitation);
router.post('/invitations/:id/resend', requireAdminOrOwner, resendInvitation);
router.delete('/invitations/:id', requireAdminOrOwner, revokeInvitation);
router.delete('/members/:id', requireAdminOrOwner, removeMember);
router.patch('/members/:id/role', requireOwnerOnly, updateMemberRole);

export default router;

import express from 'express';
import {
  listConversations,
  createConversation,
  getConversationMessages,
  sendAiDiscoveryMessage,
  connectToProvider,
  sendLiveMessage,
  draftProviderReply,
  updateConversationStatus,
  getIceServers,
} from '../controllers/chat.controller.js';
import { protect } from '../middleware/auth.middleware.js';
import { requireOrganization } from '../middleware/rbac.middleware.js';

const router = express.Router();

router.use(protect);

router.get('/ice-servers', getIceServers);
router.get('/conversations', listConversations);
router.post('/conversations', createConversation);
router.get('/conversations/:id/messages', getConversationMessages);
router.post('/conversations/:id/ai-message', sendAiDiscoveryMessage);
router.post('/conversations/:id/connect', connectToProvider);
router.post('/conversations/:id/messages', sendLiveMessage);
router.post('/conversations/:id/provider-ai-draft', requireOrganization, draftProviderReply);
router.patch('/conversations/:id/status', updateConversationStatus);

export default router;

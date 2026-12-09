import Conversation from '../models/Conversation.js';
import Message from '../models/Message.js';
import Organization from '../models/Organization.js';
import Service from '../models/Service.js';
import {
  extractIntentAndMatchServices,
  summarizeConversationForProvider,
  generateProviderChatDraft,
} from '../services/chatAi.service.js';
import { recordUsage } from '../services/usage.service.js';
import { createAndEmitNotification } from '../services/notification.service.js';

export const canAccessConversation = (conv, user) => {
  if (!conv || !user) return false;
  if (conv.customerId && conv.customerId.toString() === user._id.toString()) {
    return true;
  }
  if (
    user.role !== 'customer' &&
    user.organizationId &&
    conv.organizationId &&
    conv.organizationId.toString() === user.organizationId.toString()
  ) {
    return true;
  }
  return false;
};

const emitConversationEvent = (req, conv, eventName, payload) => {
  const io = req.app.get('io');
  if (!io || !conv) return;

  io.to(`conv:${conv._id}`).emit(eventName, payload);
  if (conv.customerId) {
    io.to(`user:${conv.customerId}`).emit(eventName, payload);
  }
  if (conv.organizationId) {
    io.to(`org:${conv.organizationId}`).emit(eventName, payload);
  }
};

export const listConversations = async (req, res, next) => {
  try {
    const isCustomer = req.user.role === 'customer';
    const filter = isCustomer
      ? { customerId: req.user._id }
      : { organizationId: req.user.organizationId };

    const conversations = await Conversation.find(filter)
      .populate('customerId', 'name email avatar')
      .populate('organizationId', 'name category city')
      .populate('matchedServiceId', 'title category')
      .sort({ lastMessageAt: -1 })
      .limit(50)
      .lean();

    res.json({
      success: true,
      data: { conversations },
    });
  } catch (error) {
    next(error);
  }
};

export const createConversation = async (req, res, next) => {
  try {
    if (req.user.role !== 'customer') {
      return res.status(403).json({
        success: false,
        message: 'Only customer accounts can initiate service discovery conversations.',
      });
    }

    const { title, organizationId, serviceId } = req.body || {};

    let convData = {
      customerId: req.user._id,
      title: title?.trim() || 'AI Service Discovery',
      mode: 'ai_discovery',
      status: 'open',
      lastMessageAt: new Date(),
    };

    // Optional direct connection to a specific provider/service
    if (organizationId) {
      const org = await Organization.findById(organizationId);
      if (!org || org.chatEnabled === false) {
        return res.status(404).json({
          success: false,
          message: 'Service provider not found or live chat is disabled.',
        });
      }

      let svc = null;
      if (serviceId) {
        svc = await Service.findOne({ _id: serviceId, organizationId: org._id, active: true });
      }

      convData = {
        ...convData,
        organizationId: org._id,
        matchedServiceId: svc?._id || null,
        title: svc ? `${svc.title} — ${org.name}` : org.name,
        mode: 'provider_live',
        status: 'active',
        unreadByProvider: 1,
        lastMessagePreview: 'Started a direct live chat.',
      };
    }

    const conversation = await Conversation.create(convData);

    // Seed welcome message from AI if starting in discovery mode
    if (conversation.mode === 'ai_discovery') {
      await Message.create({
        conversationId: conversation._id,
        senderType: 'ai',
        senderName: 'Service AI Concierge',
        content:
          'Hi! Tell me what service you are looking for (and your city or preference, if any), and I will match you with the best service providers so you can live chat with them.',
      });
      conversation.lastMessagePreview = 'AI Concierge is ready to help you find a service.';
      await conversation.save();
    } else {
      await Message.create({
        conversationId: conversation._id,
        senderType: 'system',
        senderName: 'System',
        content: `You are now connected to ${convData.title}. Send a message to start chatting live.`,
      });
      await recordUsage({
        organizationId: conversation.organizationId,
        userId: req.user._id,
        eventType: 'provider_connect',
        meta: { conversationId: conversation._id },
      });
    }

    const populated = await Conversation.findById(conversation._id)
      .populate('customerId', 'name email avatar')
      .populate('organizationId', 'name category city')
      .populate('matchedServiceId', 'title category')
      .lean();

    if (populated.organizationId) {
      emitConversationEvent(req, populated, 'conversation_updated', { conversation: populated });
      await createAndEmitNotification({
        io: req.app.get('io'),
        organizationId: conversation.organizationId,
        type: 'provider_connected',
        title: `New chat from ${req.user.name}`,
        body: populated.title || 'A customer started a live chat with your team.',
        link: '/dashboard/inbox',
        meta: { conversationId: conversation._id },
      });
    }

    res.status(201).json({
      success: true,
      data: { conversation: populated },
    });
  } catch (error) {
    next(error);
  }
};

export const getConversationMessages = async (req, res, next) => {
  try {
    const conversation = await Conversation.findById(req.params.id)
      .populate('customerId', 'name email avatar')
      .populate('organizationId', 'name category city')
      .populate('matchedServiceId', 'title category');

    if (!conversation) {
      return res.status(404).json({ success: false, message: 'Conversation not found.' });
    }

    if (!canAccessConversation(conversation, req.user)) {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission to view this conversation.',
      });
    }

    const isCustomerViewer = conversation.customerId._id.toString() === req.user._id.toString();
    if (isCustomerViewer && conversation.unreadByCustomer > 0) {
      conversation.unreadByCustomer = 0;
      await conversation.save();
    } else if (!isCustomerViewer && conversation.unreadByProvider > 0) {
      conversation.unreadByProvider = 0;
      await conversation.save();
    }

    const messages = await Message.find({ conversationId: conversation._id })
      .sort({ createdAt: 1 })
      .lean();

    res.json({
      success: true,
      data: { conversation, messages },
    });
  } catch (error) {
    next(error);
  }
};

export const sendAiDiscoveryMessage = async (req, res, next) => {
  try {
    const { content } = req.body || {};
    if (!content || !content.trim()) {
      return res.status(400).json({ success: false, message: 'Message content is required.' });
    }

    const conversation = await Conversation.findById(req.params.id);
    if (!conversation) {
      return res.status(404).json({ success: false, message: 'Conversation not found.' });
    }

    if (conversation.customerId.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Only the conversation owner can query the AI concierge.',
      });
    }

    const history = await Message.find({ conversationId: conversation._id })
      .sort({ createdAt: 1 })
      .limit(20)
      .lean();

    const userMessage = await Message.create({
      conversationId: conversation._id,
      senderType: 'customer',
      senderId: req.user._id,
      senderName: req.user.name,
      content: content.trim(),
    });

    const aiMatch = await extractIntentAndMatchServices({
      userMessage: content.trim(),
      history,
    });

    const aiMessage = await Message.create({
      conversationId: conversation._id,
      senderType: 'ai',
      senderName: 'Service AI Concierge',
      content: aiMatch.replyText,
      suggestedProviders: aiMatch.suggestedProviders,
    });

    conversation.lastMessagePreview = aiMatch.replyText.slice(0, 140);
    conversation.lastMessageAt = new Date();
    await conversation.save();

    await recordUsage({
      userId: req.user._id,
      eventType: 'ai_service_match',
      meta: {
        conversationId: conversation._id,
        matchCount: aiMatch.suggestedProviders.length,
        intent: aiMatch.extractedIntent,
      },
    });

    res.status(201).json({
      success: true,
      data: {
        userMessage,
        aiMessage,
        conversation,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const connectToProvider = async (req, res, next) => {
  try {
    const { organizationId, serviceId } = req.body || {};
    if (!organizationId) {
      return res.status(400).json({ success: false, message: 'organizationId is required.' });
    }

    const conversation = await Conversation.findById(req.params.id);
    if (!conversation) {
      return res.status(404).json({ success: false, message: 'Conversation not found.' });
    }

    if (conversation.customerId.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Only the customer who started this chat can connect to a provider.',
      });
    }

    const org = await Organization.findById(organizationId);
    if (!org || org.chatEnabled === false) {
      return res.status(404).json({
        success: false,
        message: 'Selected service provider is unavailable for live chat.',
      });
    }

    let service = null;
    if (serviceId) {
      service = await Service.findOne({ _id: serviceId, organizationId: org._id, active: true });
    }

    const messages = await Message.find({ conversationId: conversation._id })
      .sort({ createdAt: 1 })
      .lean();

    const summary = await summarizeConversationForProvider({
      messages,
      serviceTitle: service?.title,
    });

    conversation.organizationId = org._id;
    conversation.matchedServiceId = service?._id || null;
    conversation.mode = 'provider_live';
    conversation.status = 'active';
    conversation.title = service ? `${service.title} — ${org.name}` : org.name;
    conversation.aiContextSummary = summary;
    conversation.unreadByProvider = (conversation.unreadByProvider || 0) + 1;
    conversation.lastMessagePreview = `Connected with ${org.name}`;
    conversation.lastMessageAt = new Date();
    await conversation.save();

    const systemMessage = await Message.create({
      conversationId: conversation._id,
      senderType: 'system',
      senderName: 'System',
      content: `Connected to ${org.name}${service ? ` (${service.title})` : ''}. You can now chat live!`,
    });

    await recordUsage({
      organizationId: org._id,
      userId: req.user._id,
      eventType: 'provider_connect',
      meta: {
        conversationId: conversation._id,
        serviceId: service?._id || null,
      },
    });

    const populated = await Conversation.findById(conversation._id)
      .populate('customerId', 'name email avatar')
      .populate('organizationId', 'name category city')
      .populate('matchedServiceId', 'title category')
      .lean();

    emitConversationEvent(req, populated, 'conversation_updated', { conversation: populated });
    emitConversationEvent(req, populated, 'new_message', {
      conversationId: populated._id,
      message: systemMessage,
    });

    await createAndEmitNotification({
      io: req.app.get('io'),
      organizationId: org._id,
      type: 'provider_connected',
      title: `New customer inquiry from ${req.user.name}`,
      body: service ? `Connected about ${service.title}` : `Connected with ${org.name}`,
      link: '/dashboard/inbox',
      meta: { conversationId: conversation._id },
    });

    res.json({
      success: true,
      message: `Connected to ${org.name}. Live chat is active.`,
      data: {
        conversation: populated,
        systemMessage,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const sendLiveMessage = async (req, res, next) => {
  try {
    const { content } = req.body || {};
    if (!content || !content.trim()) {
      return res.status(400).json({ success: false, message: 'Message content is required.' });
    }

    const conversation = await Conversation.findById(req.params.id);
    if (!conversation) {
      return res.status(404).json({ success: false, message: 'Conversation not found.' });
    }

    if (!canAccessConversation(conversation, req.user)) {
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to send messages in this conversation.',
      });
    }

    if (conversation.mode !== 'provider_live') {
      return res.status(400).json({
        success: false,
        message: 'Please connect to a service provider before sending live chat messages.',
      });
    }

    const isCustomerSender = conversation.customerId.toString() === req.user._id.toString();
    const senderType = isCustomerSender ? 'customer' : 'provider';

    const message = await Message.create({
      conversationId: conversation._id,
      senderType,
      senderId: req.user._id,
      senderName: req.user.name,
      content: content.trim(),
    });

    conversation.lastMessagePreview = content.trim().slice(0, 140);
    conversation.lastMessageAt = new Date();
    if (isCustomerSender) {
      conversation.unreadByProvider = (conversation.unreadByProvider || 0) + 1;
    } else {
      conversation.unreadByCustomer = (conversation.unreadByCustomer || 0) + 1;
      if (!conversation.assignedStaffId) {
        conversation.assignedStaffId = req.user._id;
      }
    }
    await conversation.save();

    await recordUsage({
      organizationId: conversation.organizationId,
      userId: req.user._id,
      eventType: 'chat_message',
      meta: { conversationId: conversation._id, senderType },
    });

    emitConversationEvent(req, conversation, 'new_message', {
      conversationId: conversation._id,
      message,
    });
    emitConversationEvent(req, conversation, 'conversation_updated', {
      conversationId: conversation._id,
      lastMessagePreview: conversation.lastMessagePreview,
      lastMessageAt: conversation.lastMessageAt,
      unreadByCustomer: conversation.unreadByCustomer,
      unreadByProvider: conversation.unreadByProvider,
    });

    await createAndEmitNotification({
      io: req.app.get('io'),
      recipientUserId: isCustomerSender ? null : conversation.customerId,
      organizationId: isCustomerSender ? conversation.organizationId : null,
      type: 'new_message',
      title: isCustomerSender
        ? `New message from ${req.user.name}`
        : `New reply from ${req.user.name}`,
      body: content.trim().slice(0, 140),
      link: isCustomerSender ? '/dashboard/inbox' : '/chat',
      meta: { conversationId: conversation._id, messageId: message._id },
    });

    res.status(201).json({
      success: true,
      data: { message },
    });
  } catch (error) {
    next(error);
  }
};

export const draftProviderReply = async (req, res, next) => {
  try {
    const conversation = await Conversation.findById(req.params.id)
      .populate('organizationId', 'name')
      .populate('matchedServiceId', 'title');

    if (!conversation) {
      return res.status(404).json({ success: false, message: 'Conversation not found.' });
    }

    if (
      !req.user.organizationId ||
      !conversation.organizationId ||
      conversation.organizationId._id.toString() !== req.user.organizationId.toString()
    ) {
      return res.status(403).json({ success: false, message: 'Forbidden.' });
    }

    const lastCustomerMsg = await Message.findOne({
      conversationId: conversation._id,
      senderType: 'customer',
    })
      .sort({ createdAt: -1 })
      .lean();

    const draft = await generateProviderChatDraft({
      organizationName: conversation.organizationId?.name,
      customerMessage: lastCustomerMsg?.content || conversation.aiContextSummary || 'Service inquiry',
      serviceTitle: conversation.matchedServiceId?.title,
    });

    await recordUsage({
      organizationId: req.user.organizationId,
      userId: req.user._id,
      eventType: 'ai_reply_draft',
      meta: { conversationId: conversation._id, channel: 'live_chat' },
    });

    res.json({ success: true, data: { draft } });
  } catch (error) {
    next(error);
  }
};

export const updateConversationStatus = async (req, res, next) => {
  try {
    const { status } = req.body || {};
    if (!['active', 'resolved'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid conversation status.' });
    }

    const conversation = await Conversation.findById(req.params.id);
    if (!conversation) {
      return res.status(404).json({ success: false, message: 'Conversation not found.' });
    }

    if (!canAccessConversation(conversation, req.user)) {
      return res.status(403).json({ success: false, message: 'Forbidden.' });
    }

    conversation.status = status;
    if (status === 'resolved') {
      conversation.mode = 'closed';
    } else if (conversation.organizationId) {
      conversation.mode = 'provider_live';
    }
    await conversation.save();

    emitConversationEvent(req, conversation, 'conversation_updated', {
      conversationId: conversation._id,
      status: conversation.status,
      mode: conversation.mode,
    });

    res.json({ success: true, data: { conversation } });
  } catch (error) {
    next(error);
  }
};

export const getIceServers = async (req, res) => {
  const iceServers = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ];

  if (process.env.TURN_URL) {
    iceServers.push({
      urls: process.env.TURN_URL,
      username: process.env.TURN_USERNAME || undefined,
      credential: process.env.TURN_CREDENTIAL || undefined,
    });
  }

  res.json({
    success: true,
    data: { iceServers },
  });
};

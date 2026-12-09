import Conversation from '../models/Conversation.js';
import CallSession from '../models/CallSession.js';
import { canAccessConversation } from './chat.controller.js';
import { createAndEmitNotification } from '../services/notification.service.js';

const getPeerTargetRoom = (conv, user) => {
  const isCustomer = conv.customerId?.toString() === user._id.toString();
  if (isCustomer && conv.organizationId) {
    return `org:${conv.organizationId.toString()}`;
  }
  if (!isCustomer && conv.customerId) {
    return `user:${conv.customerId.toString()}`;
  }
  return null;
};

export const initiateCall = async (req, res, next) => {
  try {
    const { conversationId, callId, callType } = req.body || {};
    if (!conversationId || !callId) {
      return res.status(400).json({
        success: false,
        message: 'conversationId and callId are required.',
      });
    }

    const conv = await Conversation.findById(conversationId)
      .select('customerId organizationId mode title')
      .lean();
    if (!conv) {
      return res.status(404).json({ success: false, message: 'Conversation not found.' });
    }

    if (!canAccessConversation(conv, req.user)) {
      return res.status(403).json({ success: false, message: 'Forbidden.' });
    }

    if (conv.mode !== 'provider_live' || !conv.organizationId || !conv.customerId) {
      return res.status(400).json({
        success: false,
        message: 'Live calls require an active provider chat.',
      });
    }

    // Close any stale ringing sessions for this conversation
    await CallSession.updateMany(
      { conversationId: conv._id, status: 'ringing' },
      { $set: { status: 'ended' } }
    );

    const normalizedType = callType === 'audio' ? 'audio' : 'video';
    const session = await CallSession.create({
      callId: String(callId),
      conversationId: conv._id,
      organizationId: conv.organizationId,
      customerId: conv.customerId,
      callerId: req.user._id,
      callerName: req.user.name,
      callerRole: req.user.role,
      callType: normalizedType,
      status: 'ringing',
    });

    const io = req.app.get('io');
    const targetRoom = getPeerTargetRoom(conv, req.user);
    if (io && targetRoom) {
      io.to(targetRoom).emit('call:incoming', {
        conversationId: conv._id.toString(),
        callId: session.callId,
        callType: normalizedType,
        conversationTitle: conv.title,
        fromUserId: req.user._id.toString(),
        fromName: req.user.name,
        fromRole: req.user.role,
      });
    }

    return res.status(201).json({
      success: true,
      data: {
        callId: session.callId,
        status: session.status,
      },
    });
  } catch (error) {
    return next(error);
  }
};

export const pollCallSignals = async (req, res, next) => {
  try {
    const { callId } = req.query;

    if (callId) {
      const session = await CallSession.findOne({ callId: String(callId) }).lean();
      if (!session) {
        return res.status(404).json({ success: false, message: 'Call session not found.' });
      }
      if (!canAccessConversation(session, req.user)) {
        return res.status(403).json({ success: false, message: 'Forbidden.' });
      }

      const isCaller = session.callerId.toString() === req.user._id.toString();
      return res.json({
        success: true,
        data: {
          session: {
            callId: session.callId,
            conversationId: session.conversationId,
            callType: session.callType,
            status: session.status,
            rejectReason: session.rejectReason || null,
            offer: session.offer || null,
            answer: session.answer || null,
            peerCandidates: isCaller
              ? session.calleeCandidates || []
              : session.callerCandidates || [],
          },
        },
      });
    }

    // Idle poll for any incoming call ringing within the last 60 seconds
    const recentCutoff = new Date(Date.now() - 60 * 1000);
    const scopeFilter =
      req.user.role === 'customer'
        ? { customerId: req.user._id }
        : req.user.organizationId
          ? { organizationId: req.user.organizationId }
          : { _id: null };

    const incoming = await CallSession.findOne({
      ...scopeFilter,
      callerId: { $ne: req.user._id },
      status: 'ringing',
      createdAt: { $gte: recentCutoff },
    })
      .sort({ createdAt: -1 })
      .lean();

    return res.json({
      success: true,
      data: {
        incomingCall: incoming
          ? {
              callId: incoming.callId,
              conversationId: incoming.conversationId.toString(),
              callType: incoming.callType,
              fromUserId: incoming.callerId.toString(),
              fromName: incoming.callerName || 'Caller',
              fromRole: incoming.callerRole,
            }
          : null,
      },
    });
  } catch (error) {
    return next(error);
  }
};

export const signalCall = async (req, res, next) => {
  try {
    const { callId } = req.params;
    const { action, sdp, candidate, reason } = req.body || {};
    const validActions = ['accept', 'reject', 'offer', 'answer', 'ice-candidate', 'end', 'missed'];

    if (!validActions.includes(action)) {
      return res.status(400).json({ success: false, message: 'Invalid call signal action.' });
    }

    const session = await CallSession.findOne({ callId: String(callId) });
    if (!session) {
      return res.status(404).json({ success: false, message: 'Call session not found.' });
    }

    if (!canAccessConversation(session, req.user)) {
      return res.status(403).json({ success: false, message: 'Forbidden.' });
    }

    const isCaller = session.callerId.toString() === req.user._id.toString();

    if (action === 'accept' && session.status === 'ringing') {
      session.status = 'accepted';
    } else if (action === 'reject') {
      session.status = 'rejected';
      session.rejectReason = reason ? String(reason).slice(0, 80) : 'declined';
    } else if (action === 'offer') {
      if (!sdp) return res.status(400).json({ success: false, message: 'SDP offer is required.' });
      session.offer = sdp;
    } else if (action === 'answer') {
      if (!sdp) return res.status(400).json({ success: false, message: 'SDP answer is required.' });
      session.answer = sdp;
      session.status = 'connected';
    } else if (action === 'ice-candidate') {
      if (!candidate) {
        return res.status(400).json({ success: false, message: 'ICE candidate is required.' });
      }
      const field = isCaller ? 'callerCandidates' : 'calleeCandidates';
      await CallSession.updateOne(
        { _id: session._id },
        { $push: { [field]: candidate } }
      );
      return res.json({ success: true, data: { callId: session.callId, status: session.status } });
    } else if (action === 'end') {
      session.status = 'ended';
    } else if (action === 'missed') {
      const alreadyMissed = session.status === 'missed';
      session.status = 'missed';
      if (!alreadyMissed) {
        const isCustomerCaller = session.customerId.toString() === session.callerId.toString();
        const label = session.callType === 'audio' ? 'audio' : 'video';
        await createAndEmitNotification({
          io: req.app.get('io'),
          recipientUserId: isCustomerCaller ? null : session.customerId,
          organizationId: isCustomerCaller ? session.organizationId : null,
          type: 'missed_call',
          title: `Missed ${label} call from ${session.callerName || req.user.name}`,
          body: `You missed a live ${label} call.`,
          link: isCustomerCaller ? '/dashboard/inbox' : '/chat',
          meta: { conversationId: session.conversationId, callType: label },
        });
      }
    }

    await session.save();
    return res.json({
      success: true,
      data: { callId: session.callId, status: session.status },
    });
  } catch (error) {
    return next(error);
  }
};

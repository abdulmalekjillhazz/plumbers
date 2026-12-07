import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import User from './models/User.js';
import Conversation from './models/Conversation.js';
import { getAllowedClientOrigins } from './utils/url.js';
import { setSocketIO } from './utils/socketRegistry.js';
import { createAndEmitNotification } from './services/notification.service.js';

const parseCookieToken = (cookieHeader) => {
  if (!cookieHeader || typeof cookieHeader !== 'string') return null;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    if (key === 'rp_session') {
      try {
        return decodeURIComponent(part.slice(idx + 1).trim());
      } catch {
        return part.slice(idx + 1).trim();
      }
    }
  }
  return null;
};

const authorizeConversationAccess = async (conversationId, user) => {
  if (!conversationId || !user) {
    return { ok: false, error: 'conversationId is required' };
  }

  const conv = await Conversation.findById(conversationId)
    .select('customerId organizationId mode title')
    .lean();
  if (!conv) {
    return { ok: false, error: 'Conversation not found' };
  }

  const userId = user._id.toString();
  const isCustomer = conv.customerId?.toString() === userId;
  const isProvider =
    user.role !== 'customer' &&
    user.organizationId &&
    conv.organizationId?.toString() === user.organizationId.toString();

  if (!isCustomer && !isProvider) {
    return { ok: false, error: 'Forbidden' };
  }

  return { ok: true, conv, isCustomer };
};

const getPeerRoom = (conv, isCustomer) => {
  if (isCustomer && conv.organizationId) {
    return `org:${conv.organizationId.toString()}`;
  }
  if (!isCustomer && conv.customerId) {
    return `user:${conv.customerId.toString()}`;
  }
  return null;
};

export const getAllowedOrigins = getAllowedClientOrigins;

export const initSocketServer = (httpServer) => {
  const allowedOrigins = getAllowedOrigins();

  const io = new Server(httpServer, {
    cors: {
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        const cleanOrigin = origin.replace(/\/+$/, '');
        if (allowedOrigins.includes(cleanOrigin)) {
          return callback(null, true);
        }
        return callback(new Error('Socket CORS origin denied'));
      },
      credentials: true,
      methods: ['GET', 'POST'],
    },
    transports: ['websocket', 'polling'],
  });

  setSocketIO(io);

  // Authenticate every WebSocket handshake via Bearer token or HttpOnly cookie
  io.use(async (socket, next) => {
    try {
      let token = socket.handshake.auth?.token;
      if (!token && socket.handshake.headers?.authorization?.startsWith('Bearer ')) {
        token = socket.handshake.headers.authorization.split(' ')[1];
      }
      if (!token) {
        token = parseCookieToken(socket.handshake.headers?.cookie);
      }

      if (!token) {
        return next(new Error('Authentication required'));
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.id).select('-passwordHash');
      if (!user || (user.lockUntil && user.lockUntil > new Date())) {
        return next(new Error('Invalid or locked account'));
      }

      socket.user = user;
      return next();
    } catch {
      return next(new Error('Invalid authentication token'));
    }
  });

  io.on('connection', (socket) => {
    const userId = socket.user._id.toString();
    socket.join(`user:${userId}`);

    if (socket.user.role !== 'customer' && socket.user.organizationId) {
      socket.join(`org:${socket.user.organizationId.toString()}`);
    }

    socket.on('join_conversation', async ({ conversationId } = {}, ack) => {
      try {
        const access = await authorizeConversationAccess(conversationId, socket.user);
        if (!access.ok) {
          return ack?.({ ok: false, error: access.error });
        }

        const room = `conv:${conversationId}`;
        socket.join(room);
        return ack?.({ ok: true, room });
      } catch (err) {
        return ack?.({ ok: false, error: err.message });
      }
    });

    socket.on('leave_conversation', ({ conversationId } = {}) => {
      if (conversationId) {
        socket.leave(`conv:${conversationId}`);
      }
    });

    socket.on('typing', ({ conversationId, isTyping } = {}) => {
      if (!conversationId) return;
      const room = `conv:${conversationId}`;
      if (!socket.rooms.has(room)) return;

      socket.to(room).emit('user_typing', {
        conversationId,
        userId,
        name: socket.user.name,
        isTyping: Boolean(isTyping),
      });
    });

    /**
     * Relays authenticated WebRTC call signaling events exclusively to the authorized peer room.
     */
    const registerCallRelay = (incomingEvent, outgoingEvent, extraBuilder = null) => {
      socket.on(incomingEvent, async (data = {}, ack) => {
        try {
          const { conversationId, callId } = data;
          const access = await authorizeConversationAccess(conversationId, socket.user);
          if (!access.ok) {
            return ack?.({ ok: false, error: access.error });
          }

          if (access.conv.mode !== 'provider_live') {
            return ack?.({ ok: false, error: 'Live calls require an active provider chat.' });
          }

          const targetRoom = getPeerRoom(access.conv, access.isCustomer);
          if (!targetRoom) {
            return ack?.({ ok: false, error: 'Call recipient is unavailable.' });
          }

          const payload = {
            conversationId,
            callId,
            fromUserId: userId,
            fromName: socket.user.name,
            fromRole: socket.user.role,
            ...(extraBuilder ? extraBuilder(data, access) : {}),
          };

          socket.to(targetRoom).emit(outgoingEvent, payload);
          return ack?.({ ok: true });
        } catch (err) {
          return ack?.({ ok: false, error: err.message });
        }
      });
    };

    registerCallRelay('call:initiate', 'call:incoming', (data, access) => ({
      callType: data.callType === 'audio' ? 'audio' : 'video',
      conversationTitle: access.conv.title,
    }));
    registerCallRelay('call:accept', 'call:accepted');
    registerCallRelay('call:reject', 'call:rejected', (data) => ({
      reason: data.reason || 'declined',
    }));
    registerCallRelay('call:offer', 'call:offer', (data) => ({ sdp: data.sdp }));
    registerCallRelay('call:answer', 'call:answer', (data) => ({ sdp: data.sdp }));
    registerCallRelay('call:ice-candidate', 'call:ice-candidate', (data) => ({
      candidate: data.candidate,
    }));
    registerCallRelay('call:end', 'call:ended');

    socket.on('call:missed', async ({ conversationId, callType } = {}, ack) => {
      try {
        const access = await authorizeConversationAccess(conversationId, socket.user);
        if (!access.ok) {
          return ack?.({ ok: false, error: access.error });
        }

        const label = callType === 'audio' ? 'audio' : 'video';
        await createAndEmitNotification({
          io,
          recipientUserId: access.isCustomer ? null : access.conv.customerId,
          organizationId: access.isCustomer ? access.conv.organizationId : null,
          type: 'missed_call',
          title: `Missed ${label} call from ${socket.user.name}`,
          body: `You missed a live ${label} call in ${access.conv.title || 'your chat'}.`,
          link: access.isCustomer ? '/dashboard/inbox' : '/chat',
          meta: { conversationId, callType: label },
        });

        return ack?.({ ok: true });
      } catch (err) {
        return ack?.({ ok: false, error: err.message });
      }
    });
  });

  return io;
};

export default initSocketServer;

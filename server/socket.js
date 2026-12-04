import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import User from './models/User.js';
import Conversation from './models/Conversation.js';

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

export const getAllowedOrigins = () => {
  const raw =
    process.env.CLIENT_URL || 'https://client-w32x.vercel.app,http://localhost:3000';
  return raw
    .split(',')
    .map((u) => u.trim().replace(/\/+$/, ''))
    .filter(Boolean);
};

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
        if (!conversationId) {
          return ack?.({ ok: false, error: 'conversationId is required' });
        }

        const conv = await Conversation.findById(conversationId).select('customerId organizationId').lean();
        if (!conv) {
          return ack?.({ ok: false, error: 'Conversation not found' });
        }

        const isCustomer = conv.customerId?.toString() === userId;
        const isProvider =
          socket.user.role !== 'customer' &&
          socket.user.organizationId &&
          conv.organizationId?.toString() === socket.user.organizationId.toString();

        if (!isCustomer && !isProvider) {
          return ack?.({ ok: false, error: 'Forbidden' });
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
  });

  return io;
};

export default initSocketServer;

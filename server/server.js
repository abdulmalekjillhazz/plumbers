import http from 'http';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';

import connectDB from './config/db.js';
import { initSocketServer, getAllowedOrigins } from './socket.js';
import { notFound, errorHandler } from './middleware/error.middleware.js';
import { apiLimiter } from './middleware/rateLimit.middleware.js';
import { sanitizeMiddleware } from './middleware/sanitize.middleware.js';
import { cookieParser } from './middleware/cookie.middleware.js';
import { requestIdMiddleware } from './middleware/requestId.middleware.js';

import analyticsRoutes from './routes/analytics.routes.js';
import authRoutes from './routes/auth.routes.js';
import businessRoutes from './routes/business.routes.js';
import demoRoutes from './routes/demo.routes.js';
import googleRoutes from './routes/google.js';
import healthRoutes from './routes/health.routes.js';
import reviewRoutes from './routes/review.routes.js';
import reviewRequestRoutes from './routes/reviewRequests.js';
import teamRoutes from './routes/team.routes.js';
import billingRoutes from './routes/billing.routes.js';
import onboardingRoutes from './routes/onboarding.routes.js';
import serviceRoutes from './routes/service.routes.js';
import chatRoutes from './routes/chat.routes.js';
import usageRoutes from './routes/usage.routes.js';
import adminRoutes from './routes/admin.routes.js';
import notificationRoutes from './routes/notification.routes.js';

dotenv.config();

const app = express();
app.set('trust proxy', 1);
const httpServer = http.createServer(app);
const allowedOrigins = getAllowedOrigins();

// Security and correlation middleware
app.use(requestIdMiddleware);
app.use(helmet());
app.use(cookieParser);

// CORS configuration supporting credentials across separate frontend/backend origins
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      const cleanOrigin = origin.replace(/\/+$/, '');
      if (allowedOrigins.includes(cleanOrigin)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-Id'],
  })
);

// JSON body parser with rawBody preserved for Stripe webhook signature verification
app.use(
  express.json({
    verify: (req, res, buf) => {
      req.rawBody = buf;
    },
  })
);

// Express 5 leaves req.body undefined on bodyless POST/PATCH requests; normalize to {}
app.use((req, res, next) => {
  if (req.body === undefined) {
    req.body = {};
  }
  next();
});

app.use(...sanitizeMiddleware);

// Rate limiting on API routes
app.use('/api', apiLimiter);

// Ensure MongoDB connection is ready on serverless invocations before hitting DB-backed routes
app.use('/api', async (req, res, next) => {
  if (process.env.NODE_ENV === 'test' || req.path.startsWith('/health')) {
    return next();
  }
  try {
    await connectDB();
    return next();
  } catch (err) {
    return res.status(503).json({
      success: false,
      code: 'DATABASE_UNAVAILABLE',
      message: 'Database connection is currently unavailable. Check MONGODB_URI and Atlas Network Access.',
    });
  }
});

// Root landing route
app.get('/', (req, res) => {
  res.json({
    success: true,
    service: 'ReviewGrin API',
    status: 'running',
    health: '/api/health',
  });
});

// Google Search Console verification file (for backend domain verification if needed)
app.get('/google9eda972d48a95b07.html', (req, res) => {
  res.type('text/html').send('google-site-verification: google9eda972d48a95b07.html');
});

// Route mounting
app.use('/api/health', healthRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/business', businessRoutes);
app.use('/api/reviews', reviewRoutes);
app.use('/api/review-requests', reviewRequestRoutes);
app.use('/api/google', googleRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/team', teamRoutes);
app.use('/api/billing', billingRoutes);
app.use('/api/onboarding', onboardingRoutes);
app.use('/api/services', serviceRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/usage', usageRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/demo', demoRoutes);
app.use('/api/notifications', notificationRoutes);

// Error handlers
app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 5000;
if (process.env.NODE_ENV !== 'test' && !process.env.VERCEL) {
  connectDB().catch((err) => console.error('Initial DB connection failed:', err.message));
  const io = initSocketServer(httpServer);
  app.set('io', io);
  httpServer.listen(PORT, () => console.log(`[ReviewGrin Server] Running on port ${PORT} (HTTP + Socket.io)`));
}

export default app;

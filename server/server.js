import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';

import connectDB from './config/db.js';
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

dotenv.config();

const app = express();

// Security and correlation middleware
app.use(requestIdMiddleware);
app.use(helmet());
app.use(cookieParser);

// CORS configuration supporting credentials (cookies/tokens)
app.use(
  cors({
    origin: process.env.CLIENT_URL || 'http://localhost:3000',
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

app.use(...sanitizeMiddleware);

// Rate limiting on API routes
app.use('/api', apiLimiter);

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
app.use('/api/demo', demoRoutes);

// Error handlers
app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 5000;
if (process.env.NODE_ENV !== 'test') {
  connectDB();
  app.listen(PORT, () => console.log(`[ReviewPilot Server] Running on port ${PORT}`));
}

export default app;

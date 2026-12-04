import express from 'express';
import {
  registerUser,
  loginUser,
  logoutUser,
  getMe,
  forgotPassword,
  resetPassword,
  getGoogleLoginUrl,
  handleGoogleLoginCallback,
} from '../controllers/auth.controller.js';
import { protect } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import { auditLog } from '../middleware/auditLog.middleware.js';
import { registerValidator, loginValidator } from '../validators/auth.validator.js';
import { authLimiter } from '../middleware/rateLimit.middleware.js';

const router = express.Router();

// Email & Password Auth
router.post('/register', authLimiter, registerValidator, validate, auditLog('REGISTER', 'auth'), registerUser);
router.post('/login', authLimiter, loginValidator, validate, auditLog('LOGIN', 'auth'), loginUser);
router.post('/logout', logoutUser);
router.get('/me', protect, getMe);

// Password Reset
router.post('/forgot-password', authLimiter, forgotPassword);
router.post('/reset-password', authLimiter, resetPassword);

// Google OAuth 2.0 Auth
router.get('/google/url', getGoogleLoginUrl);
router.get('/google/callback', handleGoogleLoginCallback);

export default router;

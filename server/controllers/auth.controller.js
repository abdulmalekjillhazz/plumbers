import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { google } from 'googleapis';
import User from '../models/User.js';
import Organization from '../models/Organization.js';
import Location from '../models/Location.js';
import Invitation from '../models/Invitation.js';
import { hashPassword, comparePassword, findUserByEmail } from '../services/auth.service.js';
import generateToken from '../utils/generateToken.js';
import { sendEmail } from '../utils/sendEmail.js';
import {
  cleanEnv,
  getPrimaryClientUrl,
  getAllowedClientOrigins,
  resolveOAuthRedirectUri,
} from '../utils/url.js';

const isSuperAdminEmail = (email) => {
  const list = (process.env.SUPERADMIN_EMAILS || process.env.SUPERADMIN_EMAIL || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return Boolean(email && list.includes(String(email).trim().toLowerCase()));
};

const getGoogleLoginRedirectUri = (req = null) =>
  resolveOAuthRedirectUri(req, process.env.GOOGLE_LOGIN_REDIRECT_URI, '/api/auth/google/callback');

const getOAuthClient = (req = null) =>
  new google.auth.OAuth2(
    cleanEnv(process.env.GOOGLE_CLIENT_ID),
    cleanEnv(process.env.GOOGLE_CLIENT_SECRET),
    getGoogleLoginRedirectUri(req)
  );

const loginRedirect = (error, baseClientUrl = null, detail = null) => {
  const url = new URL('/login', baseClientUrl || getPrimaryClientUrl());
  url.searchParams.set('error', error);
  if (detail) url.searchParams.set('detail', detail);
  return url.toString();
};

const createOwnerWorkspace = async (user, practiceName) => {
  const orgName = practiceName || `${user.name}'s Practice`;
  const organization = await Organization.create({
    name: orgName,
    ownerId: user._id,
    industry: 'Dental Practice',
    email: user.email,
  });

  await Location.create({
    organizationId: organization._id,
    name: orgName,
    active: true,
  });

  user.organizationId = organization._id;
  user.role = 'owner';
  await user.save();
  return organization;
};

export const registerUser = async (req, res, next) => {
  try {
    const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
    const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const practiceName = typeof req.body.practiceName === 'string' ? req.body.practiceName.trim() : '';
    const accountType = req.body.accountType === 'customer' ? 'customer' : 'provider';
    const category = typeof req.body.category === 'string' ? req.body.category.trim() : '';
    const invitationToken = typeof req.body.invitation === 'string' ? req.body.invitation.trim() : '';
    const { password } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ success: false, message: 'Name, email and password are required' });
    }

    if (password.length < 8) {
      return res.status(400).json({ success: false, message: 'Password must be at least 8 characters long' });
    }

    if (await User.exists({ email })) {
      return res.status(409).json({ success: false, message: 'This email is already registered.' });
    }

    let assignedRole = isSuperAdminEmail(email)
      ? 'superadmin'
      : accountType === 'customer'
        ? 'customer'
        : 'owner';
    let assignedOrgId = null;

    // Check invitation if supplied
    if (invitationToken) {
      const invitation = await Invitation.findOne({
        token: invitationToken,
        email,
        status: 'pending',
        expiresAt: { $gt: new Date() },
      });

      if (!invitation) {
        return res.status(400).json({
          success: false,
          message: 'The team invitation is invalid, has expired, or was already used.',
        });
      }

      assignedRole = invitation.role;
      assignedOrgId = invitation.organizationId;
    }

    const user = await User.create({
      name,
      email,
      passwordHash: await hashPassword(password),
      role: assignedRole,
      organizationId: assignedOrgId,
    });

    if (invitationToken && assignedOrgId) {
      await Invitation.updateOne(
        { token: invitationToken },
        { status: 'accepted', acceptedAt: new Date() }
      );
    } else if (assignedRole === 'owner') {
      const org = await createOwnerWorkspace(user, practiceName);
      if (category) {
        org.category = category;
        org.industry = category;
        await org.save();
      }
    }

    const token = generateToken(user._id);
    if (res.setAuthCookie) {
      res.setAuthCookie(token);
    }

    return res.status(201).json({
      success: true,
      message: 'Account created successfully',
      data: {
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
          organizationId: user.organizationId,
        },
        token,
      },
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ success: false, message: 'This email is already registered.' });
    }
    return next(error);
  }
};

export const loginUser = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Email and password are required' });
    }

    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const user = await findUserByEmail(cleanEmail);

    if (!user) {
      return res.status(401).json({ success: false, message: 'Invalid email or password' });
    }

    // Check lock
    if (user.lockUntil && user.lockUntil > new Date()) {
      const minutesRemaining = Math.ceil((user.lockUntil - new Date()) / 60000);
      return res.status(403).json({
        success: false,
        message: `Account is temporarily locked. Please try again in ${minutesRemaining} minute(s).`,
      });
    }

    if (!user.passwordHash || !(await comparePassword(password, user.passwordHash))) {
      user.failedLoginAttempts = (user.failedLoginAttempts || 0) + 1;
      if (user.failedLoginAttempts >= 5) {
        user.lockUntil = new Date(Date.now() + 15 * 60 * 1000); // 15 min lock
      }
      await user.save();
      return res.status(401).json({ success: false, message: 'Invalid email or password' });
    }

    const resetLoginRole = user.role;
    user.failedLoginAttempts = 0;
    user.lockUntil = null;
    user.lastLoginAt = new Date();
    if (isSuperAdminEmail(user.email)) {
      user.role = 'superadmin';
    } else {
      user.role = resetLoginRole;
    }
    await user.save();

    const token = generateToken(user._id);
    if (res.setAuthCookie) {
      res.setAuthCookie(token);
    }

    return res.status(200).json({
      success: true,
      message: 'Login successful',
      data: {
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
          organizationId: user.organizationId,
        },
        token,
      },
    });
  } catch (error) {
    return next(error);
  }
};

export const logoutUser = (req, res) => {
  if (res.clearAuthCookie) {
    res.clearAuthCookie();
  }
  return res.json({ success: true, message: 'Logged out successfully' });
};

export const getMe = async (req, res, next) => {
  try {
    const organization = req.user.organizationId
      ? await Organization.findById(req.user.organizationId)
      : null;
    return res.status(200).json({
      success: true,
      message: 'User session restored',
      data: {
        user: {
          id: req.user._id,
          name: req.user.name,
          email: req.user.email,
          role: req.user.role,
          organizationId: req.user.organizationId,
          avatar: req.user.avatar,
        },
        organization,
      },
    });
  } catch (error) {
    return next(error);
  }
};

export const forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ success: false, message: 'Email address is required' });

    const user = await User.findOne({ email: email.trim().toLowerCase() });
    if (!user) {
      // Return 200 to prevent user enumeration
      return res.json({
        success: true,
        message: 'If an account exists with this email, a password reset link has been sent.',
      });
    }

    const resetToken = crypto.randomBytes(32).toString('hex');
    user.resetPasswordToken = crypto.createHash('sha256').update(resetToken).digest('hex');
    user.resetPasswordExpiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour
    await user.save();

    const clientUrl = getPrimaryClientUrl(req);
    const resetUrl = `${clientUrl}/login?resetToken=${resetToken}`;

    await sendEmail({
      to: user.email,
      subject: 'Reset your ReviewGrin password',
      html: `
        <div style="font-family:'Poppins',sans-serif,Arial;max-width:560px;margin:0 auto;padding:24px;border:1px solid #E2E8F0;border-radius:16px;background:#ffffff">
          <h2 style="color:#0A2540;margin-top:0">Password Reset Request</h2>
          <p style="color:#5B6B7F;font-size:14px;line-height:1.6">We received a request to reset your password. Click the link below to set a new password:</p>
          <div style="text-align:center;margin:28px 0">
            <a href="${resetUrl}" style="display:inline-block;padding:12px 28px;background:#0FB5A6;color:#ffffff;border-radius:30px;text-decoration:none;font-weight:700;font-size:14px">
              Reset Password
            </a>
          </div>
          <p style="color:#94A3B8;font-size:12px;text-align:center">This link will expire in 1 hour. If you didn't request this, you can safely ignore this email.</p>
        </div>
      `,
    });

    res.json({
      success: true,
      message: 'If an account exists with this email, a password reset link has been sent.',
    });
  } catch (error) {
    next(error);
  }
};

export const resetPassword = async (req, res, next) => {
  try {
    const { token, newPassword } = req.body;
    if (!token || !newPassword) {
      return res.status(400).json({ success: false, message: 'Reset token and new password are required' });
    }

    if (newPassword.length < 8) {
      return res.status(400).json({ success: false, message: 'Password must be at least 8 characters' });
    }

    const hashedToken = crypto.createHash('sha256').update(token).digest('hex');
    const user = await User.findOne({
      resetPasswordToken: hashedToken,
      resetPasswordExpiresAt: { $gt: new Date() },
    });

    if (!user) {
      return res.status(400).json({ success: false, message: 'Password reset link is invalid or has expired' });
    }

    user.passwordHash = await hashPassword(newPassword);
    user.resetPasswordToken = undefined;
    user.resetPasswordExpiresAt = undefined;
    user.failedLoginAttempts = 0;
    user.lockUntil = null;
    await user.save();

    res.json({ success: true, message: 'Password reset successfully. You can now sign in.' });
  } catch (error) {
    next(error);
  }
};

export const getGoogleLoginUrl = (req, res) => {
  try {
    const intent = req.query.intent === 'signup' ? 'signup' : 'login';
    const accountType = req.query.accountType === 'customer' ? 'customer' : 'provider';
    const clientOrigin = getPrimaryClientUrl(req);
    const state = jwt.sign(
      { purpose: 'google_login', intent, accountType, clientOrigin },
      process.env.JWT_SECRET,
      { expiresIn: '10m' }
    );
    const url = getOAuthClient(req).generateAuthUrl({
      access_type: 'offline',
      scope: [
        'https://www.googleapis.com/auth/userinfo.profile',
        'https://www.googleapis.com/auth/userinfo.email',
        'openid',
      ],
      prompt: 'select_account',
      state,
    });

    return res.json({ success: true, data: { url } });
  } catch (error) {
    console.error('[Google login URL generation failed]:', error);
    return res.status(500).json({ success: false, message: 'Failed to generate Google Login URL' });
  }
};

export const handleGoogleLoginCallback = async (req, res) => {
  let targetClientUrl = getPrimaryClientUrl(req);
  try {
    const { code, state, error: googleError } = req.query;

    let statePayload = null;
    if (state) {
      try {
        statePayload = jwt.verify(state, process.env.JWT_SECRET);
        if (
          statePayload.clientOrigin &&
          getAllowedClientOrigins().includes(statePayload.clientOrigin)
        ) {
          targetClientUrl = statePayload.clientOrigin;
        }
      } catch {
        return res.redirect(loginRedirect('google_state', targetClientUrl));
      }
    }

    if (googleError) {
      return res.redirect(
        loginRedirect('google_failed', targetClientUrl, String(googleError).slice(0, 80))
      );
    }

    if (!code) return res.redirect(loginRedirect('no_code', targetClientUrl));
    if (!statePayload) return res.redirect(loginRedirect('google_state', targetClientUrl));

    if (
      statePayload.purpose !== 'google_login' ||
      !['login', 'signup'].includes(statePayload.intent)
    ) {
      return res.redirect(loginRedirect('google_state', targetClientUrl));
    }

    const oauth2Client = getOAuthClient(req);
    const { tokens } = await oauth2Client.getToken(code);
    oauth2Client.setCredentials(tokens);

    const oauth2 = google.oauth2({ version: 'v2', auth: oauth2Client });
    const { data: googleUser } = await oauth2.userinfo.get();
    if (googleUser.verified_email !== true || !googleUser.email) {
      return res.redirect(loginRedirect('google_unverified', targetClientUrl));
    }

    const email = googleUser.email.trim().toLowerCase();
    const googleId = googleUser.id;
    let user = await User.findOne({ email });

    if (user?.googleId && user.googleId !== googleId) {
      return res.redirect(loginRedirect('google_account_mismatch', targetClientUrl));
    }

    if (!user) {
      const invitation = await Invitation.findOne({
        email,
        status: 'pending',
        expiresAt: { $gt: new Date() },
      });

      if (!invitation && statePayload.intent !== 'signup') {
        return res.redirect(loginRedirect('invite_required', targetClientUrl));
      }

      const isCustomerSignup = statePayload.intent === 'signup' && statePayload.accountType === 'customer';
      const roleForNewGoogleUser = isSuperAdminEmail(email)
        ? 'superadmin'
        : invitation?.role || (isCustomerSignup ? 'customer' : 'owner');
      user = await User.create({
        name: googleUser.name || email.split('@')[0],
        email,
        googleId,
        avatar: googleUser.picture || '',
        provider: 'google',
        role: roleForNewGoogleUser,
        organizationId: invitation?.organizationId,
      });

      if (invitation) {
        invitation.status = 'accepted';
        invitation.acceptedAt = new Date();
        await invitation.save();
      } else if (roleForNewGoogleUser === 'owner') {
        await createOwnerWorkspace(user);
      }
    } else {
      user.googleId = googleId;
      if (googleUser.picture) user.avatar = googleUser.picture;
      user.provider = 'google';
      if (isSuperAdminEmail(email)) user.role = 'superadmin';
      await user.save();
    }

    const token = generateToken(user._id);
    if (res.setAuthCookie) {
      res.setAuthCookie(token);
    }

    const callbackUrl = new URL('/auth/callback', targetClientUrl);
    callbackUrl.searchParams.set('token', token);
    return res.redirect(callbackUrl.toString());
  } catch (error) {
    const googleDetail =
      error?.response?.data?.error || error?.message || 'unknown_error';
    console.error('[Google login callback error]:', googleDetail, error);
    return res.redirect(
      loginRedirect('google_failed', targetClientUrl, String(googleDetail).slice(0, 80))
    );
  }
};

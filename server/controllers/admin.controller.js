import mongoose from 'mongoose';
import User from '../models/User.js';
import Organization from '../models/Organization.js';
import Service from '../models/Service.js';
import Conversation from '../models/Conversation.js';
import Message from '../models/Message.js';
import Review from '../models/Review.js';
import ReviewRequest from '../models/ReviewRequest.js';
import Subscription from '../models/Subscription.js';
import UsageLog from '../models/UsageLog.js';
import AuditLog from '../models/AuditLog.model.js';
import { isSmsConfigured } from '../services/sms.service.js';
import { isStripeConfigured } from '../services/stripe.service.js';

export const getAdminOverview = async (req, res, next) => {
  try {
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

    const [
      totalUsers,
      usersByRoleAgg,
      totalOrganizations,
      listedOrganizations,
      totalServices,
      activeServices,
      totalConversations,
      liveConversations,
      totalMessages,
      totalReviews,
      totalRequests,
      subsByPlanAgg,
      usageAgg,
    ] = await Promise.all([
      User.countDocuments(),
      User.aggregate([{ $group: { _id: '$role', count: { $sum: 1 } } }]),
      Organization.countDocuments(),
      Organization.countDocuments({ isListedInMarketplace: { $ne: false } }),
      Service.countDocuments(),
      Service.countDocuments({ active: true }),
      Conversation.countDocuments(),
      Conversation.countDocuments({ mode: 'provider_live' }),
      Message.countDocuments(),
      Review.countDocuments(),
      ReviewRequest.countDocuments(),
      Subscription.aggregate([{ $group: { _id: '$plan', count: { $sum: 1 } } }]),
      UsageLog.aggregate([
        { $match: { createdAt: { $gte: thirtyDaysAgo } } },
        {
          $group: {
            _id: '$eventType',
            events: { $sum: 1 },
            units: { $sum: '$units' },
          },
        },
      ]),
    ]);

    const usersByRole = {};
    for (const r of usersByRoleAgg) usersByRole[r._id || 'unknown'] = r.count;

    const plans = {};
    for (const p of subsByPlanAgg) plans[p._id || 'starter'] = p.count;

    const usage30d = {};
    for (const u of usageAgg) {
      usage30d[u._id] = { events: u.events, units: u.units };
    }

    res.json({
      success: true,
      data: {
        counts: {
          totalUsers,
          usersByRole,
          totalOrganizations,
          listedOrganizations,
          totalServices,
          activeServices,
          totalConversations,
          liveConversations,
          totalMessages,
          totalReviews,
          totalRequests,
          plans,
        },
        usage30d,
        systemHealth: {
          databaseReady: mongoose.connection.readyState === 1,
          geminiConfigured: Boolean(
            process.env.GEMINI_API_KEY && !process.env.GEMINI_API_KEY.includes('placeholder')
          ),
          emailConfigured: Boolean(
            (process.env.RESEND_API_KEY && !process.env.RESEND_API_KEY.includes('placeholder')) ||
              process.env.SMTP_USER ||
              process.env.GMAIL_USER
          ),
          googleOAuthConfigured: Boolean(
            process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
          ),
          smsConfigured: isSmsConfigured(),
          stripeConfigured: isStripeConfigured(),
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

export const listOrganizations = async (req, res, next) => {
  try {
    const { search = '', page = 1, limit = 25 } = req.query;
    const filter = {};
    if (search.trim()) {
      const q = search.trim();
      filter.$or = [
        { name: { $regex: q, $options: 'i' } },
        { category: { $regex: q, $options: 'i' } },
        { email: { $regex: q, $options: 'i' } },
      ];
    }

    const parsedLimit = Math.min(Math.max(1, Number(limit) || 25), 100);
    const parsedPage = Math.max(1, Number(page) || 1);
    const skip = (parsedPage - 1) * parsedLimit;

    const [orgs, total] = await Promise.all([
      Organization.find(filter)
        .populate('ownerId', 'name email')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parsedLimit)
        .lean(),
      Organization.countDocuments(filter),
    ]);

    const orgIds = orgs.map((o) => o._id);
    const [subs, svcCounts, convCounts] = await Promise.all([
      Subscription.find({ organizationId: { $in: orgIds } }).lean(),
      Service.aggregate([
        { $match: { organizationId: { $in: orgIds } } },
        { $group: { _id: '$organizationId', count: { $sum: 1 } } },
      ]),
      Conversation.aggregate([
        { $match: { organizationId: { $in: orgIds } } },
        { $group: { _id: '$organizationId', count: { $sum: 1 } } },
      ]),
    ]);

    const subMap = new Map(subs.map((s) => [s.organizationId.toString(), s]));
    const svcMap = new Map(svcCounts.map((s) => [s._id.toString(), s.count]));
    const convMap = new Map(convCounts.map((c) => [c._id.toString(), c.count]));

    const items = orgs.map((org) => {
      const id = org._id.toString();
      const sub = subMap.get(id);
      return {
        ...org,
        subscription: sub
          ? {
              plan: sub.plan,
              status: sub.status,
              aiResponseUsageThisMonth: sub.aiResponseUsageThisMonth,
              reviewRequestUsageThisMonth: sub.reviewRequestUsageThisMonth,
            }
          : { plan: 'starter', status: 'active', aiResponseUsageThisMonth: 0, reviewRequestUsageThisMonth: 0 },
        serviceCount: svcMap.get(id) || 0,
        conversationCount: convMap.get(id) || 0,
      };
    });

    res.json({
      success: true,
      data: {
        organizations: items,
        pagination: { total, page: parsedPage, limit: parsedLimit, pages: Math.ceil(total / parsedLimit) || 1 },
      },
    });
  } catch (error) {
    next(error);
  }
};

export const updateOrganizationByAdmin = async (req, res, next) => {
  try {
    const { isListedInMarketplace, chatEnabled, category, plan, subscriptionStatus } = req.body || {};

    const orgUpdates = {};
    if (typeof isListedInMarketplace === 'boolean') orgUpdates.isListedInMarketplace = isListedInMarketplace;
    if (typeof chatEnabled === 'boolean') orgUpdates.chatEnabled = chatEnabled;
    if (typeof category === 'string' && category.trim()) {
      orgUpdates.category = category.trim();
      orgUpdates.industry = category.trim();
    }

    const organization = await Organization.findByIdAndUpdate(req.params.id, orgUpdates, {
      new: true,
      runValidators: true,
    });
    if (!organization) {
      return res.status(404).json({ success: false, message: 'Organization not found.' });
    }

    let subscription = null;
    if (plan || subscriptionStatus) {
      const subUpdates = {};
      if (plan && ['starter', 'growth', 'agency'].includes(plan)) subUpdates.plan = plan;
      if (
        subscriptionStatus &&
        ['active', 'trialing', 'past_due', 'canceled', 'incomplete', 'unpaid'].includes(subscriptionStatus)
      ) {
        subUpdates.status = subscriptionStatus;
      }

      subscription = await Subscription.findOneAndUpdate(
        { organizationId: organization._id },
        { $set: subUpdates, $setOnInsert: { organizationId: organization._id } },
        { new: true, upsert: true }
      );
    }

    res.json({
      success: true,
      message: 'Provider settings updated.',
      data: { organization, subscription },
    });
  } catch (error) {
    next(error);
  }
};

export const listUsers = async (req, res, next) => {
  try {
    const { search = '', role = 'all', page = 1, limit = 30 } = req.query;
    const filter = {};
    if (role && role !== 'all') {
      filter.role = role;
    }
    if (search.trim()) {
      const q = search.trim();
      filter.$or = [
        { name: { $regex: q, $options: 'i' } },
        { email: { $regex: q, $options: 'i' } },
      ];
    }

    const parsedLimit = Math.min(Math.max(1, Number(limit) || 30), 100);
    const parsedPage = Math.max(1, Number(page) || 1);
    const skip = (parsedPage - 1) * parsedLimit;

    const [users, total] = await Promise.all([
      User.find(filter)
        .select('name email role provider organizationId lockUntil lastLoginAt createdAt')
        .populate('organizationId', 'name')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parsedLimit)
        .lean(),
      User.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: {
        users,
        pagination: { total, page: parsedPage, limit: parsedLimit, pages: Math.ceil(total / parsedLimit) || 1 },
      },
    });
  } catch (error) {
    next(error);
  }
};

export const updateUserByAdmin = async (req, res, next) => {
  try {
    const { locked, role } = req.body || {};
    const target = await User.findById(req.params.id);
    if (!target) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    if (target._id.toString() === req.user._id.toString() && (locked === true || (role && role !== 'superadmin'))) {
      return res.status(400).json({
        success: false,
        message: 'You cannot suspend or downgrade your own central administrator account.',
      });
    }

    if (typeof locked === 'boolean') {
      target.lockUntil = locked ? new Date(Date.now() + 10 * 365 * 24 * 60 * 60 * 1000) : null;
      target.failedLoginAttempts = 0;
    }

    if (role && ['customer', 'staff', 'admin', 'owner', 'superadmin'].includes(role)) {
      if (['staff', 'admin', 'owner'].includes(role) && !target.organizationId) {
        return res.status(400).json({
          success: false,
          message: 'Cannot assign a workspace role to an account without an organization.',
        });
      }
      target.role = role;
    }

    await target.save();

    res.json({
      success: true,
      message: 'User account updated.',
      data: {
        user: {
          _id: target._id,
          name: target.name,
          email: target.email,
          role: target.role,
          lockUntil: target.lockUntil,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

export const listAllServices = async (req, res, next) => {
  try {
    const { search = '', active = 'all', page = 1, limit = 30 } = req.query;
    const filter = {};
    if (active === 'true') filter.active = true;
    if (active === 'false') filter.active = false;
    if (search.trim()) {
      const q = search.trim();
      filter.$or = [
        { title: { $regex: q, $options: 'i' } },
        { category: { $regex: q, $options: 'i' } },
        { city: { $regex: q, $options: 'i' } },
      ];
    }

    const parsedLimit = Math.min(Math.max(1, Number(limit) || 30), 100);
    const parsedPage = Math.max(1, Number(page) || 1);
    const skip = (parsedPage - 1) * parsedLimit;

    const [services, total] = await Promise.all([
      Service.find(filter)
        .populate('organizationId', 'name category')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parsedLimit)
        .lean(),
      Service.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: {
        services,
        pagination: { total, page: parsedPage, limit: parsedLimit, pages: Math.ceil(total / parsedLimit) || 1 },
      },
    });
  } catch (error) {
    next(error);
  }
};

export const updateServiceByAdmin = async (req, res, next) => {
  try {
    const { active } = req.body || {};
    const service = await Service.findByIdAndUpdate(
      req.params.id,
      { ...(typeof active === 'boolean' ? { active } : {}) },
      { new: true }
    );
    if (!service) {
      return res.status(404).json({ success: false, message: 'Service not found.' });
    }
    res.json({ success: true, message: 'Service status updated.', data: { service } });
  } catch (error) {
    next(error);
  }
};

export const deleteServiceByAdmin = async (req, res, next) => {
  try {
    const deleted = await Service.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Service not found.' });
    }
    res.json({ success: true, message: 'Service deleted.' });
  } catch (error) {
    next(error);
  }
};

export const listAllConversations = async (req, res, next) => {
  try {
    const { mode = 'all', page = 1, limit = 30 } = req.query;
    const filter = {};
    if (mode && mode !== 'all') filter.mode = mode;

    const parsedLimit = Math.min(Math.max(1, Number(limit) || 30), 100);
    const parsedPage = Math.max(1, Number(page) || 1);
    const skip = (parsedPage - 1) * parsedLimit;

    const [conversations, total] = await Promise.all([
      Conversation.find(filter)
        .populate('customerId', 'name email')
        .populate('organizationId', 'name category')
        .populate('matchedServiceId', 'title')
        .sort({ lastMessageAt: -1 })
        .skip(skip)
        .limit(parsedLimit)
        .lean(),
      Conversation.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: {
        conversations,
        pagination: { total, page: parsedPage, limit: parsedLimit, pages: Math.ceil(total / parsedLimit) || 1 },
      },
    });
  } catch (error) {
    next(error);
  }
};

export const updateConversationByAdmin = async (req, res, next) => {
  try {
    const { status } = req.body || {};
    if (!['active', 'resolved'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status.' });
    }
    const conversation = await Conversation.findById(req.params.id);
    if (!conversation) {
      return res.status(404).json({ success: false, message: 'Conversation not found.' });
    }
    conversation.status = status;
    if (status === 'resolved') conversation.mode = 'closed';
    else if (conversation.organizationId) conversation.mode = 'provider_live';
    await conversation.save();

    res.json({ success: true, message: 'Conversation updated.', data: { conversation } });
  } catch (error) {
    next(error);
  }
};

export const listUsageAndAuditLogs = async (req, res, next) => {
  try {
    const [usageLogs, auditLogs] = await Promise.all([
      UsageLog.find()
        .populate('organizationId', 'name')
        .populate('userId', 'name email')
        .sort({ createdAt: -1 })
        .limit(50)
        .lean(),
      AuditLog.find()
        .populate('userId', 'name email')
        .populate('orgId', 'name')
        .sort({ createdAt: -1 })
        .limit(50)
        .lean(),
    ]);

    res.json({
      success: true,
      data: { usageLogs, auditLogs },
    });
  } catch (error) {
    next(error);
  }
};

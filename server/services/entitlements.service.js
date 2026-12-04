import Subscription from '../models/Subscription.js';
import Location from '../models/Location.js';
import User from '../models/User.js';
import Invitation from '../models/Invitation.js';

export const PLAN_LIMITS = {
  starter: {
    maxLocations: 1,
    maxAiResponsesPerMonth: 50,
    maxReviewRequestsPerMonth: 100,
    maxTeamMembers: 3,
  },
  growth: {
    maxLocations: 5,
    maxAiResponsesPerMonth: 250,
    maxReviewRequestsPerMonth: 500,
    maxTeamMembers: 10,
  },
  agency: {
    maxLocations: 50,
    maxAiResponsesPerMonth: 1000,
    maxReviewRequestsPerMonth: 5000,
    maxTeamMembers: 50,
  },
};

export const getPlanLimits = (plan = 'starter') => {
  return PLAN_LIMITS[plan] || PLAN_LIMITS.starter;
};

/**
 * Fetches the organization's subscription or provisions a default Starter plan,
 * resetting monthly usage counters if the calendar month has rolled over.
 */
export const getOrCreateSubscription = async (organizationId) => {
  let subscription = await Subscription.findOne({ organizationId });
  if (!subscription) {
    subscription = await Subscription.create({
      organizationId,
      plan: 'starter',
      status: 'active',
      usagePeriodStart: new Date(),
    });
    return subscription;
  }

  const now = new Date();
  const periodStart = subscription.usagePeriodStart ? new Date(subscription.usagePeriodStart) : null;
  const isNewMonth =
    !periodStart ||
    periodStart.getUTCFullYear() !== now.getUTCFullYear() ||
    periodStart.getUTCMonth() !== now.getUTCMonth();

  if (isNewMonth) {
    subscription.aiResponseUsageThisMonth = 0;
    subscription.reviewRequestUsageThisMonth = 0;
    subscription.usagePeriodStart = now;
    await subscription.save();
  }

  return subscription;
};

const isSubscriptionUsable = (subscription) => {
  return !['canceled', 'unpaid'].includes(subscription.status);
};

export const checkLocationEntitlement = async (organizationId) => {
  const subscription = await getOrCreateSubscription(organizationId);
  if (!isSubscriptionUsable(subscription)) {
    return {
      allowed: false,
      message: 'Your subscription is inactive. Please update billing in Settings.',
    };
  }

  const limits = getPlanLimits(subscription.plan);
  const current = await Location.countDocuments({ organizationId, active: true });

  if (current >= limits.maxLocations) {
    return {
      allowed: false,
      current,
      limit: limits.maxLocations,
      message: `Your ${subscription.plan} plan allows up to ${limits.maxLocations} active location(s). Please upgrade to add more.`,
    };
  }

  return { allowed: true, current, limit: limits.maxLocations };
};

export const checkAiResponseEntitlement = async (organizationId) => {
  const subscription = await getOrCreateSubscription(organizationId);
  if (!isSubscriptionUsable(subscription)) {
    return {
      allowed: false,
      message: 'Your subscription is inactive. Please update billing in Settings.',
    };
  }

  const limits = getPlanLimits(subscription.plan);
  const current = subscription.aiResponseUsageThisMonth || 0;

  if (current >= limits.maxAiResponsesPerMonth) {
    return {
      allowed: false,
      current,
      limit: limits.maxAiResponsesPerMonth,
      message: `Monthly limit of ${limits.maxAiResponsesPerMonth} AI responses reached on your ${subscription.plan} plan. Please upgrade in Settings.`,
    };
  }

  return { allowed: true, current, limit: limits.maxAiResponsesPerMonth };
};

export const incrementAiResponseUsage = async (organizationId) => {
  await getOrCreateSubscription(organizationId);
  await Subscription.updateOne(
    { organizationId },
    { $inc: { aiResponseUsageThisMonth: 1 } }
  );
};

export const checkReviewRequestEntitlement = async (organizationId) => {
  const subscription = await getOrCreateSubscription(organizationId);
  if (!isSubscriptionUsable(subscription)) {
    return {
      allowed: false,
      message: 'Your subscription is inactive. Please update billing in Settings.',
    };
  }

  const limits = getPlanLimits(subscription.plan);
  const current = subscription.reviewRequestUsageThisMonth || 0;

  if (current >= limits.maxReviewRequestsPerMonth) {
    return {
      allowed: false,
      current,
      limit: limits.maxReviewRequestsPerMonth,
      message: `Monthly limit of ${limits.maxReviewRequestsPerMonth} patient review requests reached on your ${subscription.plan} plan. Please upgrade in Settings.`,
    };
  }

  return { allowed: true, current, limit: limits.maxReviewRequestsPerMonth };
};

export const incrementReviewRequestUsage = async (organizationId) => {
  await getOrCreateSubscription(organizationId);
  await Subscription.updateOne(
    { organizationId },
    { $inc: { reviewRequestUsageThisMonth: 1 } }
  );
};

export const checkTeamMemberEntitlement = async (organizationId) => {
  const subscription = await getOrCreateSubscription(organizationId);
  if (!isSubscriptionUsable(subscription)) {
    return {
      allowed: false,
      message: 'Your subscription is inactive. Please update billing in Settings.',
    };
  }

  const limits = getPlanLimits(subscription.plan);
  const [memberCount, pendingInviteCount] = await Promise.all([
    User.countDocuments({ organizationId }),
    Invitation.countDocuments({
      organizationId,
      status: 'pending',
      expiresAt: { $gt: new Date() },
    }),
  ]);

  const current = memberCount + pendingInviteCount;
  if (current >= limits.maxTeamMembers) {
    return {
      allowed: false,
      current,
      limit: limits.maxTeamMembers,
      message: `Your ${subscription.plan} plan allows up to ${limits.maxTeamMembers} team member(s). Please upgrade in Settings.`,
    };
  }

  return { allowed: true, current, limit: limits.maxTeamMembers };
};

export default {
  PLAN_LIMITS,
  getPlanLimits,
  getOrCreateSubscription,
  checkLocationEntitlement,
  checkAiResponseEntitlement,
  incrementAiResponseUsage,
  checkReviewRequestEntitlement,
  incrementReviewRequestUsage,
  checkTeamMemberEntitlement,
};

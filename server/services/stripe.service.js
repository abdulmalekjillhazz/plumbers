import crypto from 'crypto';
import Subscription from '../models/Subscription.js';
import { getOrCreateSubscription, getPlanLimits } from './entitlements.service.js';

export const isStripeConfigured = () => {
  const key = process.env.STRIPE_SECRET_KEY;
  return Boolean(key && !key.includes('placeholder') && key.startsWith('sk_'));
};

const getPriceIdForPlan = (plan, interval = 'monthly') => {
  const normalizedPlan = String(plan || '').toLowerCase();
  const isAnnual = interval === 'annual';

  if (normalizedPlan === 'growth') {
    return isAnnual
      ? process.env.STRIPE_GROWTH_ANNUAL_PRICE_ID
      : process.env.STRIPE_GROWTH_MONTHLY_PRICE_ID;
  }
  if (normalizedPlan === 'agency') {
    return isAnnual
      ? process.env.STRIPE_AGENCY_ANNUAL_PRICE_ID
      : process.env.STRIPE_AGENCY_MONTHLY_PRICE_ID;
  }
  return null;
};

const stripeRequest = async (endpoint, params = {}) => {
  const secretKey = process.env.STRIPE_SECRET_KEY;
  const body = new URLSearchParams();

  const appendParams = (obj, prefix = '') => {
    for (const [k, v] of Object.entries(obj)) {
      if (v === undefined || v === null) continue;
      const key = prefix ? `${prefix}[${k}]` : k;
      if (typeof v === 'object' && !Array.isArray(v)) {
        appendParams(v, key);
      } else if (Array.isArray(v)) {
        v.forEach((item, idx) => {
          if (typeof item === 'object') {
            appendParams(item, `${key}[${idx}]`);
          } else {
            body.append(`${key}[${idx}]`, String(item));
          }
        });
      } else {
        body.append(key, String(v));
      }
    }
  };

  appendParams(params);

  const response = await fetch(`https://api.stripe.com/v1${endpoint}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${secretKey}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: body.toString(),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const err = new Error(data?.error?.message || `Stripe API error (${response.status})`);
    err.statusCode = response.status >= 400 && response.status < 500 ? 400 : 502;
    throw err;
  }
  return data;
};

export const getSubscriptionSummary = async (organizationId) => {
  const subscription = await getOrCreateSubscription(organizationId);
  const limits = getPlanLimits(subscription.plan);

  return {
    subscription: {
      id: subscription._id,
      plan: subscription.plan,
      status: subscription.status,
      currentPeriodStart: subscription.currentPeriodStart,
      currentPeriodEnd: subscription.currentPeriodEnd,
      cancelAtPeriodEnd: subscription.cancelAtPeriodEnd,
      aiUsage: subscription.aiResponseUsageThisMonth || 0,
      reviewRequestUsage: subscription.reviewRequestUsageThisMonth || 0,
      stripeConfigured: isStripeConfigured(),
    },
    limits,
  };
};

export const createCheckoutSession = async ({ organizationId, plan, interval = 'monthly', userEmail }) => {
  if (!isStripeConfigured()) {
    const err = new Error('Stripe billing is not configured yet. Add STRIPE_SECRET_KEY and Price IDs to server/.env.');
    err.statusCode = 503;
    throw err;
  }

  const priceId = getPriceIdForPlan(plan, interval);
  if (!priceId) {
    const err = new Error(`No Stripe Price ID configured for plan "${plan}" (${interval}).`);
    err.statusCode = 400;
    throw err;
  }

  const subscription = await getOrCreateSubscription(organizationId);
  const clientUrl = process.env.CLIENT_URL || 'http://localhost:3000';

  const params = {
    mode: 'subscription',
    success_url: `${clientUrl}/dashboard/settings?billing=success`,
    cancel_url: `${clientUrl}/dashboard/settings?billing=canceled`,
    line_items: [{ price: priceId, quantity: 1 }],
    client_reference_id: String(organizationId),
    metadata: {
      organizationId: String(organizationId),
      plan: String(plan).toLowerCase(),
    },
    subscription_data: {
      metadata: {
        organizationId: String(organizationId),
        plan: String(plan).toLowerCase(),
      },
    },
  };

  if (subscription.stripeCustomerId) {
    params.customer = subscription.stripeCustomerId;
  } else if (userEmail) {
    params.customer_email = userEmail;
  }

  const session = await stripeRequest('/checkout/sessions', params);
  return { url: session.url, id: session.id };
};

export const createBillingPortalSession = async ({ organizationId }) => {
  if (!isStripeConfigured()) {
    const err = new Error('Stripe billing is not configured yet. Add STRIPE_SECRET_KEY to server/.env.');
    err.statusCode = 503;
    throw err;
  }

  const subscription = await getOrCreateSubscription(organizationId);
  if (!subscription.stripeCustomerId) {
    const err = new Error('No active Stripe billing profile found. Upgrade to a paid plan first.');
    err.statusCode = 400;
    throw err;
  }

  const clientUrl = process.env.CLIENT_URL || 'http://localhost:3000';
  const portal = await stripeRequest('/billing_portal/sessions', {
    customer: subscription.stripeCustomerId,
    return_url: `${clientUrl}/dashboard/settings`,
  });

  return { url: portal.url };
};

/**
 * Verifies Stripe webhook signature (`t=...,v1=...`) using HMAC-SHA256.
 */
export const verifyStripeWebhook = ({ rawBody, signatureHeader }) => {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!webhookSecret || webhookSecret.includes('placeholder')) {
    const err = new Error('STRIPE_WEBHOOK_SECRET is not configured.');
    err.statusCode = 500;
    throw err;
  }

  if (!signatureHeader || !rawBody) {
    const err = new Error('Missing Stripe webhook signature or payload.');
    err.statusCode = 400;
    throw err;
  }

  const parts = {};
  for (const segment of signatureHeader.split(',')) {
    const [k, v] = segment.split('=');
    if (k && v) {
      parts[k.trim()] = v.trim();
    }
  }

  if (!parts.t || !parts.v1) {
    const err = new Error('Invalid Stripe signature format.');
    err.statusCode = 400;
    throw err;
  }

  const timestamp = Number(parts.t);
  if (!Number.isFinite(timestamp) || Math.abs(Date.now() / 1000 - timestamp) > 300) {
    const err = new Error('Stripe webhook timestamp outside tolerance window.');
    err.statusCode = 400;
    throw err;
  }

  const payloadString = Buffer.isBuffer(rawBody) ? rawBody.toString('utf8') : String(rawBody);
  const signedPayload = `${parts.t}.${payloadString}`;
  const expectedSig = crypto
    .createHmac('sha256', webhookSecret)
    .update(signedPayload, 'utf8')
    .digest('hex');

  const expectedBuf = Buffer.from(expectedSig, 'hex');
  const receivedBuf = Buffer.from(parts.v1, 'hex');

  if (
    expectedBuf.length !== receivedBuf.length ||
    !crypto.timingSafeEqual(expectedBuf, receivedBuf)
  ) {
    const err = new Error('Stripe webhook signature verification failed.');
    err.statusCode = 400;
    throw err;
  }

  return JSON.parse(payloadString);
};

const inferPlanFromPriceId = (priceId) => {
  if (!priceId) return null;
  if (
    priceId === process.env.STRIPE_GROWTH_MONTHLY_PRICE_ID ||
    priceId === process.env.STRIPE_GROWTH_ANNUAL_PRICE_ID
  ) {
    return 'growth';
  }
  if (
    priceId === process.env.STRIPE_AGENCY_MONTHLY_PRICE_ID ||
    priceId === process.env.STRIPE_AGENCY_ANNUAL_PRICE_ID
  ) {
    return 'agency';
  }
  return null;
};

export const handleStripeWebhookEvent = async (event) => {
  const eventId = event?.id;
  if (!eventId) return { received: true, ignored: true };

  // Idempotency guard
  const alreadyProcessed = await Subscription.findOne({ processedWebhookEvents: eventId });
  if (alreadyProcessed) {
    return { received: true, duplicate: true };
  }

  const obj = event.data?.object || {};
  const orgId = obj.metadata?.organizationId || obj.client_reference_id;

  let subscriptionDoc = null;
  if (orgId) {
    subscriptionDoc = await getOrCreateSubscription(orgId);
  } else if (obj.customer) {
    subscriptionDoc = await Subscription.findOne({ stripeCustomerId: obj.customer });
  } else if (obj.subscription) {
    subscriptionDoc = await Subscription.findOne({ stripeSubscriptionId: obj.subscription });
  }

  if (!subscriptionDoc) {
    return { received: true, ignored: true };
  }

  switch (event.type) {
    case 'checkout.session.completed': {
      if (obj.customer) subscriptionDoc.stripeCustomerId = obj.customer;
      if (obj.subscription) subscriptionDoc.stripeSubscriptionId = obj.subscription;
      if (obj.metadata?.plan && ['starter', 'growth', 'agency'].includes(obj.metadata.plan)) {
        subscriptionDoc.plan = obj.metadata.plan;
      }
      subscriptionDoc.status = 'active';
      break;
    }
    case 'customer.subscription.created':
    case 'customer.subscription.updated': {
      if (obj.customer) subscriptionDoc.stripeCustomerId = obj.customer;
      if (obj.id) subscriptionDoc.stripeSubscriptionId = obj.id;
      const priceId = obj.items?.data?.[0]?.price?.id;
      const inferred = obj.metadata?.plan || inferPlanFromPriceId(priceId);
      if (inferred && ['starter', 'growth', 'agency'].includes(inferred)) {
        subscriptionDoc.plan = inferred;
      }
      if (obj.status) subscriptionDoc.status = obj.status;
      if (obj.current_period_start) {
        subscriptionDoc.currentPeriodStart = new Date(obj.current_period_start * 1000);
      }
      if (obj.current_period_end) {
        subscriptionDoc.currentPeriodEnd = new Date(obj.current_period_end * 1000);
      }
      subscriptionDoc.cancelAtPeriodEnd = Boolean(obj.cancel_at_period_end);
      break;
    }
    case 'customer.subscription.deleted': {
      subscriptionDoc.status = 'canceled';
      subscriptionDoc.plan = 'starter';
      subscriptionDoc.cancelAtPeriodEnd = false;
      break;
    }
    case 'invoice.payment_failed': {
      subscriptionDoc.status = 'past_due';
      break;
    }
    case 'invoice.payment_succeeded': {
      subscriptionDoc.status = 'active';
      break;
    }
    default:
      break;
  }

  subscriptionDoc.processedWebhookEvents = [
    ...subscriptionDoc.processedWebhookEvents.slice(-49),
    eventId,
  ];
  await subscriptionDoc.save();

  return { received: true, processed: event.type };
};

export default {
  isStripeConfigured,
  getSubscriptionSummary,
  createCheckoutSession,
  createBillingPortalSession,
  verifyStripeWebhook,
  handleStripeWebhookEvent,
};

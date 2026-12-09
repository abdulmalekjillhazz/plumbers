import crypto from 'crypto';
import { google } from 'googleapis';
import GoogleToken from '../models/GoogleToken.js';
import Location from '../models/Location.js';
import Review from '../models/Review.js';
import { sendNewReviewAlert } from './notification.service.js';
import { cleanEnv, resolveOAuthRedirectUri } from '../utils/url.js';

const getBusinessRedirectUri = (req = null) =>
  resolveOAuthRedirectUri(req, process.env.GOOGLE_REDIRECT_URI, '/api/google/callback');

export const getOAuthClient = (req = null) => {
  return new google.auth.OAuth2(
    cleanEnv(process.env.GOOGLE_CLIENT_ID),
    cleanEnv(process.env.GOOGLE_CLIENT_SECRET),
    getBusinessRedirectUri(req)
  );
};

const getStateSecret = () => {
  return process.env.JWT_SECRET || 'reviewgrin-oauth-state-fallback';
};

/**
 * Generates an HMAC-SHA256 signed OAuth state token bound to user and organization.
 */
export const generateOAuthState = ({
  userId,
  organizationId,
  action = 'connect_business',
  clientOrigin = null,
}) => {
  const payload = {
    userId: String(userId),
    orgId: String(organizationId),
    organizationId: String(organizationId),
    action,
    clientOrigin,
    nonce: crypto.randomBytes(16).toString('hex'),
    exp: Date.now() + 15 * 60 * 1000, // 15 minutes
  };

  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getStateSecret())
    .update(encoded)
    .digest('base64url');

  return `${encoded}.${sig}`;
};

/**
 * Verifies the HMAC-SHA256 OAuth state token and checks expiration.
 */
export const verifyOAuthState = (state) => {
  if (!state || typeof state !== 'string' || !state.includes('.')) {
    throw new Error('Invalid OAuth state parameter');
  }

  const [encoded, sig] = state.split('.');
  const expectedSig = crypto
    .createHmac('sha256', getStateSecret())
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    throw new Error('OAuth state signature mismatch');
  }

  const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
  if (!payload.exp || Date.now() > payload.exp) {
    throw new Error('OAuth state token has expired');
  }

  return payload;
};

const getAuthorizedClient = async (organizationId) => {
  const tokenDoc = await GoogleToken.findOne({ organizationId });
  if (!tokenDoc || tokenDoc.status !== 'connected') {
    const err = new Error('Google Business Profile is not connected. Please connect it in Settings.');
    err.statusCode = 400;
    throw err;
  }

  const oauth2Client = getOAuthClient();
  const accessToken = tokenDoc.getAccessToken();
  const refreshToken = tokenDoc.getRefreshToken();

  oauth2Client.setCredentials({
    access_token: accessToken,
    refresh_token: refreshToken || undefined,
    expiry_date: tokenDoc.expiryDate ? tokenDoc.expiryDate.getTime() : undefined,
  });

  oauth2Client.on('tokens', async (tokens) => {
    try {
      if (tokens.access_token) tokenDoc.setAccessToken(tokens.access_token);
      if (tokens.refresh_token) tokenDoc.setRefreshToken(tokens.refresh_token);
      if (tokens.expiry_date) tokenDoc.expiryDate = new Date(tokens.expiry_date);
      tokenDoc.lastRefreshAt = new Date();
      tokenDoc.lastError = null;
      await tokenDoc.save();
    } catch (saveErr) {
      console.error('[Google Token Auto-Save Error]:', saveErr.message);
    }
  });

  // Ensure token is fresh
  const { token } = await oauth2Client.getAccessToken();
  return { oauth2Client, accessToken: token, tokenDoc };
};

export const listGoogleAccounts = async (organizationId) => {
  const { oauth2Client } = await getAuthorizedClient(organizationId);
  const service = google.mybusinessaccountmanagement({ version: 'v1', auth: oauth2Client });
  const response = await service.accounts.list();
  return response.data?.accounts || [];
};

export const listGoogleLocations = async (organizationId, accountName) => {
  const { oauth2Client } = await getAuthorizedClient(organizationId);
  const service = google.mybusinessbusinessinformation({ version: 'v1', auth: oauth2Client });
  const response = await service.accounts.locations.list({
    parent: accountName,
    readMask: 'name,title,storefrontAddress,metadata',
    pageSize: 100,
  });
  return response.data?.locations || [];
};

const STAR_RATING_MAP = {
  ONE: 1,
  TWO: 2,
  THREE: 3,
  FOUR: 4,
  FIVE: 5,
};

const buildReviewsEndpoint = (accountName, locationName) => {
  if (locationName.startsWith('accounts/')) {
    return `https://mybusiness.googleapis.com/v4/${locationName}/reviews`;
  }
  const cleanAccount = accountName?.startsWith('accounts/') ? accountName : `accounts/${accountName}`;
  const cleanLocation = locationName?.startsWith('locations/') ? locationName : `locations/${locationName}`;
  return `https://mybusiness.googleapis.com/v4/${cleanAccount}/${cleanLocation}/reviews`;
};

export const syncGoogleReviewsForLocation = async ({ organizationId, locationId }) => {
  const location = await Location.findOne({ _id: locationId, organizationId });
  if (!location || !location.googleLocationResourceName) {
    const err = new Error('No linked Google location found. Please select a location in Settings.');
    err.statusCode = 400;
    throw err;
  }

  const { accessToken, tokenDoc } = await getAuthorizedClient(organizationId);
  const accountName = location.googleAccountResourceName || tokenDoc.accountName;
  if (!accountName) {
    const err = new Error('Google Business account reference missing. Please re-select your location in Settings.');
    err.statusCode = 400;
    throw err;
  }

  location.lastSyncStatus = 'in_progress';
  location.lastSyncError = null;
  await location.save();

  let created = 0;
  let updated = 0;
  let pageToken = null;

  try {
    const baseUrl = buildReviewsEndpoint(accountName, location.googleLocationResourceName);

    do {
      const url = new URL(baseUrl);
      url.searchParams.set('pageSize', '50');
      if (pageToken) url.searchParams.set('pageToken', pageToken);

      const res = await fetch(url.toString(), {
        headers: { Authorization: `Bearer ${accessToken}` },
      });

      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(payload?.error?.message || `Google Reviews API error (${res.status})`);
      }

      const reviews = payload.reviews || [];
      for (const item of reviews) {
        const externalReviewId = item.reviewId || item.name?.split('/').pop();
        if (!externalReviewId) continue;

        const rating = STAR_RATING_MAP[item.starRating] || 5;
        const reviewDate = item.createTime ? new Date(item.createTime) : new Date();
        const hasReply = Boolean(item.reviewReply?.comment);

        const existing = await Review.findOne({ organizationId, externalReviewId });
        if (!existing) {
          const newReview = await Review.create({
            organizationId,
            locationId: location._id,
            externalReviewId,
            googleReviewName: item.name,
            source: 'google',
            customerDisplayName: item.reviewer?.displayName || 'Google Reviewer',
            rating,
            reviewText: item.comment || '',
            reviewDate,
            createTime: item.createTime ? new Date(item.createTime) : undefined,
            updateTime: item.updateTime ? new Date(item.updateTime) : undefined,
            responseText: hasReply ? item.reviewReply.comment : undefined,
            respondedAt: item.reviewReply?.updateTime ? new Date(item.reviewReply.updateTime) : undefined,
            responseStatus: hasReply ? 'responded' : 'unanswered',
            publishStatus: hasReply ? 'published' : 'draft',
          });
          created++;
          if (!hasReply) {
            sendNewReviewAlert({ organizationId, review: newReview });
          }
        } else {
          existing.googleReviewName = item.name || existing.googleReviewName;
          existing.customerDisplayName = item.reviewer?.displayName || existing.customerDisplayName;
          existing.rating = rating;
          existing.reviewText = item.comment ?? existing.reviewText;
          existing.updateTime = item.updateTime ? new Date(item.updateTime) : existing.updateTime;
          if (hasReply) {
            existing.responseText = item.reviewReply.comment;
            existing.respondedAt = item.reviewReply.updateTime
              ? new Date(item.reviewReply.updateTime)
              : existing.respondedAt;
            existing.responseStatus = 'responded';
            existing.publishStatus = 'published';
          }
          await existing.save();
          updated++;
        }
      }

      pageToken = payload.nextPageToken || null;
    } while (pageToken);

    const [totalCount, avgAgg] = await Promise.all([
      Review.countDocuments({ organizationId, locationId: location._id }),
      Review.aggregate([
        { $match: { organizationId: location.organizationId, locationId: location._id } },
        { $group: { _id: null, avg: { $avg: '$rating' } } },
      ]),
    ]);

    location.lastSyncStatus = 'success';
    location.lastSyncedAt = new Date();
    location.reviewCount = totalCount;
    location.averageRating = avgAgg[0]?.avg ? Number(avgAgg[0].avg.toFixed(2)) : 0;
    await location.save();

    return { created, updated, total: totalCount };
  } catch (error) {
    location.lastSyncStatus = 'failed';
    location.lastSyncError = error.message;
    await location.save();
    throw error;
  }
};

export const publishReplyToGoogle = async ({ organizationId, reviewId, responseText }) => {
  const review = await Review.findOne({ _id: reviewId, organizationId });
  if (!review) {
    const err = new Error('Review not found');
    err.statusCode = 404;
    throw err;
  }

  // Demo reviews or reviews without a Google resource name stay local-only
  if (review.source === 'demo' || !review.googleReviewName) {
    review.responseText = responseText;
    review.responseStatus = 'responded';
    review.publishStatus = 'published';
    review.respondedAt = new Date();
    review.publishError = undefined;
    await review.save();
    return { review, localOnly: true };
  }

  const { accessToken } = await getAuthorizedClient(organizationId);
  review.publishStatus = 'publishing';
  await review.save();

  const endpoint = `https://mybusiness.googleapis.com/v4/${review.googleReviewName}/reply`;
  const response = await fetch(endpoint, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ comment: responseText }),
  });

  if (!response.ok) {
    const errPayload = await response.json().catch(() => ({}));
    const message = errPayload?.error?.message || `Google API rejected reply (${response.status})`;
    review.publishStatus = 'failed';
    review.publishError = message;
    await review.save();

    const err = new Error(message);
    err.statusCode = 502;
    throw err;
  }

  review.responseText = responseText;
  review.responseStatus = 'responded';
  review.publishStatus = 'published';
  review.respondedAt = new Date();
  review.publishError = undefined;
  await review.save();

  return { review, localOnly: false };
};

export const disconnectGoogleBusiness = async (organizationId) => {
  const tokenDoc = await GoogleToken.findOne({ organizationId });
  if (!tokenDoc) {
    return { message: 'Google Business Profile is already disconnected.' };
  }

  try {
    const accessToken = tokenDoc.getAccessToken();
    if (accessToken) {
      const oauth2Client = getOAuthClient();
      await oauth2Client.revokeToken(accessToken).catch(() => {});
    }
  } catch {
    // Ignore token revocation errors during disconnect
  }

  tokenDoc.status = 'disconnected';
  tokenDoc.lastError = null;
  await tokenDoc.save();

  return { message: 'Google Business Profile disconnected successfully.' };
};

export default {
  getOAuthClient,
  generateOAuthState,
  verifyOAuthState,
  listGoogleAccounts,
  listGoogleLocations,
  syncGoogleReviewsForLocation,
  publishReplyToGoogle,
  disconnectGoogleBusiness,
};

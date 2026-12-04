import {
  getOAuthClient,
  generateOAuthState,
  verifyOAuthState,
  listGoogleAccounts,
  listGoogleLocations,
  syncGoogleReviewsForLocation,
  publishReplyToGoogle,
  disconnectGoogleBusiness,
} from '../services/google.service.js';
import GoogleToken from '../models/GoogleToken.js';
import Location from '../models/Location.js';
import Review from '../models/Review.js';
import { getPrimaryClientUrl, getAllowedClientOrigins } from '../utils/url.js';

export const getAuthUrl = (req, res) => {
  try {
    const oauth2Client = getOAuthClient(req);
    const state = generateOAuthState({
      userId: req.user._id,
      organizationId: req.user.organizationId,
      action: 'connect_business',
      clientOrigin: getPrimaryClientUrl(req),
    });

    const url = oauth2Client.generateAuthUrl({
      access_type: 'offline',
      prompt: 'consent',
      scope: ['https://www.googleapis.com/auth/business.manage'],
      state,
    });

    res.json({ success: true, data: { url } });
  } catch (error) {
    console.error('[Google OAuth URL error]:', error);
    res.status(500).json({
      success: false,
      code: 'GOOGLE_AUTH_URL_ERROR',
      message: 'Failed to generate Google authorization link.',
    });
  }
};

export const handleCallback = async (req, res) => {
  let clientUrl = getPrimaryClientUrl(req);
  const { code, state, error: googleError } = req.query;

  if (googleError) {
    console.warn('[Google OAuth Callback] User denied access or provider error:', googleError);
    return res.redirect(`${clientUrl}/dashboard/settings?google=denied`);
  }

  if (!code || !state) {
    return res.redirect(`${clientUrl}/dashboard/settings?google=missing_params`);
  }

  let stateData;
  try {
    stateData = verifyOAuthState(state);
    if (stateData?.clientOrigin && getAllowedClientOrigins().includes(stateData.clientOrigin)) {
      clientUrl = stateData.clientOrigin;
    }
  } catch (stateErr) {
    console.error('[Google OAuth State Error]:', stateErr.message);
    return res.redirect(`${clientUrl}/dashboard/settings?google=state_invalid`);
  }

  const { orgId } = stateData;

  try {
    const oauth2Client = getOAuthClient(req);
    const { tokens } = await oauth2Client.getToken(code);

    let tokenDoc = await GoogleToken.findOne({ organizationId: orgId });
    if (!tokenDoc) {
      tokenDoc = new GoogleToken({
        organizationId: orgId,
        accessTokenEncrypted: 'placeholder',
        accessTokenIv: 'placeholder',
        accessTokenTag: 'placeholder',
      });
    }

    tokenDoc.setAccessToken(tokens.access_token);
    if (tokens.refresh_token) {
      tokenDoc.setRefreshToken(tokens.refresh_token);
    }
    if (tokens.expiry_date) {
      tokenDoc.expiryDate = new Date(tokens.expiry_date);
    }
    tokenDoc.status = 'connected';
    tokenDoc.lastRefreshAt = new Date();
    tokenDoc.lastError = null;
    await tokenDoc.save();

    return res.redirect(`${clientUrl}/dashboard/settings?google=connected`);
  } catch (error) {
    console.error('[Google OAuth Callback Error]:', error);
    return res.redirect(`${clientUrl}/dashboard/settings?google=exchange_failed`);
  }
};

export const getAccounts = async (req, res, next) => {
  try {
    const accounts = await listGoogleAccounts(req.user.organizationId);
    res.json({ success: true, data: { accounts } });
  } catch (error) {
    next(error);
  }
};

export const getLocations = async (req, res, next) => {
  try {
    let { accountName } = req.query;

    if (!accountName) {
      const accounts = await listGoogleAccounts(req.user.organizationId);
      if (!accounts || accounts.length === 0) {
        return res.status(400).json({
          success: false,
          code: 'NO_GOOGLE_ACCOUNTS',
          message: 'No Google Business accounts found. Ensure your Google account has Business Profile manager access.',
        });
      }
      accountName = accounts[0].name;
    }

    const locations = await listGoogleLocations(req.user.organizationId, accountName);
    res.json({ success: true, data: { accountName, locations } });
  } catch (error) {
    next(error);
  }
};

export const selectLocation = async (req, res, next) => {
  try {
    const {
      googleAccountResourceName,
      googleLocationResourceName,
      name,
      address,
      city,
      state,
      zipCode,
      googlePlaceId,
      mapsUri,
    } = req.body;

    if (!googleLocationResourceName) {
      return res.status(400).json({
        success: false,
        message: 'Google location resource name is required.',
      });
    }

    const orgId = req.user.organizationId;

    // Find or create the location entry for this Google location
    let location = await Location.findOne({
      organizationId: orgId,
      googleLocationResourceName,
    });

    if (!location) {
      // Find default location without google location name, or create new
      location = await Location.findOne({
        organizationId: orgId,
        googleLocationResourceName: { $exists: false },
      });

      if (!location) {
        location = new Location({ organizationId: orgId });
      }
    }

    location.googleAccountResourceName = googleAccountResourceName;
    location.googleLocationResourceName = googleLocationResourceName;
    if (name) location.name = name;
    if (address) location.address = address;
    if (city) location.city = city;
    if (state) location.state = state;
    if (zipCode) location.zipCode = zipCode;
    if (googlePlaceId) location.googlePlaceId = googlePlaceId;
    if (mapsUri) location.mapsUri = mapsUri;
    location.active = true;
    location.verified = true;
    await location.save();

    // Update GoogleToken with location binding
    await GoogleToken.findOneAndUpdate(
      { organizationId: orgId },
      {
        accountName: googleAccountResourceName,
        locationName: googleLocationResourceName,
        locationId: location._id,
      }
    );

    res.json({
      success: true,
      message: 'Practice location selected successfully.',
      data: { location },
    });
  } catch (error) {
    next(error);
  }
};

export const syncReviews = async (req, res, next) => {
  try {
    let { locationId } = req.body || {};
    const orgId = req.user.organizationId;

    if (!locationId) {
      // Use active location
      const loc = await Location.findOne({ organizationId: orgId, active: true });
      if (!loc) {
        return res.status(400).json({
          success: false,
          message: 'No practice location configured. Please select a location in Settings first.',
        });
      }
      locationId = loc._id;
    }

    const syncResult = await syncGoogleReviewsForLocation({
      organizationId: orgId,
      locationId,
    });

    res.json({
      success: true,
      message: `Review synchronization finished: ${syncResult.created} new, ${syncResult.updated} updated.`,
      data: syncResult,
    });
  } catch (error) {
    next(error);
  }
};

export const publishResponse = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { responseText } = req.body || {};

    if (!responseText || !responseText.trim()) {
      return res.status(400).json({ success: false, message: 'Response text is required' });
    }

    const result = await publishReplyToGoogle({
      organizationId: req.user.organizationId,
      reviewId: id,
      responseText: responseText.trim(),
    });

    res.json({
      success: true,
      message: result.localOnly
        ? 'Response published to practice records.'
        : 'Response published directly to Google Business Profile.',
      data: { review: result.review },
    });
  } catch (error) {
    next(error);
  }
};

export const disconnect = async (req, res, next) => {
  try {
    const result = await disconnectGoogleBusiness(req.user.organizationId);
    res.json({ success: true, ...result });
  } catch (error) {
    next(error);
  }
};

export const getStatus = async (req, res, next) => {
  try {
    const orgId = req.user.organizationId;
    const [tokenDoc, location] = await Promise.all([
      GoogleToken.findOne({ organizationId: orgId }),
      Location.findOne({ organizationId: orgId, active: true }),
    ]);

    const isConnected = Boolean(tokenDoc && tokenDoc.status === 'connected');

    res.json({
      success: true,
      data: {
        connected: isConnected,
        accountName: tokenDoc?.accountName || null,
        locationName: location?.name || tokenDoc?.locationName || null,
        locationResourceName: location?.googleLocationResourceName || null,
        locationId: location?._id || null,
        lastSyncedAt: location?.lastSyncedAt || null,
        lastSyncStatus: location?.lastSyncStatus || 'idle',
        lastSyncError: location?.lastSyncError || null,
        reviewCount: location?.reviewCount || 0,
        averageRating: location?.averageRating || 0,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Webhook handler for Google Pub/Sub Business Profile notifications
 */
export const handleNotifications = async (req, res) => {
  try {
    // Acknowledge receipt immediately to satisfy Pub/Sub
    const message = req.body?.message;
    if (message?.data) {
      const decodedData = Buffer.from(message.data, 'base64').toString('utf8');
      console.log('[Google Pub/Sub Notification]:', decodedData);
    }
    return res.status(200).send();
  } catch (err) {
    console.error('[Google Pub/Sub Error]:', err.message);
    return res.status(200).send(); // Always 200 to prevent infinite pub/sub retries
  }
};

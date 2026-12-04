import Organization from '../models/Organization.js';
import Location from '../models/Location.js';
import User from '../models/User.js';
import GoogleToken from '../models/GoogleToken.js';
import { checkLocationEntitlement } from '../services/entitlements.service.js';

export const getBusiness = async (req, res, next) => {
  try {
    const orgId = req.user.organizationId;
    if (!orgId) {
      return res.status(404).json({ success: false, message: 'No practice found for this account' });
    }

    const [organization, locations, tokenDoc] = await Promise.all([
      Organization.findById(orgId),
      Location.find({ organizationId: orgId, active: true }).sort({ createdAt: 1 }),
      GoogleToken.findOne({ organizationId: orgId }),
    ]);

    if (!organization) {
      return res.status(404).json({ success: false, message: 'Practice record not found' });
    }

    res.status(200).json({
      success: true,
      message: 'Business fetched successfully',
      data: {
        organization,
        locations,
        googleConnected: Boolean(tokenDoc && tokenDoc.status === 'connected'),
        googleAccountName: tokenDoc?.accountName || null,
        googleLocationName: tokenDoc?.locationName || null,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const updateBusiness = async (req, res, next) => {
  try {
    const orgId = req.user.organizationId;
    if (!orgId) {
      return res.status(404).json({ success: false, message: 'No practice found for this account' });
    }

    const allowedFields = [
      'name',
      'industry',
      'category',
      'description',
      'serviceAreas',
      'isListedInMarketplace',
      'chatEnabled',
      'website',
      'email',
      'phone',
      'address',
      'city',
      'state',
      'zipCode',
      'country',
      'logo',
      'googlePlaceId',
      'aiTone',
      'customTonePrompt',
      'notificationPreferences',
      'reviewRequestTemplate',
    ];

    const updates = {};
    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    }

    const organization = await Organization.findByIdAndUpdate(orgId, updates, {
      new: true,
      runValidators: true,
    });

    // If address changed, also sync to primary location
    if (updates.name || updates.address || updates.city || updates.state || updates.zipCode) {
      const primaryLoc = await Location.findOne({ organizationId: orgId });
      if (primaryLoc) {
        if (updates.name) primaryLoc.name = updates.name;
        if (updates.address) primaryLoc.address = updates.address;
        if (updates.city) primaryLoc.city = updates.city;
        if (updates.state) primaryLoc.state = updates.state;
        if (updates.zipCode) primaryLoc.zipCode = updates.zipCode;
        if (updates.googlePlaceId) primaryLoc.googlePlaceId = updates.googlePlaceId;
        await primaryLoc.save();
      }
    }

    res.status(200).json({
      success: true,
      message: 'Practice settings updated successfully',
      data: { organization },
    });
  } catch (error) {
    next(error);
  }
};

export const addLocation = async (req, res, next) => {
  try {
    const orgId = req.user.organizationId;
    const { name, address, city, state, zipCode, country, timezone, googlePlaceId } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, message: 'Location name is required' });
    }

    // Check plan limits
    const entitlement = await checkLocationEntitlement(orgId);
    if (!entitlement.allowed) {
      return res.status(403).json({ success: false, message: entitlement.message });
    }

    const location = await Location.create({
      organizationId: orgId,
      name: name.trim(),
      address,
      city,
      state,
      zipCode,
      country: country || 'US',
      timezone: timezone || 'America/Chicago',
      googlePlaceId,
      active: true,
    });

    res.status(201).json({
      success: true,
      message: 'New practice location added successfully',
      data: { location },
    });
  } catch (error) {
    next(error);
  }
};

export const updateLocation = async (req, res, next) => {
  try {
    const orgId = req.user.organizationId;
    const { id } = req.params;

    const location = await Location.findOneAndUpdate(
      { _id: id, organizationId: orgId },
      req.body,
      { new: true, runValidators: true }
    );

    if (!location) {
      return res.status(404).json({ success: false, message: 'Location not found' });
    }

    res.json({
      success: true,
      message: 'Location updated successfully',
      data: { location },
    });
  } catch (error) {
    next(error);
  }
};

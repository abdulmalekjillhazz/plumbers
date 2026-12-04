import express from 'express';
import Organization from '../models/Organization.js';
import { protect } from '../middleware/auth.middleware.js';
import { requireAdminOrOwner, requireOrganization } from '../middleware/rbac.middleware.js';

const router = express.Router();

router.use(protect, requireOrganization);

router.get('/status', async (req, res, next) => {
  try {
    const organization = await Organization.findById(req.user.organizationId);
    if (!organization) {
      return res.status(404).json({ success: false, message: 'Practice not found' });
    }

    res.json({
      success: true,
      data: {
        onboardingCompleted: organization.onboardingCompleted,
        onboardingStep: organization.onboardingStep,
        organization,
      },
    });
  } catch (error) {
    next(error);
  }
});

router.patch('/step', requireAdminOrOwner, async (req, res, next) => {
  try {
    const { step, completed, name, phone, address, city, state, zipCode, aiTone, googlePlaceId } = req.body;

    const updates = {};
    if (typeof step === 'number' && step >= 1 && step <= 7) {
      updates.onboardingStep = step;
    }
    if (typeof completed === 'boolean') {
      updates.onboardingCompleted = completed;
    }
    if (name !== undefined) updates.name = name;
    if (phone !== undefined) updates.phone = phone;
    if (address !== undefined) updates.address = address;
    if (city !== undefined) updates.city = city;
    if (state !== undefined) updates.state = state;
    if (zipCode !== undefined) updates.zipCode = zipCode;
    if (aiTone !== undefined) updates.aiTone = aiTone;
    if (googlePlaceId !== undefined) updates.googlePlaceId = googlePlaceId;

    const organization = await Organization.findByIdAndUpdate(
      req.user.organizationId,
      updates,
      { new: true, runValidators: true }
    );

    res.json({
      success: true,
      message: 'Onboarding progress updated',
      data: { organization },
    });
  } catch (error) {
    next(error);
  }
});

export default router;

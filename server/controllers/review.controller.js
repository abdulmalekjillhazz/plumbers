import Review from '../models/Review.js';
import Organization from '../models/Organization.js';
import { generateReviewResponse } from '../services/ai.service.js';
import { publishReplyToGoogle } from '../services/google.service.js';
import {
  checkAiResponseEntitlement,
  incrementAiResponseUsage,
} from '../services/entitlements.service.js';
import { sendResponseConfirmation } from '../services/notification.service.js';

export const getReviews = async (req, res, next) => {
  try {
    const { status, rating, search, sort = '-reviewDate', page = 1, limit = 10 } = req.query;

    // Strict multi-tenant isolation
    const filter = { organizationId: req.user.organizationId };

    if (status === 'unanswered') filter.responseStatus = 'unanswered';
    if (status === 'responded') filter.responseStatus = 'responded';
    if (status === 'positive') filter.rating = { $gte: 4 };
    if (status === 'neutral') filter.rating = 3;
    if (status === 'negative') filter.rating = { $lte: 2 };

    if (rating && !isNaN(Number(rating))) {
      filter.rating = Number(rating);
    }

    if (search && typeof search === 'string') {
      const cleanSearch = search.trim();
      if (cleanSearch) {
        filter.$or = [
          { customerDisplayName: { $regex: cleanSearch, $options: 'i' } },
          { reviewText: { $regex: cleanSearch, $options: 'i' } },
        ];
      }
    }

    // Whitelist sort fields to prevent unexpected sort injection
    const allowedSortFields = {
      '-reviewDate': { reviewDate: -1 },
      'reviewDate': { reviewDate: 1 },
      '-rating': { rating: -1 },
      'rating': { rating: 1 },
      '-createdAt': { createdAt: -1 },
    };
    const sortOption = allowedSortFields[sort] || { reviewDate: -1 };

    const parsedLimit = Math.min(Math.max(1, Number(limit) || 10), 100);
    const parsedPage = Math.max(1, Number(page) || 1);
    const skip = (parsedPage - 1) * parsedLimit;

    const [reviews, total] = await Promise.all([
      Review.find(filter).sort(sortOption).skip(skip).limit(parsedLimit).lean(),
      Review.countDocuments(filter),
    ]);

    res.status(200).json({
      success: true,
      message: 'Reviews fetched successfully',
      data: {
        reviews,
        pagination: {
          total,
          page: parsedPage,
          limit: parsedLimit,
          pages: Math.ceil(total / parsedLimit) || 1,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getReviewById = async (req, res, next) => {
  try {
    const review = await Review.findOne({
      _id: req.params.id,
      organizationId: req.user.organizationId,
    });

    if (!review) {
      return res.status(404).json({ success: false, message: 'Review not found' });
    }

    res.status(200).json({ success: true, message: 'Review fetched successfully', data: { review } });
  } catch (error) {
    next(error);
  }
};

export const updateReview = async (req, res, next) => {
  try {
    const { responseText, publishStatus } = req.body;

    const updates = {};
    if (responseText !== undefined) updates.responseText = responseText;
    if (publishStatus && ['draft', 'failed'].includes(publishStatus)) {
      updates.publishStatus = publishStatus;
    }

    const review = await Review.findOneAndUpdate(
      { _id: req.params.id, organizationId: req.user.organizationId },
      updates,
      { new: true, runValidators: true }
    );

    if (!review) {
      return res.status(404).json({ success: false, message: 'Review not found' });
    }

    res.status(200).json({
      success: true,
      message: 'Draft response saved locally',
      data: { review },
    });
  } catch (error) {
    next(error);
  }
};

export const respondToReview = async (req, res, next) => {
  try {
    const { responseText, publishToGoogle = false } = req.body;

    if (!responseText || !responseText.trim()) {
      return res.status(400).json({ success: false, message: 'Response text is required' });
    }

    const cleanText = responseText.trim();
    const review = await Review.findOne({
      _id: req.params.id,
      organizationId: req.user.organizationId,
    });

    if (!review) {
      return res.status(404).json({ success: false, message: 'Review not found' });
    }

    if (publishToGoogle) {
      // Check RBAC permission for publishing
      if (req.user.role === 'staff') {
        return res.status(403).json({
          success: false,
          message: 'Only Practice Owners and Administrators can publish responses directly to Google.',
        });
      }

      // Delegate to genuine Google API publisher
      const publishResult = await publishReplyToGoogle({
        organizationId: req.user.organizationId,
        reviewId: review._id,
        responseText: cleanText,
      });

      sendResponseConfirmation({ organizationId: req.user.organizationId, review: publishResult.review });

      return res.status(200).json({
        success: true,
        message: publishResult.localOnly
          ? 'Response published to practice records.'
          : 'Response published directly to Google Business Profile.',
        data: { review: publishResult.review },
      });
    }

    // Save as local draft or answered locally
    review.responseText = cleanText;
    review.publishStatus = 'draft';
    await review.save();

    res.status(200).json({
      success: true,
      message: 'Response draft saved locally.',
      data: { review },
    });
  } catch (error) {
    next(error);
  }
};

export const generateAIResponse = async (req, res, next) => {
  try {
    const orgId = req.user.organizationId;

    // Check plan entitlement for AI responses
    const entitlement = await checkAiResponseEntitlement(orgId);
    if (!entitlement.allowed) {
      return res.status(403).json({
        success: false,
        code: 'PLAN_LIMIT_REACHED',
        message: entitlement.message,
      });
    }

    const review = await Review.findOne({
      _id: req.params.id,
      organizationId: orgId,
    });

    if (!review) {
      return res.status(404).json({ success: false, message: 'Review not found' });
    }

    const organization = await Organization.findById(orgId);
    const tone = req.body?.tone || organization.aiTone || 'Warm';

    const suggestedResponse = await generateReviewResponse({
      businessName: organization.name,
      businessType: organization.industry,
      rating: review.rating,
      reviewText: review.reviewText,
      tone,
      customTonePrompt: organization.customTonePrompt,
    });

    // Record usage
    await incrementAiResponseUsage(orgId);

    res.status(200).json({
      success: true,
      message: 'AI response suggestion generated successfully',
      data: { suggestedResponse, tone },
    });
  } catch (error) {
    next(error);
  }
};

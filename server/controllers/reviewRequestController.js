import crypto from 'crypto';
import ReviewRequest from '../models/ReviewRequest.js';
import Organization from '../models/Organization.js';
import Location from '../models/Location.js';
import { sendEmail } from '../utils/sendEmail.js';
import { getPrimaryClientUrl } from '../utils/url.js';
import { isSmsConfigured, sendSms } from '../services/sms.service.js';
import {
  checkReviewRequestEntitlement,
  incrementReviewRequestUsage,
} from '../services/entitlements.service.js';

export const createReviewRequest = async (req, res, next) => {
  try {
    const { customerName, customerEmail, customerPhone, locationId, consent, deliveryChannel = 'email' } = req.body;
    const orgId = req.user.organizationId;

    if (!customerName || !customerName.trim()) {
      return res.status(400).json({ success: false, message: 'Customer name is required' });
    }

    if (!customerEmail || !customerEmail.trim()) {
      return res.status(400).json({ success: false, message: 'Customer email is required' });
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(customerEmail.trim()) || customerEmail.length > 254) {
      return res.status(400).json({ success: false, message: 'Please enter a valid email address' });
    }

    if (!consent) {
      return res.status(400).json({
        success: false,
        message: 'Patient consent is required to send review invitations under messaging regulations.',
      });
    }

    // Check plan entitlement for monthly review requests
    const entitlement = await checkReviewRequestEntitlement(orgId);
    if (!entitlement.allowed) {
      return res.status(403).json({
        success: false,
        code: 'PLAN_LIMIT_REACHED',
        message: entitlement.message,
      });
    }

    const [org, location] = await Promise.all([
      Organization.findById(orgId),
      locationId ? Location.findOne({ _id: locationId, organizationId: orgId }) : Location.findOne({ organizationId: orgId, active: true }),
    ]);

    // Derive canonical Google review link safely
    let finalReviewLink = '';
    if (location?.googlePlaceId) {
      finalReviewLink = `https://search.google.com/local/writereview?placeid=${location.googlePlaceId}`;
    } else if (org?.googlePlaceId) {
      finalReviewLink = `https://search.google.com/local/writereview?placeid=${org.googlePlaceId}`;
    } else if (location?.mapsUri) {
      finalReviewLink = location.mapsUri;
    } else {
      finalReviewLink = `https://www.google.com/search?q=${encodeURIComponent(org?.name || 'Dental Practice')}`;
    }

    const secureToken = crypto.randomBytes(32).toString('hex');

    const request = await ReviewRequest.create({
      organization: orgId,
      location: location?._id || null,
      createdBy: req.user._id,
      customerName: customerName.trim(),
      customerEmail: customerEmail.trim().toLowerCase(),
      customerPhone: customerPhone ? customerPhone.trim() : undefined,
      reviewLink: finalReviewLink,
      consent: true,
      token: secureToken,
      deliveryChannel: ['email', 'sms', 'both'].includes(deliveryChannel) ? deliveryChannel : 'email',
      status: 'pending',
    });

    await incrementReviewRequestUsage(orgId);

    res.status(201).json({
      success: true,
      message: 'Review request created successfully',
      data: request,
    });
  } catch (err) {
    next(err);
  }
};

export const getReviewRequests = async (req, res, next) => {
  try {
    const { page = 1, limit = 20, status, search } = req.query;
    const orgId = req.user.organizationId;

    const filter = { organization: orgId };
    if (status && status !== 'all') {
      filter.status = status;
    }

    if (search && typeof search === 'string') {
      const clean = search.trim();
      if (clean) {
        filter.$or = [
          { customerName: { $regex: clean, $options: 'i' } },
          { customerEmail: { $regex: clean, $options: 'i' } },
        ];
      }
    }

    const parsedLimit = Math.min(Math.max(1, Number(limit) || 20), 100);
    const parsedPage = Math.max(1, Number(page) || 1);
    const skip = (parsedPage - 1) * parsedLimit;

    const [requests, total] = await Promise.all([
      ReviewRequest.find(filter)
        .populate('location', 'name')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parsedLimit)
        .lean(),
      ReviewRequest.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: requests,
      pagination: {
        total,
        page: parsedPage,
        limit: parsedLimit,
        pages: Math.ceil(total / parsedLimit) || 1,
      },
    });
  } catch (err) {
    next(err);
  }
};

export const sendReviewRequest = async (req, res, next) => {
  try {
    const { id } = req.params;
    const orgId = req.user.organizationId;

    const request = await ReviewRequest.findOne({ _id: id, organization: orgId });
    if (!request) {
      return res.status(404).json({ success: false, message: 'Review request not found' });
    }

    const org = await Organization.findById(orgId);
    const clientUrl = getPrimaryClientUrl(req);
    const publicReviewUrl = `${clientUrl}/review/${request.token}`;

    const deliveryChannel = request.deliveryChannel || 'email';
    let emailSuccess = false;
    let smsNotice = null;

    // Send Email
    if (deliveryChannel === 'email' || deliveryChannel === 'both') {
      const subject = org?.reviewRequestTemplate?.subject || `How was your visit at ${org?.name || 'our practice'}?`;
      const html = `
        <div style="font-family:'Poppins',sans-serif,Arial;max-width:560px;margin:0 auto;padding:28px;border:1px solid #E2E8F0;border-radius:16px;background:#ffffff">
          <h2 style="color:#0A2540;margin-top:0">Hi ${escapeHtml(request.customerName)},</h2>
          <p style="color:#5B6B7F;font-size:14px;line-height:1.6">Thank you for visiting <strong>${escapeHtml(org?.name || 'our practice')}</strong>!</p>
          <p style="color:#5B6B7F;font-size:14px;line-height:1.6">Would you take a moment to share your genuine experience on Google? Unbiased reviews help our clinical team continually improve and help neighbors find quality care.</p>
          <div style="text-align:center;margin:28px 0">
            <a href="${publicReviewUrl}" style="display:inline-block;padding:14px 32px;background:#0FB5A6;color:#ffffff;border-radius:30px;text-decoration:none;font-weight:700;font-size:14px;box-shadow:0 4px 14px rgba(15,181,166,0.3)">
              Share Your Feedback on Google
            </a>
          </div>
          <p style="color:#94A3B8;font-size:12px;text-align:center">If button does not work, visit: <a href="${publicReviewUrl}" style="color:#0FB5A6">${publicReviewUrl}</a></p>
        </div>
      `;

      await sendEmail({
        to: request.customerEmail,
        subject,
        html,
      });
      emailSuccess = true;
    }

    // Handle SMS
    if (deliveryChannel === 'sms' || deliveryChannel === 'both') {
      if (request.customerPhone) {
        if (!isSmsConfigured()) {
          smsNotice = 'SMS provider is currently unconfigured. Invitation was sent via email only.';
        } else {
          const smsResult = await sendSms({
            to: request.customerPhone,
            body: `Hi ${request.customerName}, thank you for choosing ${org?.name || 'our practice'}! We'd appreciate your feedback: ${publicReviewUrl}`,
          });
          if (!smsResult.success) {
            smsNotice = `SMS delivery could not be completed: ${smsResult.error || smsResult.message}`;
          }
        }
      } else {
        smsNotice = 'No phone number provided on request; sent via email only.';
      }
    }

    request.status = 'sent';
    request.sentAt = new Date();
    await request.save();

    res.json({
      success: true,
      message: smsNotice
        ? `Review invitation dispatched. Notice: ${smsNotice}`
        : 'Review invitation sent successfully.',
      data: request,
      smsNotice,
    });
  } catch (err) {
    next(err);
  }
};

export const deleteReviewRequest = async (req, res, next) => {
  try {
    const { id } = req.params;
    const orgId = req.user.organizationId;

    const request = await ReviewRequest.findOneAndDelete({ _id: id, organization: orgId });
    if (!request) {
      return res.status(404).json({ success: false, message: 'Review request not found' });
    }

    res.json({ success: true, message: 'Review request deleted successfully' });
  } catch (err) {
    next(err);
  }
};

/**
 * Public endpoint when customer opens /review/:token
 * Unbiased, compliant landing page data - tracks openedAt
 */
export const getPublicReviewInvitation = async (req, res, next) => {
  try {
    const { token } = req.params;
    const request = await ReviewRequest.findOne({ token }).populate('organization', 'name industry logo');

    if (!request) {
      return res.status(404).json({ success: false, message: 'Review invitation link is invalid or has expired.' });
    }

    if (!request.openedAt) {
      request.openedAt = new Date();
      if (request.status === 'sent') {
        request.status = 'opened';
      }
      await request.save();
    }

    res.json({
      success: true,
      data: {
        customerName: request.customerName,
        practiceName: request.organization?.name || 'Our Practice',
        reviewLink: request.reviewLink,
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Public endpoint when customer clicks through to Google
 */
export const recordPublicReviewClick = async (req, res, next) => {
  try {
    const { token } = req.params;
    const request = await ReviewRequest.findOne({ token });

    if (!request) {
      return res.status(404).json({ success: false, message: 'Invalid token' });
    }

    request.clickedAt = new Date();
    request.completedAt = new Date();
    request.status = 'completed';
    await request.save();

    res.json({ success: true, reviewLink: request.reviewLink });
  } catch (err) {
    next(err);
  }
};

const escapeHtml = (text) => {
  if (!text) return '';
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
};

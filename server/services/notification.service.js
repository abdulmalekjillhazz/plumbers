import User from '../models/User.js';
import Organization from '../models/Organization.js';
import Notification from '../models/Notification.js';
import { sendEmail } from '../utils/sendEmail.js';
import { getPrimaryClientUrl } from '../utils/url.js';
import { getSocketIO } from '../utils/socketRegistry.js';

/**
 * Builds a strict tenant- and user-scoped MongoDB filter for reading/updating notifications.
 */
export const buildNotificationScopeFilter = (user) => {
  if (!user) return { _id: null };

  if (user.role === 'customer' || !user.organizationId) {
    return { recipientUserId: user._id };
  }

  return {
    $or: [
      { recipientUserId: user._id },
      { organizationId: user.organizationId, recipientUserId: null },
    ],
  };
};

/**
 * Persists a notification in MongoDB and broadcasts it to connected Socket.io rooms.
 */
export const createAndEmitNotification = async ({
  io = null,
  recipientUserId = null,
  organizationId = null,
  type = 'system',
  title,
  body,
  link = '/dashboard',
  meta = {},
}) => {
  if (!recipientUserId && !organizationId) return null;
  if (!title || !body) return null;

  try {
    const notification = await Notification.create({
      recipientUserId,
      organizationId,
      type,
      title: String(title).slice(0, 140),
      body: String(body).slice(0, 500),
      link,
      meta,
    });

    const socketServer = io || getSocketIO();
    if (socketServer) {
      const payload = { notification: notification.toObject() };
      if (recipientUserId) {
        socketServer.to(`user:${recipientUserId.toString()}`).emit('notification:new', payload);
      } else if (organizationId) {
        socketServer.to(`org:${organizationId.toString()}`).emit('notification:new', payload);
      }
    }

    return notification;
  } catch (err) {
    console.error('[Notification] createAndEmitNotification failed:', err.message);
    return null;
  }
};

export const sendNewReviewAlert = async ({ organizationId, review }) => {
  try {
    const isNegative = review.rating <= 2;

    await createAndEmitNotification({
      organizationId,
      type: isNegative ? 'negative_review' : 'new_review',
      title: isNegative
        ? `Urgent: ${review.rating}-star review from ${review.customerDisplayName}`
        : `New ${review.rating}-star review from ${review.customerDisplayName}`,
      body: review.reviewText
        ? review.reviewText.slice(0, 200)
        : 'A patient left a new rating on Google.',
      link: '/dashboard/reviews',
      meta: { reviewId: review._id, rating: review.rating },
    });

    const org = await Organization.findById(organizationId);
    const owner = await User.findById(org?.ownerId);
    if (!owner?.email) return;

    const stars = '⭐'.repeat(review.rating);

    await sendEmail({
      to: owner.email,
      subject: isNegative
        ? `🚨 Attention Required: ${review.rating}-star review from ${review.customerDisplayName}`
        : `✨ New ${review.rating}-star review from ${review.customerDisplayName}`,
      html: `
        <div style="font-family:'Poppins',sans-serif,Arial;max-width:560px;margin:0 auto;padding:24px;border:1px solid #E2E8F0;border-radius:16px;background:#ffffff">
          ${isNegative
            ? `<div style="background:#FFF1F2;border-left:4px solid #E11D48;padding:12px 16px;border-radius:8px;margin-bottom:20px">
                <strong style="color:#9F1239">Sub-60s Negative Review Alert</strong>
                <p style="color:#9F1239;margin:4px 0 0;font-size:13px">This review requires immediate attention from your clinic coordinator.</p>
               </div>`
            : ''
          }
          <h2 style="color:#0A2540;margin-top:0">New Patient Review for ${org?.name || 'Your Practice'}</h2>
          <div style="background:#F7FAFD;border-radius:12px;padding:16px;margin:16px 0;border:1px solid #E2E8F0">
            <p style="margin:0 0 8px;font-size:14px"><strong>${review.customerDisplayName}</strong> — ${stars}</p>
            <p style="margin:0;color:#5B6B7F;font-size:13px;line-height:1.6">"${review.reviewText || 'No written review.'}"</p>
          </div>
          <div style="text-align:center;margin:24px 0">
            <a href="${getPrimaryClientUrl()}/dashboard/reviews"
               style="display:inline-block;padding:12px 28px;background:#0FB5A6;color:#ffffff;border-radius:30px;text-decoration:none;font-weight:700;font-size:13px">
              Respond with AI Copilot →
            </a>
          </div>
        </div>
      `,
    });
  } catch (err) {
    console.error('[Notification] sendNewReviewAlert failed:', err.message);
  }
};

export const sendResponseConfirmation = async ({ organizationId, review }) => {
  try {
    await createAndEmitNotification({
      organizationId,
      type: 'review_published',
      title: `Reply published for ${review.customerDisplayName}`,
      body: review.responseText
        ? review.responseText.slice(0, 200)
        : 'Your reply is now live on Google.',
      link: '/dashboard/reviews',
      meta: { reviewId: review._id },
    });

    const org = await Organization.findById(organizationId);
    const owner = await User.findById(org?.ownerId);
    if (!owner?.email) return;

    await sendEmail({
      to: owner.email,
      subject: `✓ Response published for ${review.customerDisplayName}'s review`,
      html: `
        <div style="font-family:'Poppins',sans-serif,Arial;max-width:560px;margin:0 auto;padding:24px;border:1px solid #E2E8F0;border-radius:16px;background:#ffffff">
          <h2 style="color:#0A2540;margin-top:0">Google Response Published</h2>
          <p style="color:#5B6B7F;font-size:14px">Your AI response to <strong>${review.customerDisplayName}</strong>'s review is live on Google Maps.</p>
          <div style="background:#F0FDF4;border-radius:12px;padding:16px;margin:16px 0;border:1px solid #BBF7D0">
            <p style="margin:0;color:#166534;font-size:13px"><strong>Your Published Response:</strong><br/>"${review.responseText}"</p>
          </div>
          <div style="text-align:center;margin:24px 0">
            <a href="${getPrimaryClientUrl()}/dashboard/reviews"
               style="display:inline-block;padding:12px 28px;background:#0A2540;color:#ffffff;border-radius:30px;text-decoration:none;font-weight:700;font-size:13px">
              View Reviews Dashboard
            </a>
          </div>
        </div>
      `,
    });
  } catch (err) {
    console.error('[Notification] sendResponseConfirmation failed:', err.message);
  }
};

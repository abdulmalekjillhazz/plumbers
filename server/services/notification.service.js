import User from '../models/User.js';
import Organization from '../models/Organization.js';
import { sendEmail } from '../utils/sendEmail.js';

export const sendNewReviewAlert = async ({ organizationId, review }) => {
  try {
    const org = await Organization.findById(organizationId);
    const owner = await User.findById(org?.ownerId);
    if (!owner?.email) return;

    const isNegative = review.rating <= 2;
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
            <a href="${process.env.CLIENT_URL || 'http://localhost:3000'}/dashboard/reviews"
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
            <a href="${process.env.CLIENT_URL || 'http://localhost:3000'}/dashboard/reviews"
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

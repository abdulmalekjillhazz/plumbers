import crypto from 'crypto';
import Invitation from '../models/Invitation.js';
import User from '../models/User.js';
import Organization from '../models/Organization.js';
import { sendEmail } from '../utils/sendEmail.js';
import { getPrimaryClientUrl } from '../utils/url.js';
import { checkTeamMemberEntitlement } from '../services/entitlements.service.js';

const INVITATION_LIFETIME_MS = 7 * 24 * 60 * 60 * 1000;

export const getTeam = async (req, res, next) => {
  try {
    const orgId = req.user.organizationId;
    const [members, invitations] = await Promise.all([
      User.find({ organizationId: orgId })
        .select('name email role avatar createdAt lastLoginAt')
        .sort({ createdAt: 1 })
        .lean(),
      Invitation.find({
        organizationId: orgId,
        status: 'pending',
        expiresAt: { $gt: new Date() },
      })
        .select('email role expiresAt createdAt token')
        .sort({ createdAt: -1 })
        .lean(),
    ]);

    res.json({ success: true, data: { members, invitations } });
  } catch (error) {
    next(error);
  }
};

export const createInvitation = async (req, res, next) => {
  try {
    const orgId = req.user.organizationId;
    const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const role = req.body.role;

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
      return res.status(400).json({ success: false, message: 'Please enter a valid email address' });
    }

    if (!['admin', 'staff'].includes(role)) {
      return res.status(400).json({ success: false, message: 'Invitations must specify admin or staff role' });
    }

    if (email === req.user.email.toLowerCase()) {
      return res.status(400).json({ success: false, message: 'You cannot invite yourself to your own practice' });
    }

    // Check plan limits
    const entitlement = await checkTeamMemberEntitlement(orgId);
    if (!entitlement.allowed) {
      return res.status(403).json({ success: false, message: entitlement.message });
    }

    const existingUser = await User.findOne({ email });
    if (existingUser?.organizationId) {
      const message = existingUser.organizationId.equals(orgId)
        ? 'This person is already a member of your practice team.'
        : 'This email is already associated with another practice account.';
      return res.status(409).json({ success: false, message });
    }

    const org = await Organization.findById(orgId);
    const expiresAt = new Date(Date.now() + INVITATION_LIFETIME_MS);
    const token = crypto.randomBytes(32).toString('hex');

    // Revoke any previous pending invite for this email in this org
    await Invitation.updateMany(
      { organizationId: orgId, email, status: 'pending' },
      { $set: { status: 'revoked' } }
    );

    const invitation = await Invitation.create({
      email,
      organizationId: orgId,
      invitedBy: req.user._id,
      role,
      token,
      expiresAt,
    });

    const clientUrl = getPrimaryClientUrl(req);
    const inviteLink = `${clientUrl}/register?invitation=${token}&email=${encodeURIComponent(email)}`;

    await sendEmail({
      to: email,
      subject: `You've been invited to join ${org?.name || 'ReviewPilot'}`,
      html: `
        <div style="font-family:'Poppins',sans-serif,Arial;max-width:560px;margin:0 auto;padding:24px;border:1px solid #E2E8F0;border-radius:16px;background:#ffffff">
          <h2 style="color:#0A2540;margin-top:0">Join ${org?.name || 'Our Dental Practice'}</h2>
          <p style="color:#5B6B7F;font-size:14px;line-height:1.6">
            <strong>${req.user.name}</strong> has invited you to join the team as <strong>${role.toUpperCase()}</strong> on ReviewPilot.
          </p>
          <div style="text-align:center;margin:28px 0">
            <a href="${inviteLink}" style="display:inline-block;padding:12px 28px;background:#0FB5A6;color:#ffffff;border-radius:30px;text-decoration:none;font-weight:700;font-size:14px">
              Accept Invitation & Set Password
            </a>
          </div>
          <p style="color:#94A3B8;font-size:12px;text-align:center">This invitation will expire in 7 days.</p>
        </div>
      `,
    });

    res.status(201).json({
      success: true,
      message: `Invitation sent to ${email}`,
      data: { invitation },
    });
  } catch (error) {
    next(error);
  }
};

export const resendInvitation = async (req, res, next) => {
  try {
    const orgId = req.user.organizationId;
    const { id } = req.params;

    const invitation = await Invitation.findOne({ _id: id, organizationId: orgId, status: 'pending' });
    if (!invitation) {
      return res.status(404).json({ success: false, message: 'Pending invitation not found' });
    }

    invitation.expiresAt = new Date(Date.now() + INVITATION_LIFETIME_MS);
    invitation.token = crypto.randomBytes(32).toString('hex');
    await invitation.save();

    const org = await Organization.findById(orgId);
    const clientUrl = getPrimaryClientUrl(req);
    const inviteLink = `${clientUrl}/register?invitation=${invitation.token}&email=${encodeURIComponent(invitation.email)}`;

    await sendEmail({
      to: invitation.email,
      subject: `Reminder: Invitation to join ${org?.name || 'ReviewPilot'}`,
      html: `
        <div style="font-family:'Poppins',sans-serif,Arial;max-width:560px;margin:0 auto;padding:24px;border:1px solid #E2E8F0;border-radius:16px;background:#ffffff">
          <h2 style="color:#0A2540;margin-top:0">Join ${org?.name || 'Our Dental Practice'}</h2>
          <p style="color:#5B6B7F;font-size:14px;line-height:1.6">
            This is a reminder that you have a pending invitation to join ${org?.name || 'our practice'} on ReviewPilot.
          </p>
          <div style="text-align:center;margin:28px 0">
            <a href="${inviteLink}" style="display:inline-block;padding:12px 28px;background:#0FB5A6;color:#ffffff;border-radius:30px;text-decoration:none;font-weight:700;font-size:14px">
              Accept Invitation
            </a>
          </div>
        </div>
      `,
    });

    res.json({ success: true, message: 'Invitation resent successfully' });
  } catch (error) {
    next(error);
  }
};

export const revokeInvitation = async (req, res, next) => {
  try {
    const orgId = req.user.organizationId;
    const invitation = await Invitation.findOneAndUpdate(
      { _id: req.params.id, organizationId: orgId, status: 'pending' },
      { $set: { status: 'revoked' } },
      { new: true }
    );

    if (!invitation) {
      return res.status(404).json({ success: false, message: 'Pending invitation not found' });
    }

    res.json({ success: true, message: 'Invitation revoked successfully' });
  } catch (error) {
    next(error);
  }
};

export const removeMember = async (req, res, next) => {
  try {
    const orgId = req.user.organizationId;
    const { id } = req.params;

    if (id === req.user._id.toString()) {
      return res.status(400).json({ success: false, message: 'You cannot remove yourself from the practice' });
    }

    const member = await User.findOne({ _id: id, organizationId: orgId });
    if (!member) {
      return res.status(404).json({ success: false, message: 'Team member not found' });
    }

    if (member.role === 'owner') {
      return res.status(403).json({ success: false, message: 'The practice owner cannot be removed' });
    }

    // Unlink member from organization
    member.organizationId = null;
    await member.save();

    res.json({ success: true, message: `${member.name} has been removed from the practice` });
  } catch (error) {
    next(error);
  }
};

export const updateMemberRole = async (req, res, next) => {
  try {
    const orgId = req.user.organizationId;
    const { id } = req.params;
    const { role } = req.body;

    if (!['admin', 'staff'].includes(role)) {
      return res.status(400).json({ success: false, message: 'Role must be admin or staff' });
    }

    const member = await User.findOne({ _id: id, organizationId: orgId });
    if (!member) {
      return res.status(404).json({ success: false, message: 'Team member not found' });
    }

    if (member.role === 'owner') {
      return res.status(403).json({ success: false, message: 'Cannot modify the practice owner role' });
    }

    member.role = role;
    await member.save();

    res.json({ success: true, message: 'Role updated successfully', data: { member } });
  } catch (error) {
    next(error);
  }
};

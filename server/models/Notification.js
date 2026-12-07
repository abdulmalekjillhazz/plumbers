import mongoose from 'mongoose';

const notificationSchema = new mongoose.Schema(
  {
    recipientUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      default: null,
      index: true,
    },
    type: {
      type: String,
      enum: [
        'new_review',
        'negative_review',
        'review_published',
        'new_message',
        'provider_connected',
        'incoming_call',
        'missed_call',
        'system',
      ],
      default: 'system',
    },
    title: { type: String, required: true, trim: true, maxlength: 140 },
    body: { type: String, required: true, trim: true, maxlength: 500 },
    link: { type: String, trim: true, maxlength: 240, default: '/dashboard' },
    read: { type: Boolean, default: false, index: true },
    readAt: { type: Date, default: null },
    meta: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

notificationSchema.index({ recipientUserId: 1, read: 1, createdAt: -1 });
notificationSchema.index({ organizationId: 1, read: 1, createdAt: -1 });

export default mongoose.model('Notification', notificationSchema);

import mongoose from 'mongoose';

const usageLogSchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      default: null,
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    eventType: {
      type: String,
      enum: [
        'ai_service_match',
        'ai_reply_draft',
        'provider_connect',
        'chat_message',
        'api_request',
      ],
      required: true,
      index: true,
    },
    units: { type: Number, default: 1, min: 0 },
    meta: { type: mongoose.Schema.Types.Mixed },
  },
  { timestamps: true }
);

usageLogSchema.index({ organizationId: 1, eventType: 1, createdAt: -1 });
usageLogSchema.index({ createdAt: -1 });

export default mongoose.model('UsageLog', usageLogSchema);

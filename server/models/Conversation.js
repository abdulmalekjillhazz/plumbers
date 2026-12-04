import mongoose from 'mongoose';

const conversationSchema = new mongoose.Schema(
  {
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      default: null,
      index: true,
    },
    matchedServiceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Service',
      default: null,
    },
    title: {
      type: String,
      trim: true,
      maxlength: 160,
      default: 'Service Discovery Chat',
    },
    mode: {
      type: String,
      enum: ['ai_discovery', 'provider_live', 'closed'],
      default: 'ai_discovery',
      index: true,
    },
    status: {
      type: String,
      enum: ['open', 'active', 'resolved'],
      default: 'open',
    },
    aiContextSummary: {
      type: String,
      trim: true,
      maxlength: 2000,
    },
    assignedStaffId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    unreadByCustomer: { type: Number, default: 0, min: 0 },
    unreadByProvider: { type: Number, default: 0, min: 0 },
    lastMessagePreview: { type: String, trim: true, maxlength: 300 },
    lastMessageAt: { type: Date, default: Date.now, index: true },
  },
  { timestamps: true }
);

conversationSchema.index({ customerId: 1, lastMessageAt: -1 });
conversationSchema.index({ organizationId: 1, mode: 1, lastMessageAt: -1 });

export default mongoose.model('Conversation', conversationSchema);

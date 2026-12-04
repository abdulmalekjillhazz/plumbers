import mongoose from 'mongoose';

const suggestedProviderSchema = new mongoose.Schema(
  {
    organizationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization' },
    serviceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Service' },
    providerName: { type: String, trim: true },
    serviceTitle: { type: String, trim: true },
    category: { type: String, trim: true },
    city: { type: String, trim: true },
    serviceMode: { type: String, trim: true },
    priceLabel: { type: String, trim: true },
    matchReason: { type: String, trim: true },
  },
  { _id: false }
);

const messageSchema = new mongoose.Schema(
  {
    conversationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Conversation',
      required: true,
      index: true,
    },
    senderType: {
      type: String,
      enum: ['customer', 'ai', 'provider', 'system'],
      required: true,
    },
    senderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    senderName: { type: String, trim: true },
    content: {
      type: String,
      required: true,
      trim: true,
      maxlength: 4000,
    },
    suggestedProviders: [suggestedProviderSchema],
    readAt: { type: Date },
  },
  { timestamps: true }
);

messageSchema.index({ conversationId: 1, createdAt: 1 });

export default mongoose.model('Message', messageSchema);

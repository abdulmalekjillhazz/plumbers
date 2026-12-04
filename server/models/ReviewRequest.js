import mongoose from 'mongoose';

const reviewRequestSchema = new mongoose.Schema(
  {
    organization: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    location: { type: mongoose.Schema.Types.ObjectId, ref: 'Location' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    customerName: { type: String, required: true, trim: true, maxlength: 100 },
    customerEmail: { type: String, required: true, trim: true, lowercase: true, index: true },
    customerPhone: { type: String, trim: true },
    reviewLink: { type: String, required: true },
    consent: { type: Boolean, required: true },
    token: { type: String, required: true, unique: true, index: true },
    deliveryChannel: {
      type: String,
      enum: ['email', 'sms', 'both'],
      default: 'email',
    },
    status: {
      type: String,
      enum: ['pending', 'sent', 'delivered', 'opened', 'clicked', 'completed', 'failed'],
      default: 'pending',
      index: true,
    },
    sentAt: { type: Date },
    deliveredAt: { type: Date },
    openedAt: { type: Date },
    clickedAt: { type: Date },
    completedAt: { type: Date },
    error: { type: String },
  },
  { timestamps: true }
);

reviewRequestSchema.index({ organization: 1, createdAt: -1 });

export default mongoose.model('ReviewRequest', reviewRequestSchema);

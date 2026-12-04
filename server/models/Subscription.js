import mongoose from 'mongoose';

const subscriptionSchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      unique: true,
      index: true,
    },
    stripeCustomerId: { type: String, sparse: true, index: true },
    stripeSubscriptionId: { type: String, sparse: true, index: true },
    plan: {
      type: String,
      enum: ['starter', 'growth', 'agency'],
      default: 'starter',
    },
    status: {
      type: String,
      enum: ['active', 'trialing', 'past_due', 'canceled', 'incomplete', 'unpaid'],
      default: 'active',
    },
    currentPeriodStart: { type: Date },
    currentPeriodEnd: { type: Date },
    cancelAtPeriodEnd: { type: Boolean, default: false },
    aiResponseUsageThisMonth: { type: Number, default: 0 },
    reviewRequestUsageThisMonth: { type: Number, default: 0 },
    usagePeriodStart: { type: Date, default: Date.now },
    processedWebhookEvents: [{ type: String }],
  },
  { timestamps: true }
);

export default mongoose.model('Subscription', subscriptionSchema);

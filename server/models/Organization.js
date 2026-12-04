import mongoose from 'mongoose';

const organizationSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    industry: { type: String, default: 'General Services', trim: true },
    category: { type: String, default: 'General Services', trim: true, index: true },
    description: { type: String, trim: true, maxlength: 1000 },
    serviceAreas: [{ type: String, trim: true }],
    isListedInMarketplace: { type: Boolean, default: true, index: true },
    chatEnabled: { type: Boolean, default: true },
    website: { type: String, trim: true },
    email: { type: String, trim: true, lowercase: true },
    phone: { type: String, trim: true },
    address: { type: String, trim: true },
    city: { type: String, trim: true },
    state: { type: String, trim: true },
    zipCode: { type: String, trim: true },
    country: { type: String, default: 'US', trim: true },
    logo: { type: String },
    googlePlaceId: { type: String, trim: true },
    aiTone: {
      type: String,
      enum: ['Professional', 'Warm', 'Friendly', 'Concise', 'Custom'],
      default: 'Warm',
    },
    customTonePrompt: { type: String, trim: true, maxlength: 500 },
    onboardingCompleted: { type: Boolean, default: false },
    onboardingStep: { type: Number, default: 1, min: 1, max: 7 },
    notificationPreferences: {
      newReviewEmail: { type: Boolean, default: true },
      negativeReviewAlert: { type: Boolean, default: true },
      weeklyDigest: { type: Boolean, default: false },
    },
    reviewRequestTemplate: {
      subject: { type: String, default: 'How was your recent dental visit?' },
      body: {
        type: String,
        default:
          'Hi {PatientName},\n\nThank you for choosing our practice. Would you take 30 seconds to share your experience on Google? It means the world to our team.\n\nLeave a review here: {ReviewLink}',
      },
    },
  },
  { timestamps: true }
);

organizationSchema.index({ ownerId: 1 });

export default mongoose.model('Organization', organizationSchema);

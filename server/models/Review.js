import mongoose from 'mongoose';

const reviewSchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    locationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Location',
      index: true,
    },
    externalReviewId: { type: String, trim: true, required: true },
    googleReviewName: { type: String, trim: true }, // e.g. accounts/123/locations/456/reviews/789
    source: { type: String, enum: ['google', 'demo'], default: 'google' },
    customerDisplayName: { type: String, trim: true, default: 'Anonymous' },
    rating: { type: Number, required: true, min: 1, max: 5, index: true },
    reviewText: { type: String, trim: true, default: '' },
    reviewDate: { type: Date, required: true, index: true },
    createTime: { type: Date },
    updateTime: { type: Date },
    responseText: { type: String, trim: true },
    respondedAt: { type: Date },
    responseStatus: {
      type: String,
      enum: ['unanswered', 'responded'],
      default: 'unanswered',
      index: true,
    },
    publishStatus: {
      type: String,
      enum: ['draft', 'publishing', 'published', 'failed'],
      default: 'draft',
    },
    publishError: { type: String },
  },
  { timestamps: true }
);

reviewSchema.index({ organizationId: 1, externalReviewId: 1 }, { unique: true });
reviewSchema.index({ organizationId: 1, responseStatus: 1, reviewDate: -1 });

export default mongoose.model('Review', reviewSchema);

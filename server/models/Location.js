import mongoose from 'mongoose';

const locationSchema = new mongoose.Schema(
  {
    organizationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    name: { type: String, required: true, trim: true },
    googleAccountResourceName: { type: String, trim: true },
    googleLocationResourceName: { type: String, trim: true, sparse: true },
    googlePlaceId: { type: String, trim: true },
    address: { type: String, trim: true },
    city: { type: String, trim: true },
    state: { type: String, trim: true },
    zipCode: { type: String, trim: true },
    country: { type: String, default: 'US' },
    timezone: { type: String, default: 'America/Chicago' },
    mapsUri: { type: String, trim: true },
    verified: { type: Boolean, default: false },
    active: { type: Boolean, default: true },
    lastSyncedAt: { type: Date },
    lastSyncStatus: {
      type: String,
      enum: ['idle', 'in_progress', 'success', 'failed'],
      default: 'idle',
    },
    lastSyncError: { type: String },
    reviewCount: { type: Number, default: 0 },
    averageRating: { type: Number, default: 0 },
  },
  { timestamps: true }
);

locationSchema.index(
  { organizationId: 1, googleLocationResourceName: 1 },
  { unique: true, partialFilterExpression: { googleLocationResourceName: { $type: 'string' } } }
);

export default mongoose.model('Location', locationSchema);

import mongoose from 'mongoose';

const serviceSchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    title: { type: String, required: true, trim: true, maxlength: 140 },
    category: { type: String, required: true, trim: true, maxlength: 80, index: true },
    description: { type: String, trim: true, maxlength: 1000, default: '' },
    tags: [{ type: String, trim: true, lowercase: true }],
    serviceMode: {
      type: String,
      enum: ['onsite', 'remote', 'both'],
      default: 'both',
    },
    priceMin: { type: Number, min: 0 },
    priceMax: { type: Number, min: 0 },
    currency: { type: String, default: 'USD', trim: true, maxlength: 8 },
    priceUnit: { type: String, default: 'session', trim: true, maxlength: 40 },
    city: { type: String, trim: true, maxlength: 80, index: true },
    country: { type: String, trim: true, maxlength: 80, default: 'BD' },
    active: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

serviceSchema.index({
  title: 'text',
  category: 'text',
  description: 'text',
  tags: 'text',
  city: 'text',
});
serviceSchema.index({ organizationId: 1, active: 1 });

export default mongoose.model('Service', serviceSchema);

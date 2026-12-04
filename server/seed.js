import mongoose from 'mongoose';
import dotenv from 'dotenv';
import Organization from './models/Organization.js';
import Location from './models/Location.js';
import Review from './models/Review.js';

dotenv.config();

const run = async () => {
  await mongoose.connect(process.env.MONGODB_URI);

  const organization = await Organization.findOne();
  if (!organization) {
    console.log('No organization found. Register or create a business first via /api/auth/register.');
    process.exit(1);
  }

  const location = await Location.findOne({ organizationId: organization._id });

  await Review.create([
    {
      organizationId: organization._id,
      locationId: location?._id || null,
      externalReviewId: 'seed-demo-001',
      source: 'demo',
      customerDisplayName: 'Sarah M.',
      rating: 2,
      reviewText: 'Had to wait almost an hour past my appointment time. Staff was polite but the wait was frustrating.',
      reviewDate: new Date(),
      responseStatus: 'unanswered',
      publishStatus: 'draft',
    },
    {
      organizationId: organization._id,
      locationId: location?._id || null,
      externalReviewId: 'seed-demo-002',
      source: 'demo',
      customerDisplayName: 'James T.',
      rating: 5,
      reviewText: 'Great experience overall, front desk was friendly and the office was very clean.',
      reviewDate: new Date(),
      responseStatus: 'unanswered',
      publishStatus: 'draft',
    },
  ]);

  console.log('Seed demo reviews created successfully.');
  process.exit(0);
};

run();

import Organization from "../models/Organization.js";
import Location from "../models/Location.js";
import Review from "../models/Review.js";
import User from "../models/User.js";
import { DEMO_ORG, DEMO_REVIEWS } from "../utils/demoData.js";

export const activateDemo = async (req, res, next) => {
  try {
    if (req.user.organizationId) {
      return res.status(400).json({
        success: false,
        message: "You already have a business. Demo mode is only for new accounts.",
      });
    }

    const organization = await Organization.create({
      ...DEMO_ORG,
      ownerId: req.user._id,
    });

    const location = await Location.create({
      organizationId: organization._id,
      name: DEMO_ORG.name,
      city: DEMO_ORG.city,
      state: DEMO_ORG.state,
      country: DEMO_ORG.country,
    });

    await User.findByIdAndUpdate(req.user._id, { organizationId: organization._id });

    const reviewDocs = DEMO_REVIEWS.map((r) => {
      const reviewDate = new Date();
      reviewDate.setDate(reviewDate.getDate() - r.daysAgo);

      return {
        organizationId: organization._id,
        locationId: location._id,
        source: "demo",
        customerDisplayName: r.customerDisplayName,
        rating: r.rating,
        reviewText: r.reviewText,
        reviewDate,
        responseStatus: "unanswered",
      };
    });

    await Review.insertMany(reviewDocs);

    res.status(201).json({
      success: true,
      message: "Demo data activated successfully",
      data: { organization, location, reviewCount: reviewDocs.length },
    });
  } catch (error) {
    next(error);
  }
};

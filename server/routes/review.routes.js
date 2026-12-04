import express from "express";
import {
  getReviews,
  getReviewById,
  updateReview,
  respondToReview,
  generateAIResponse,
} from "../controllers/review.controller.js";
import { protect } from "../middleware/auth.middleware.js";
import { requireOrganization } from "../middleware/rbac.middleware.js";

const router = express.Router();
router.use(protect, requireOrganization);

router.get("/", protect, getReviews);
router.get("/:id", protect, getReviewById);
router.patch("/:id", protect, updateReview);
router.post("/:id/generate-response", protect, generateAIResponse);
router.post("/:id/respond", protect, respondToReview);

export default router;

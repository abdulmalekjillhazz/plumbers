import express from "express";
import { activateDemo } from "../controllers/demo.controller.js";
import { protect } from "../middleware/auth.middleware.js";
import { requireOwnerRole } from "../middleware/owner.middleware.js";

const router = express.Router();

router.post("/activate", protect, requireOwnerRole, activateDemo);

export default router;

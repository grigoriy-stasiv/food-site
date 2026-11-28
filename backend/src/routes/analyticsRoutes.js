import { Router } from "express";
import { getAnalytics, trackPageView } from "../controllers/analyticsController.js";
import { authenticate, authorizeRoles } from "../middleware/authenticate.js";
import { viewRateLimiter } from "../middleware/rateLimits.js";

const router = Router();
router.post("/views", viewRateLimiter, trackPageView);
router.get("/", authenticate, authorizeRoles("admin"), getAnalytics);

export default router;

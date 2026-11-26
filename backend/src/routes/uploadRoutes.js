import { Router } from "express";
import { uploadImage } from "../controllers/uploadController.js";
import { authenticate, authorizeRoles } from "../middleware/authenticate.js";
import uploadMiddleware from "../middleware/uploadImage.js";
import { uploadRateLimiter } from "../middleware/rateLimits.js";

const router = Router();
router.post("/images", authenticate, authorizeRoles("admin"), uploadRateLimiter, uploadMiddleware.single("image"), uploadImage);

export default router;

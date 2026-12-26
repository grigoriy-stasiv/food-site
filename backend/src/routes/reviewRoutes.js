import { Router } from "express";
import { createReview, deleteReview, listGallery, listReviews, setReviewStatus } from "../controllers/reviewController.js";
import { authenticate, authorizeRoles } from "../middleware/authenticate.js";

const router = Router();
router.get("/gallery", listGallery);
router.post("/", authenticate, createReview);
router.use(authenticate, authorizeRoles("admin"));
router.get("/", listReviews);
router.patch("/:id/status", setReviewStatus);
router.delete("/:id", deleteReview);

export default router;

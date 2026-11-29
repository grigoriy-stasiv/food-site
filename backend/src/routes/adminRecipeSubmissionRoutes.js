import { Router } from "express";
import { listRecipeSubmissions, reviewRecipeSubmission } from "../controllers/recipeSubmissionController.js";
import { authenticate, authorizeRoles } from "../middleware/authenticate.js";

const router = Router();
router.use(authenticate, authorizeRoles("admin"));
router.get("/", listRecipeSubmissions);
router.patch("/:id/status", reviewRecipeSubmission);

export default router;

import { Router } from "express";
import { createRecipeSubmission, listMyRecipeSubmissions } from "../controllers/recipeSubmissionController.js";
import { authenticate } from "../middleware/authenticate.js";
import { recipeSubmissionRateLimiter } from "../middleware/rateLimits.js";

const router = Router();
router.use(authenticate);
router.get("/mine", listMyRecipeSubmissions);
router.post("/", recipeSubmissionRateLimiter, createRecipeSubmission);

export default router;

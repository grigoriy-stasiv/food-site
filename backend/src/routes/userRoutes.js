import { Router } from "express";
import { getProfile, listUsers, removeSavedRecipe, saveRecipe } from "../controllers/userController.js";
import { authenticate, authorizeRoles } from "../middleware/authenticate.js";

const router = Router();
router.get("/me", authenticate, getProfile);
router.post("/me/saved/:recipeId", authenticate, saveRecipe);
router.delete("/me/saved/:recipeId", authenticate, removeSavedRecipe);
router.get("/", authenticate, authorizeRoles("admin"), listUsers);

export default router;

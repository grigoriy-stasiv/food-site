import { Router } from "express";
import { createRecipe, deleteRecipe, getRecipeById, listRecipes, updateRecipe } from "../controllers/recipeController.js";
import { authenticate, authorizeRoles } from "../middleware/authenticate.js";
import { getRecipeReactions, setRecipeReaction } from "../controllers/reactionController.js";

const router = Router();
router.get("/", authenticate, listRecipes);
router.get("/:id/reactions", authenticate, getRecipeReactions);
router.put("/:id/reaction", authenticate, setRecipeReaction);
router.post("/", authenticate, authorizeRoles("admin"), createRecipe);
router.get("/:id", authenticate, getRecipeById);
router.put("/:id", authenticate, authorizeRoles("admin"), updateRecipe);
router.delete("/:id", authenticate, authorizeRoles("admin"), deleteRecipe);

export default router;

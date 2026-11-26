import { Router } from "express";
import { createRecipe, deleteRecipe, getRecipeById, listRecipes, updateRecipe } from "../controllers/recipeController.js";
import { authenticate, authorizeRoles } from "../middleware/authenticate.js";

const router = Router();
router.get("/", listRecipes);
router.post("/", authenticate, authorizeRoles("admin"), createRecipe);
router.get("/:id", getRecipeById);
router.put("/:id", authenticate, authorizeRoles("admin"), updateRecipe);
router.delete("/:id", authenticate, authorizeRoles("admin"), deleteRecipe);

export default router;

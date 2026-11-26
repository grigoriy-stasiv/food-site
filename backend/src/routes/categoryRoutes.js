import { Router } from "express";
import { createCategory, deleteCategory, listCategories, updateCategory } from "../controllers/categoryController.js";
import { authenticate, authorizeRoles } from "../middleware/authenticate.js";

const router = Router();
router.get("/", listCategories);
router.post("/", authenticate, authorizeRoles("admin"), createCategory);
router.put("/:id", authenticate, authorizeRoles("admin"), updateCategory);
router.delete("/:id", authenticate, authorizeRoles("admin"), deleteCategory);

export default router;

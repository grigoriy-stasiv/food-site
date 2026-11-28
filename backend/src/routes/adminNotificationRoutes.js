import { Router } from "express";
import { getAdminNotifications, markUsersViewed } from "../controllers/adminNotificationController.js";
import { authenticate, authorizeRoles } from "../middleware/authenticate.js";

const router = Router();
router.use(authenticate, authorizeRoles("admin"));
router.get("/", getAdminNotifications);
router.post("/users/viewed", markUsersViewed);

export default router;

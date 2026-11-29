import express from "express";
import cors from "cors";
import helmet from "helmet";
import healthRoutes from "./routes/healthRoutes.js";
import recipeRoutes from "./routes/recipeRoutes.js";
import categoryRoutes from "./routes/categoryRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import userRoutes from "./routes/userRoutes.js";
import reviewRoutes from "./routes/reviewRoutes.js";
import uploadRoutes from "./routes/uploadRoutes.js";
import analyticsRoutes from "./routes/analyticsRoutes.js";
import adminNotificationRoutes from "./routes/adminNotificationRoutes.js";
import recipeSubmissionRoutes from "./routes/recipeSubmissionRoutes.js";
import adminRecipeSubmissionRoutes from "./routes/adminRecipeSubmissionRoutes.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";
import { apiRateLimiter } from "./middleware/rateLimits.js";
import { rejectUnsafeKeys } from "./middleware/rejectUnsafeKeys.js";

const app = express();
const helmetOptions = process.env.NODE_ENV === "production" ? {} : { strictTransportSecurity: false };
const allowedOrigins = (process.env.FRONTEND_URL || "http://localhost:5173")
  .split(",")
  .map((origin) => origin.trim());
const trustProxyHops = Number(process.env.TRUST_PROXY_HOPS || 0);

if (!Number.isInteger(trustProxyHops) || trustProxyHops < 0 || trustProxyHops > 5) {
  throw new Error("TRUST_PROXY_HOPS must be an integer between 0 and 5.");
}
for (const origin of allowedOrigins) {
  try {
    const parsedOrigin = new URL(origin);
    if (parsedOrigin.origin !== origin || !["http:", "https:"].includes(parsedOrigin.protocol) || (process.env.NODE_ENV === "production" && parsedOrigin.protocol !== "https:")) throw new Error();
  } catch {
    throw new Error("FRONTEND_URL must contain exact origins, comma-separated, without trailing slashes.");
  }
}

app.disable("x-powered-by");
if (trustProxyHops > 0) app.set("trust proxy", trustProxyHops);
app.use(helmet(helmetOptions));
app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
    const error = new Error("Origin is not allowed by CORS.");
    error.statusCode = 403;
    return callback(error);
  },
}));
app.use("/api", apiRateLimiter);
app.use(express.json({ limit: "1mb" }));
app.use(rejectUnsafeKeys);

app.get("/", (_req, res) => res.json({ name: "FoodUA API", health: "/api/health" }));
app.use("/api/health", healthRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/recipes", recipeRoutes);
app.use("/api/categories", categoryRoutes);
app.use("/api/users", userRoutes);
app.use("/api/reviews", reviewRoutes);
app.use("/api/uploads", uploadRoutes);
app.use("/api/analytics", analyticsRoutes);
app.use("/api/admin/notifications", adminNotificationRoutes);
app.use("/api/recipe-submissions", recipeSubmissionRoutes);
app.use("/api/admin/recipe-submissions", adminRecipeSubmissionRoutes);
app.use(notFoundHandler);
app.use(errorHandler);

export default app;

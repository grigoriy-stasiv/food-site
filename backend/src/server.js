import "dotenv/config";
import app from "./app.js";
import { connectDatabase } from "./config/database.js";
import { ensureDefaultCategories } from "./config/ensureDefaultCategories.js";
import mongoose from "mongoose";

const port = Number.parseInt(process.env.PORT, 10) || 5000;

try {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    throw new Error("JWT_SECRET must contain at least 32 characters. Add a secure secret to backend/.env.");
  }
  await connectDatabase();
  await ensureDefaultCategories();
  const server = app.listen(port, () => {
    console.info(`FoodUA API listening on http://localhost:${port}`);
  });

  for (const signal of ["SIGINT", "SIGTERM"]) {
    process.once(signal, () => {
      server.close(async () => {
        await mongoose.disconnect();
        process.exit(0);
      });
    });
  }
} catch (error) {
  console.error("Could not start FoodUA API", { name: error.name, code: error.code || "unknown" });
  process.exitCode = 1;
}

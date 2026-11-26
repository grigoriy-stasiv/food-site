import "dotenv/config";
import mongoose from "mongoose";
import User from "../models/User.js";
import { connectDatabase } from "../config/database.js";

const email = process.argv[2]?.trim().toLowerCase();

if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  console.error("Usage: npm run promote-admin -- user@example.com");
  process.exitCode = 1;
} else {
  try {
    await connectDatabase();
    const user = await User.findOneAndUpdate({ email }, { $set: { role: "admin" } }, { returnDocument: "after" }).select("name email role");
    if (!user) {
      console.error("User not found. Register this account first.");
      process.exitCode = 1;
    } else {
      console.info(`Admin role assigned to ${user.email}.`);
    }
  } catch (error) {
    console.error(`Could not assign admin role: ${error.message}`);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

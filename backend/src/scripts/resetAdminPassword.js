import "dotenv/config";
import { StringDecoder } from "node:string_decoder";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import User from "../models/User.js";
import { connectDatabase } from "../config/database.js";

function readSecret(prompt) {
  if (!process.stdin.isTTY || typeof process.stdin.setRawMode !== "function") {
    throw new Error("Run this command in an interactive terminal so the password can be entered securely.");
  }

  return new Promise((resolve, reject) => {
    const decoder = new StringDecoder("utf8");
    const characters = [];
    process.stdout.write(prompt);
    process.stdin.setRawMode(true);
    process.stdin.resume();

    const finish = (error) => {
      process.stdin.removeListener("data", onData);
      process.stdin.setRawMode(false);
      process.stdin.pause();
      process.stdout.write("\n");
      if (error) reject(error);
      else resolve(characters.join(""));
    };

    const onData = (chunk) => {
      for (const character of decoder.write(chunk)) {
        if (character === "\u0003") return finish(new Error("Password reset cancelled."));
        if (character === "\r" || character === "\n") return finish();
        if (character === "\u007f" || character === "\b") characters.pop();
        else if (character >= " ") characters.push(character);
      }
    };

    process.stdin.on("data", onData);
  });
}

const email = process.argv[2]?.trim().toLowerCase();
if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  console.error("Usage: npm run reset-admin-password -- admin@example.com");
  process.exitCode = 1;
} else {
  try {
    await connectDatabase();
    const admin = await User.findOne({ email, role: "admin" }).select("_id");
    if (!admin) throw new Error("No administrator account found for that email.");

    const password = await readSecret("New password (input hidden): ");
    if (Buffer.byteLength(password, "utf8") < 8 || Buffer.byteLength(password, "utf8") > 72) {
      throw new Error("Password must be between 8 and 72 UTF-8 bytes.");
    }

    const confirmation = await readSecret("Repeat new password: ");
    if (password !== confirmation) throw new Error("The passwords do not match.");

    const passwordHash = await bcrypt.hash(password, 12);
    await User.updateOne({ _id: admin._id, role: "admin" }, { $set: { passwordHash } });
    console.info("Administrator password updated.");
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

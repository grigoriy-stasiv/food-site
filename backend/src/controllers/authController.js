import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import { notifyAdminTelegram } from "../services/telegramNotifications.js";

function authError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function createToken(user) {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    throw new Error("JWT_SECRET must contain at least 32 characters.");
  }
  return jwt.sign({ sub: user.id, role: user.role }, process.env.JWT_SECRET, { algorithm: "HS256", expiresIn: "7d" });
}

function publicUser(user) {
  return { id: user.id, name: user.name, email: user.email, role: user.role };
}

function validateCredentials({ name, email, password }, { register = false } = {}) {
  if (register && (typeof name !== "string" || name.trim().length < 2 || name.trim().length > 80)) {
    throw authError(400, "Вкажи ім’я довжиною від 2 до 80 символів.");
  }
  if (typeof email !== "string" || email.trim().length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    throw authError(400, "Вкажи коректну електронну пошту.");
  }
  if (typeof password !== "string" || password.length < 8 || Buffer.byteLength(password, "utf8") > 72) {
    throw authError(400, "Пароль має містити щонайменше 8 символів і не більше 72 байтів.");
  }
}

export async function register(req, res) {
  const { name, email, password } = req.body || {};
  validateCredentials({ name, email, password }, { register: true });
  const normalizedEmail = email.trim().toLowerCase();
  const exists = await User.exists({ email: normalizedEmail });
  if (exists) throw authError(409, "Ця електронна пошта вже зареєстрована.");

  const passwordHash = await bcrypt.hash(password, 12);
  const user = await User.create({ name: name.trim(), email: normalizedEmail, passwordHash, role: "user" });
  void notifyAdminTelegram(["New user registered", `Name: ${user.name}`]);
  return res.status(201).json({ token: createToken(user), user: publicUser(user), expiresIn: "7d" });
}

export async function login(req, res) {
  const { email, password } = req.body || {};
  if (typeof email !== "string" || typeof password !== "string") {
    throw authError(400, "Вкажи електронну пошту й пароль.");
  }
  validateCredentials({ email, password });
  const user = await User.findOne({ email: email.trim().toLowerCase() }).select("+passwordHash");
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    throw authError(401, "Неправильна електронна пошта або пароль.");
  }
  return res.json({ token: createToken(user), user: publicUser(user), expiresIn: "7d" });
}

export function currentUser(req, res) {
  return res.json({ user: publicUser(req.user) });
}

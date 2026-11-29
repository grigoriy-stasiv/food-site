import jwt from "jsonwebtoken";
import User from "../models/User.js";

export async function optionalAuthenticate(req, _res, next) {
  const authorization = req.get("authorization") || "";
  const [scheme, token] = authorization.split(" ");
  if (scheme !== "Bearer" || !token) return next();

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ["HS256"] });
    const user = await User.findById(payload.sub).select("name email role");
    if (user) req.user = user;
  } catch {
    // Recipe content is public; an invalid optional token should not block it.
  }
  return next();
}

export async function authenticate(req, res, next) {
  const authorization = req.get("authorization") || "";
  const [scheme, token] = authorization.split(" ");
  if (scheme !== "Bearer" || !token) {
    return res.status(401).json({ message: "Для цієї дії потрібно увійти в акаунт." });
  }

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ["HS256"] });
  } catch {
    return res.status(401).json({ message: "Токен недійсний або строк його дії минув." });
  }

  const user = await User.findById(payload.sub).select("name email role");
  if (!user) return res.status(401).json({ message: "Акаунт не знайдено або вимкнено." });
  req.user = user;
  return next();
}

export function authorizeRoles(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ message: "Недостатньо прав для цієї дії." });
    }
    return next();
  };
}

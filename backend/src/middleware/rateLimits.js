import { rateLimit } from "express-rate-limit";

function limiter({ windowMs, limit, message }) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    ipv6Subnet: 56,
    message: { message },
  });
}

export const apiRateLimiter = limiter({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  message: "Забагато запитів до API. Спробуй пізніше.",
});

export const loginRateLimiter = limiter({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  message: "Забагато спроб входу. Спробуй через 15 хвилин.",
});

export const registerRateLimiter = limiter({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  message: "Забагато спроб реєстрації. Спробуй пізніше.",
});

export const uploadRateLimiter = limiter({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  message: "Забагато завантажень. Спробуй пізніше.",
});

export const recipeSubmissionRateLimiter = limiter({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  message: "За годину можна надіслати не більше 5 рецептів.",
});

export const viewRateLimiter = limiter({
  windowMs: 15 * 60 * 1000,
  limit: 120,
  message: "Забагато подій перегляду. Спробуй пізніше.",
});

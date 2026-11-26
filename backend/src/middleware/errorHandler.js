export function notFoundHandler(req, res) {
  res.status(404).json({ message: `Маршрут ${req.method} ${req.originalUrl} не знайдено.` });
}

export function errorHandler(error, _req, res, _next) {
  const isBadRequest = error.name === "MulterError" || error.name === "ValidationError" || error.name === "CastError" || (typeof error.message === "string" && error.message.startsWith("Дозволені лише"));
  const status = error.statusCode || (error.code === "LIMIT_FILE_SIZE" ? 413 : error.type === "entity.too.large" ? 413 : error.type === "entity.parse.failed" ? 400 : isBadRequest ? 400 : error.code === 11000 ? 409 : 500);
  if (status >= 500) console.error("API internal error", { name: error.name, code: error.code || "unknown" });
  res.status(status).json({
    message: status === 500 ? "Внутрішня помилка сервера." : error.message,
    ...(error.name === "ValidationError" ? { details: Object.values(error.errors).map((item) => item.message) } : {}),
  });
}

const blockedKeys = new Set(["__proto__", "prototype", "constructor"]);

export function rejectUnsafeKeys(req, res, next) {
  const pending = [req.body, req.query];
  const visited = new Set();

  while (pending.length) {
    const value = pending.pop();
    if (!value || typeof value !== "object" || visited.has(value)) continue;
    visited.add(value);

    for (const [key, child] of Object.entries(value)) {
      if (key.includes("$") || key.includes(".") || blockedKeys.has(key)) {
        return res.status(400).json({ message: "Запит містить недопустиме поле." });
      }
      if (child && typeof child === "object") pending.push(child);
    }
  }

  return next();
}

import mongoose from "mongoose";

export function getHealth(_req, res) {
  const connected = mongoose.connection.readyState === 1;
  res.status(connected ? 200 : 503).json({
    status: connected ? "ok" : "database_unavailable",
    database: connected ? "connected" : "disconnected",
    timestamp: new Date().toISOString(),
  });
}

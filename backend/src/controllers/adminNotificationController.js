import AdminNotificationState from "../models/AdminNotificationState.js";
import Review from "../models/Review.js";
import User from "../models/User.js";

async function notificationCounts(adminId) {
  const state = await AdminNotificationState.findOneAndUpdate(
    { admin: adminId },
    { $setOnInsert: { usersViewedAt: new Date() } },
    { upsert: true, returnDocument: "after", setDefaultsOnInsert: true },
  ).select("usersViewedAt").lean();
  const [newUsers, pendingReviews] = await Promise.all([
    User.countDocuments({ role: "user", createdAt: { $gt: state.usersViewedAt } }),
    Review.countDocuments({ status: "pending" }),
  ]);
  return { newUsers, pendingReviews };
}

export async function getAdminNotifications(req, res) {
  return res.json(await notificationCounts(req.user._id));
}

export async function markUsersViewed(req, res) {
  await AdminNotificationState.findOneAndUpdate(
    { admin: req.user._id },
    { $set: { usersViewedAt: new Date() } },
    { upsert: true, returnDocument: "after", setDefaultsOnInsert: true },
  );
  return res.json(await notificationCounts(req.user._id));
}

import mongoose from "mongoose";

const adminNotificationStateSchema = new mongoose.Schema({
  admin: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true },
  usersViewedAt: { type: Date, default: Date.now },
}, { versionKey: false });

const AdminNotificationState = mongoose.models.AdminNotificationState || mongoose.model("AdminNotificationState", adminNotificationStateSchema);
export default AdminNotificationState;

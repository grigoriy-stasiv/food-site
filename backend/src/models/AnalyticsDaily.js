import mongoose from "mongoose";

const analyticsDailySchema = new mongoose.Schema({
  date: { type: String, required: true, unique: true },
  pageViews: { type: Number, default: 0, min: 0 },
  recipeViews: { type: Number, default: 0, min: 0 },
  recipeViewsBySlug: { type: Map, of: Number, default: () => new Map() },
}, { versionKey: false });

const AnalyticsDaily = mongoose.models.AnalyticsDaily || mongoose.model("AnalyticsDaily", analyticsDailySchema);
export default AnalyticsDaily;

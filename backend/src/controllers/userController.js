import User from "../models/User.js";
import Review from "../models/Review.js";
import Recipe from "../models/Recipe.js";
import mongoose from "mongoose";

export async function getProfile(req, res) {
  const [user, reviews] = await Promise.all([
    User.findById(req.user._id).select("name email role createdAt savedRecipes").populate({ path: "savedRecipes", populate: { path: "category", select: "name slug" } }).lean(),
    Review.find({ user: req.user._id }).populate("recipe", "name slug image").sort({ createdAt: -1 }).lean(),
  ]);
  return res.json({ user, reviews });
}

export async function saveRecipe(req, res) {
  const recipe = await Recipe.findOne(mongoose.isValidObjectId(req.params.recipeId)
    ? { _id: req.params.recipeId } : { slug: req.params.recipeId }).select("_id");
  if (!recipe) return res.status(404).json({ message: "Рецепт не знайдено." });
  await User.updateOne({ _id: req.user._id }, { $addToSet: { savedRecipes: recipe._id } });
  return res.json({ saved: true, recipeId: recipe._id });
}

export async function removeSavedRecipe(req, res) {
  const recipe = await Recipe.findOne(mongoose.isValidObjectId(req.params.recipeId)
    ? { _id: req.params.recipeId } : { slug: req.params.recipeId }).select("_id");
  if (!recipe) return res.status(404).json({ message: "Рецепт не знайдено." });
  await User.updateOne({ _id: req.user._id }, { $pull: { savedRecipes: recipe._id } });
  return res.json({ saved: false, recipeId: recipe._id });
}

export async function listUsers(req, res) {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 25));
  const filter = {};
  if (req.query.role && ["user", "admin"].includes(req.query.role)) filter.role = req.query.role;
  if (req.query.search?.trim()) {
    const search = String(req.query.search).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.$or = [{ name: { $regex: search, $options: "i" } }, { email: { $regex: search, $options: "i" } }];
  }
  const [users, total] = await Promise.all([
    User.find(filter).select("name email role createdAt updatedAt").sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    User.countDocuments(filter),
  ]);
  return res.json({ users, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
}

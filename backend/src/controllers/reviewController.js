import Review from "../models/Review.js";
import Recipe from "../models/Recipe.js";
import mongoose from "mongoose";
import { notifyAdminTelegram } from "../services/telegramNotifications.js";

export async function createReview(req, res) {
  const rating = Number(req.body?.rating);
  const comment = typeof req.body?.comment === "string" ? req.body.comment.trim() : "";
  const image = typeof req.body?.image === "string" ? req.body.image.trim() : "";
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return res.status(400).json({ message: "Оцінка має бути від 1 до 5." });
  if (comment.length < 3 || comment.length > 1500) return res.status(400).json({ message: "Відгук має містити від 3 до 1500 символів." });
  if (image && (image.length > 2048 || !/^https:\/\/res\.cloudinary\.com\/[a-zA-Z0-9_-]+\/image\/upload\//.test(image))) {
    return res.status(400).json({ message: "Фото відгуку має бути завантажене через FoodUA." });
  }
  const recipeQuery = mongoose.isValidObjectId(req.body?.recipe)
    ? { _id: req.body.recipe }
    : { slug: String(req.body?.recipe || "") };
  const recipe = await Recipe.findOne(recipeQuery).select("_id slug");
  if (!recipe) return res.status(404).json({ message: "Рецепт не знайдено." });
  const existing = await Review.findOne({ recipe: recipe._id, user: req.user._id });
  if (existing) {
    if (req.body?.replaceReview !== true || !image) {
      return res.status(409).json({ message: "Ти вже залишив відгук для цього рецепта." });
    }
    existing.set({ rating, comment, image, status: "pending" });
    await existing.save();
    await syncRecipeRating(recipe._id);
    void notifyAdminTelegram(["Updated review awaiting moderation", `Recipe: ${recipe.slug}`, `Rating: ${rating}/5`]);
    return res.json({ message: "Оновлений відгук надіслано на модерацію.", review: existing });
  }

  const review = await Review.create({ recipe: recipe._id, user: req.user._id, rating, comment, image, status: "pending" });
  void notifyAdminTelegram(["New review awaiting moderation", `Recipe: ${recipe.slug}`, `Rating: ${rating}/5`]);
  return res.status(201).json({ message: "Відгук надіслано на модерацію.", review });
}

async function syncRecipeRating(recipeId) {
  const [summary] = await Review.aggregate([
    { $match: { recipe: recipeId, status: "approved" } },
    { $group: { _id: "$recipe", rating: { $avg: "$rating" }, reviewsCount: { $sum: 1 } } },
  ]);
  await Recipe.updateOne({ _id: recipeId }, {
    $set: { rating: summary ? Math.round(summary.rating * 10) / 10 : 0, reviewsCount: summary?.reviewsCount || 0 },
  });
}

export async function listReviews(req, res) {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 25));
  const filter = {};
  if (req.query.status && ["pending", "approved", "rejected"].includes(req.query.status)) filter.status = req.query.status;
  const [reviews, total] = await Promise.all([
    Review.find(filter).populate("user", "name email").populate("recipe", "name slug").sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    Review.countDocuments(filter),
  ]);
  return res.json({ reviews, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
}

export async function listGallery(req, res) {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(24, Math.max(1, Number.parseInt(req.query.limit, 10) || 12));
  const filter = { status: "approved", image: { $type: "string", $ne: "" } };
  const [reviews, total] = await Promise.all([
    Review.find(filter).populate("user", "name").populate("recipe", "name slug")
      .sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    Review.countDocuments(filter),
  ]);
  return res.json({
    photos: reviews.filter((review) => review.recipe && review.user).map(({ _id, image, comment, rating, user, recipe, createdAt }) =>
      ({ _id, image, comment, rating, user, recipe, createdAt })),
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  });
}

export async function setReviewStatus(req, res) {
  const { status } = req.body || {};
  if (!["pending", "approved", "rejected"].includes(status)) {
    return res.status(400).json({ message: "Статус має бути pending, approved або rejected." });
  }
  const review = await Review.findByIdAndUpdate(req.params.id, { $set: { status } }, { returnDocument: "after", runValidators: true });
  if (!review) return res.status(404).json({ message: "Відгук не знайдено." });
  await syncRecipeRating(review.recipe);
  return res.json({ review });
}

export async function deleteReview(req, res) {
  const review = await Review.findByIdAndDelete(req.params.id);
  if (!review) return res.status(404).json({ message: "Відгук не знайдено." });
  await syncRecipeRating(review.recipe);
  return res.status(204).end();
}

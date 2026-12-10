import AnalyticsDaily from "../models/AnalyticsDaily.js";
import Category from "../models/Category.js";
import Recipe from "../models/Recipe.js";
import RecipeReaction from "../models/RecipeReaction.js";
import Review from "../models/Review.js";
import User from "../models/User.js";

function getDateKey(date) {
  return date.toISOString().slice(0, 10);
}

function mapEntries(value) {
  if (value instanceof Map) return [...value.entries()];
  return Object.entries(value || {});
}

export async function trackPageView(req, res) {
  const path = req.body?.path;
  if (typeof path !== "string" || path.length > 300 || !path.startsWith("/") || /[?#]/.test(path)) {
    return res.status(400).json({ message: "Некоректний шлях сторінки." });
  }

  const recipeMatch = path.match(/^\/recipes\/([a-z0-9]+(?:-[a-z0-9]+)*)\/?$/);
  let recipeSlug;
  if (recipeMatch && await Recipe.exists({ slug: recipeMatch[1] })) recipeSlug = recipeMatch[1];

  const increments = { pageViews: 1 };
  if (recipeSlug) {
    increments.recipeViews = 1;
    increments[`recipeViewsBySlug.${recipeSlug}`] = 1;
  }

  await AnalyticsDaily.updateOne(
    { date: getDateKey(new Date()) },
    { $inc: increments, $setOnInsert: { date: getDateKey(new Date()) } },
    { upsert: true },
  );
  return res.status(204).end();
}

export async function getAnalytics(req, res) {
  const allTime = req.query.days === "all";
  const requestedDays = Number.parseInt(req.query.days, 10) || 30;
  let days = [7, 30, 90].includes(requestedDays) ? requestedDays : 30;
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  let startDate;
  if (allTime) {
    const [firstAnalyticsDay, firstUser, firstReview] = await Promise.all([
      AnalyticsDaily.findOne().sort({ date: 1 }).select("date").lean(),
      User.findOne().sort({ createdAt: 1 }).select("createdAt").lean(),
      Review.findOne().sort({ createdAt: 1 }).select("createdAt").lean(),
    ]);
    const firstDates = [firstAnalyticsDay?.date, firstUser?.createdAt, firstReview?.createdAt]
      .filter(Boolean)
      .map((value) => typeof value === "string" ? value : getDateKey(new Date(value)));
    startDate = firstDates.sort()[0] || getDateKey(today);
    days = Math.max(1, Math.floor((today - new Date(`${startDate}T00:00:00.000Z`)) / 86400000) + 1);
  } else {
    const start = new Date(today);
    start.setUTCDate(start.getUTCDate() - days + 1);
    startDate = getDateKey(start);
  }
  const startTimestamp = new Date(`${startDate}T00:00:00.000Z`);
  const start = startTimestamp;

  const [dailyAnalytics, registrationCounts, reviewCounts, totalsResult, recipesCount, categoriesCount, savedResult, usersCount, reviewsTotal, reactionCounts] = await Promise.all([
    AnalyticsDaily.find({ date: { $gte: startDate } }).select("date pageViews recipeViews recipeViewsBySlug").lean(),
    User.aggregate([
      { $match: { createdAt: { $gte: startTimestamp } } },
      { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone: "UTC" } }, count: { $sum: 1 } } },
    ]),
    Review.aggregate([
      { $match: { createdAt: { $gte: startTimestamp } } },
      { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone: "UTC" } }, count: { $sum: 1 } } },
    ]),
    AnalyticsDaily.aggregate([
      { $group: { _id: null, pageViews: { $sum: "$pageViews" }, recipeViews: { $sum: "$recipeViews" } } },
    ]),
    Recipe.countDocuments(),
    Category.countDocuments(),
    User.aggregate([
      { $project: { savedCount: { $size: { $ifNull: ["$savedRecipes", []] } } } },
      { $group: { _id: null, total: { $sum: "$savedCount" } } },
    ]),
    User.countDocuments(),
    Review.countDocuments(),
    RecipeReaction.aggregate([
      { $group: { _id: "$reaction", count: { $sum: 1 } } },
    ]),
  ]);

  const byDate = new Map(dailyAnalytics.map((item) => [item.date, item]));
  const registrationsByDate = new Map(registrationCounts.map((item) => [item._id, item.count]));
  const reviewsByDate = new Map(reviewCounts.map((item) => [item._id, item.count]));
  const daily = [];
  const viewsBySlug = new Map();

  for (let offset = 0; offset < days; offset += 1) {
    const date = new Date(start);
    date.setUTCDate(date.getUTCDate() + offset);
    const dateKey = getDateKey(date);
    const record = byDate.get(dateKey);
    daily.push({
      date: dateKey,
      pageViews: record?.pageViews || 0,
      recipeViews: record?.recipeViews || 0,
      registrations: registrationsByDate.get(dateKey) || 0,
      reviews: reviewsByDate.get(dateKey) || 0,
    });
    for (const [slug, count] of mapEntries(record?.recipeViewsBySlug)) {
      viewsBySlug.set(slug, (viewsBySlug.get(slug) || 0) + count);
    }
  }

  const popularSlugs = [...viewsBySlug.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
  const popularRecipes = popularSlugs.length
    ? await Recipe.find({ slug: { $in: popularSlugs.map(([slug]) => slug) } }).select("name slug image").lean()
    : [];
  const recipeBySlug = new Map(popularRecipes.map((recipe) => [recipe.slug, recipe]));
  const viewTotals = totalsResult[0] || { pageViews: 0, recipeViews: 0 };

  return res.json({
    period: { days: allTime ? null : days, allTime, from: startDate, to: getDateKey(today) },
    totals: {
      pageViews: viewTotals.pageViews,
      recipeViews: viewTotals.recipeViews,
      users: usersCount,
      recipes: recipesCount,
      categories: categoriesCount,
      reviews: reviewsTotal,
      savedRecipes: savedResult[0]?.total || 0,
      likes: reactionCounts.find((item) => item._id === "like")?.count || 0,
      dislikes: reactionCounts.find((item) => item._id === "dislike")?.count || 0,
    },
    daily,
    popularRecipes: popularSlugs.map(([slug, views]) => ({ recipe: recipeBySlug.get(slug), views })).filter((item) => item.recipe),
  });
}

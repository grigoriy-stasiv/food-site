import mongoose from "mongoose";
import Recipe from "../models/Recipe.js";
import Category from "../models/Category.js";
import Review from "../models/Review.js";

const transliteration = { а: "a", б: "b", в: "v", г: "h", ґ: "g", д: "d", е: "e", є: "ye", ж: "zh", з: "z", и: "y", і: "i", ї: "yi", й: "i", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "kh", ц: "ts", ч: "ch", ш: "sh", щ: "shch", ю: "yu", я: "ya", ь: "", ъ: "", ы: "y", э: "e", ё: "yo" };

function toSlug(value = "") {
  return value.toLocaleLowerCase("uk").split("").map((character) => transliteration[character] ?? character).join("")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function badRequest(message) {
  const error = new Error(message);
  error.statusCode = 400;
  return error;
}

async function resolveCategory(value) {
  if (!value) throw badRequest("Поле category є обов’язковим.");
  if (mongoose.isValidObjectId(value)) return value;
  const category = await Category.findOne({ $or: [{ slug: value }, { name: value }] }).select("_id").lean();
  if (!category) throw badRequest("Вказану категорію не знайдено.");
  return category._id;
}

async function recipePayload(body, { creating = false } = {}) {
  const payload = {};
  const fields = ["name", "slug", "description", "image", "ingredients", "steps", "cookingTime", "prepTime", "cookTime", "servings", "difficulty", "calories"];
  for (const field of fields) {
    if (body[field] !== undefined) payload[field] = body[field];
  }
  if (body.category !== undefined) payload.category = await resolveCategory(body.category);
  if (creating && !payload.slug && payload.name) payload.slug = toSlug(payload.name);
  if (creating && !payload.image) payload.image = "";
  return payload;
}

function findRecipeQuery(id) {
  return mongoose.isValidObjectId(id) ? { _id: id } : { slug: id };
}

export async function listRecipes(req, res) {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 12));
  const filter = {};

  if (req.query.category) {
    const category = await Category.findOne({
      $or: [{ slug: String(req.query.category) }, { name: String(req.query.category) }],
    }).select("_id").lean();
    if (!category) return res.json({ recipes: [], pagination: { page, limit, total: 0, pages: 0 } });
    filter.category = category._id;
  }
  if (req.query.search?.trim()) {
    const search = String(req.query.search).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.name = { $regex: search, $options: "i" };
  }
  if (req.query.maxCookingTime !== undefined) {
    const maxCookingTime = Number(req.query.maxCookingTime);
    if (!Number.isFinite(maxCookingTime) || maxCookingTime < 1) throw badRequest("maxCookingTime має бути додатним числом.");
    filter.cookingTime = { $lte: maxCookingTime };
  }
  if (req.query.difficulty) {
    const difficulties = ["Легка", "Середня", "Складна"];
    if (!difficulties.includes(req.query.difficulty)) throw badRequest("Невідомий рівень складності.");
    filter.difficulty = req.query.difficulty;
  }

  const sortOptions = {
    newest: { createdAt: -1, _id: -1 },
    popular: { rating: -1, reviewsCount: -1, _id: -1 },
    quickest: { cookingTime: 1, _id: 1 },
    name: { name: 1, _id: 1 },
  };
  const sort = sortOptions[req.query.sort] || sortOptions.newest;
  const recipeQuery = Recipe.find(filter).populate("category", "name slug").populate("author", "name").sort(sort).skip((page - 1) * limit).limit(limit);
  if (req.query.summary === "true") recipeQuery.select("-ingredients -steps");
  const [results, total] = await Promise.all([
    recipeQuery.lean(),
    Recipe.countDocuments(filter),
  ]);

  res.json({ recipes: results, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
}

export async function getRecipeById(req, res) {
  const recipe = await Recipe.findOne(findRecipeQuery(req.params.id)).populate("category", "name slug").populate("author", "name").lean();
  if (!recipe) return res.status(404).json({ message: "Рецепт не знайдено." });
  const reviews = await Review.find({ recipe: recipe._id, status: "approved" })
    .select("user rating comment createdAt")
    .populate("user", "name")
    .sort({ createdAt: -1 })
    .limit(12)
    .lean();
  return res.json({ recipe, reviews });
}

export async function createRecipe(req, res) {
  const payload = await recipePayload(req.body, { creating: true });
  const recipe = await Recipe.create(payload);
  await recipe.populate("category", "name slug");
  return res.status(201).json({ recipe });
}

export async function updateRecipe(req, res) {
  const payload = await recipePayload(req.body);
  const recipe = await Recipe.findOneAndUpdate(findRecipeQuery(req.params.id), { $set: payload }, {
    returnDocument: "after",
    runValidators: true,
  }).populate("category", "name slug");
  if (!recipe) return res.status(404).json({ message: "Рецепт не знайдено." });
  return res.json({ recipe });
}

export async function deleteRecipe(req, res) {
  const recipe = await Recipe.findOneAndDelete(findRecipeQuery(req.params.id));
  if (!recipe) return res.status(404).json({ message: "Рецепт не знайдено." });
  await Review.deleteMany({ recipe: recipe._id });
  return res.status(204).end();
}

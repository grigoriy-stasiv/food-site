import mongoose from "mongoose";
import Category from "../models/Category.js";
import Recipe from "../models/Recipe.js";
import RecipeSubmission from "../models/RecipeSubmission.js";
import { notifyAdminTelegram } from "../services/telegramNotifications.js";

const slugMap = { а: "a", б: "b", в: "v", г: "h", ґ: "g", д: "d", е: "e", є: "ye", ж: "zh", з: "z", и: "y", і: "i", ї: "yi", й: "i", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "kh", ц: "ts", ч: "ch", ш: "sh", щ: "shch", ю: "yu", я: "ya", ь: "", ъ: "", ы: "y", э: "e", ё: "yo" };
const toSlug = (value) => value.toLocaleLowerCase("uk").split("").map((character) => slugMap[character] ?? character).join("").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 160);

function invalid(message) {
  const error = new Error(message);
  error.statusCode = 400;
  return error;
}

async function findCategory(value) {
  if (!value) throw invalid("Обери категорію рецепта.");
  const query = mongoose.isValidObjectId(value)
    ? { _id: value }
    : { $or: [{ slug: String(value) }, { name: String(value) }] };
  const category = await Category.findOne(query).select("_id").lean();
  if (!category) throw invalid("Обрану категорію не знайдено.");
  return category._id;
}

function parseList(value, fieldName) {
  if (!Array.isArray(value)) throw invalid(`${fieldName}: заповни список.`);
  return value.map((item, index) => {
    const text = typeof item === "string" ? item.trim() : String(item?.instructions || item?.name || "").trim();
    if (!text) throw invalid(`${fieldName}: заповни пункт ${index + 1}.`);
    if (fieldName === "Інгредієнти") {
      const [name, ...amount] = text.split(" — ");
      return { name: name.trim(), amount: amount.join(" — ").trim() };
    }
    return { order: index + 1, instructions: text };
  });
}

export async function createRecipeSubmission(req, res) {
  const body = req.body || {};
  if (typeof body.name !== "string" || body.name.trim().length < 3 || body.name.trim().length > 140) throw invalid("Назва має містити від 3 до 140 символів.");
  if (typeof body.description !== "string" || body.description.trim().length < 10 || body.description.trim().length > 1000) throw invalid("Опис має містити від 10 до 1000 символів.");
  if (body.image !== undefined && (typeof body.image !== "string" || body.image.length > 2048 || (body.image && !/^https:\/\//i.test(body.image)))) throw invalid("Для фото вкажи дійсне HTTPS-посилання.");

  const ingredients = parseList(body.ingredients, "Інгредієнти");
  const steps = parseList(body.steps, "Кроки");
  if (ingredients.length < 2 || ingredients.length > 100) throw invalid("Додай від 2 до 100 інгредієнтів.");
  if (steps.length < 2 || steps.length > 100) throw invalid("Додай від 2 до 100 кроків приготування.");

  const cookingTime = Number(body.cookingTime);
  const servings = Number(body.servings);
  const difficulty = body.difficulty || "Легка";
  if (!Number.isInteger(cookingTime) || cookingTime < 1 || cookingTime > 1440) throw invalid("Час приготування має бути від 1 до 1440 хвилин.");
  if (!Number.isInteger(servings) || servings < 1 || servings > 200) throw invalid("Кількість порцій має бути від 1 до 200.");
  if (!["Легка", "Середня", "Складна"].includes(difficulty)) throw invalid("Обери коректний рівень складності.");

  const submission = await RecipeSubmission.create({
    name: body.name.trim(),
    description: body.description.trim(),
    image: body.image?.trim() || "",
    category: await findCategory(body.category),
    ingredients,
    steps,
    cookingTime,
    prepTime: body.prepTime === "" || body.prepTime == null ? undefined : Number(body.prepTime),
    cookTime: body.cookTime === "" || body.cookTime == null ? undefined : Number(body.cookTime),
    servings,
    difficulty,
    calories: body.calories === "" || body.calories == null ? undefined : Number(body.calories),
    author: req.user._id,
  });
  void notifyAdminTelegram(["New recipe submission awaiting moderation", `Recipe: ${submission.name}`, `Author: ${req.user.name}`]);
  return res.status(201).json({ message: "Рецепт надіслано адміністратору на розгляд.", submission });
}

export async function listMyRecipeSubmissions(req, res) {
  const submissions = await RecipeSubmission.find({ author: req.user._id })
    .select("name category status createdAt publishedRecipe")
    .populate("category", "name slug")
    .populate("publishedRecipe", "slug")
    .sort({ createdAt: -1 })
    .limit(50)
    .lean();
  return res.json({ submissions });
}

export async function listRecipeSubmissions(req, res) {
  const status = req.query.status || "pending";
  if (!["pending", "approved", "rejected", "all"].includes(status)) throw invalid("Невідомий статус заявки.");
  const filter = status === "all" ? {} : { status };
  const submissions = await RecipeSubmission.find(filter)
    .populate("category", "name slug")
    .populate("author", "name email")
    .populate("publishedRecipe", "slug")
    .sort({ createdAt: -1 })
    .limit(100)
    .lean();
  return res.json({ submissions });
}

export async function reviewRecipeSubmission(req, res) {
  const { status } = req.body || {};
  if (!["approved", "rejected"].includes(status)) throw invalid("Статус має бути approved або rejected.");
  const submission = await RecipeSubmission.findById(req.params.id).populate("category", "name slug");
  if (!submission) return res.status(404).json({ message: "Заявку не знайдено." });
  if (submission.status !== "pending") return res.status(409).json({ message: "Цю заявку вже розглянули." });

  if (status === "approved") {
    const baseSlug = toSlug(submission.name) || "recipe";
    const slug = await Recipe.exists({ slug: baseSlug }) ? `${baseSlug}-${Date.now().toString(36)}` : baseSlug;
    const recipe = await Recipe.create({
      name: submission.name,
      slug,
      description: submission.description,
      image: submission.image,
      category: submission.category._id,
      ingredients: submission.ingredients,
      steps: submission.steps,
      cookingTime: submission.cookingTime,
      prepTime: submission.prepTime,
      cookTime: submission.cookTime,
      servings: submission.servings,
      difficulty: submission.difficulty,
      calories: submission.calories,
      author: submission.author,
    });
    submission.publishedRecipe = recipe._id;
  }

  submission.status = status;
  submission.reviewedBy = req.user._id;
  submission.reviewedAt = new Date();
  await submission.save();
  return res.json({ submission, message: status === "approved" ? "Рецепт опубліковано." : "Заявку відхилено." });
}

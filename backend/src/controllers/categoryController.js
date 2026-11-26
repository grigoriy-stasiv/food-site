import Category from "../models/Category.js";
import Recipe from "../models/Recipe.js";

const slugMap = { а: "a", б: "b", в: "v", г: "h", ґ: "g", д: "d", е: "e", є: "ye", ж: "zh", з: "z", и: "y", і: "i", ї: "yi", й: "i", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "kh", ц: "ts", ч: "ch", ш: "sh", щ: "shch", ю: "yu", я: "ya", ь: "", ъ: "", ы: "y", э: "e", ё: "yo" };
const toSlug = (value) => value.toLocaleLowerCase("uk").split("").map((char) => slugMap[char] ?? char).join("").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

function badRequest(message) {
  const error = new Error(message);
  error.statusCode = 400;
  return error;
}

export async function listCategories(_req, res) {
  const categories = await Category.find().sort({ name: 1 }).lean();
  const counts = await Recipe.aggregate([{ $group: { _id: "$category", count: { $sum: 1 } } }]);
  const countById = new Map(counts.map((item) => [String(item._id), item.count]));
  res.json({ categories: categories.map((category) => ({ ...category, recipesCount: countById.get(String(category._id)) || 0 })) });
}

export async function createCategory(req, res) {
  const { name, description = "", image = "" } = req.body || {};
  if (typeof name !== "string" || name.trim().length < 2 || name.trim().length > 60) throw badRequest("Назва категорії має містити від 2 до 60 символів.");
  const slug = typeof req.body.slug === "string" && req.body.slug.trim() ? req.body.slug.trim().toLowerCase() : toSlug(name);
  if (typeof description !== "string" || description.length > 500) throw badRequest("Опис категорії має містити не більше 500 символів.");
  if (typeof image !== "string" || image.length > 2048) throw badRequest("URL зображення категорії є некоректним.");
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 80) throw badRequest("Slug категорії має містити лише латинські літери, цифри та дефіси.");
  const category = await Category.create({ name: name.trim(), slug, description, image });
  return res.status(201).json({ category: category.toObject() });
}

export async function updateCategory(req, res) {
  const payload = {};
  for (const field of ["name", "description", "image"]) if (req.body?.[field] !== undefined) payload[field] = req.body[field];
  if (req.body?.slug !== undefined) payload.slug = String(req.body.slug).trim().toLowerCase();
  if (payload.name !== undefined && (typeof payload.name !== "string" || payload.name.trim().length < 2 || payload.name.trim().length > 60)) throw badRequest("Назва категорії має містити від 2 до 60 символів.");
  if (payload.slug !== undefined && !payload.slug) throw badRequest("Slug категорії не може бути порожнім.");
  if (payload.slug !== undefined && (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(payload.slug) || payload.slug.length > 80)) throw badRequest("Slug категорії має містити лише латинські літери, цифри та дефіси.");
  if (payload.description !== undefined && (typeof payload.description !== "string" || payload.description.length > 500)) throw badRequest("Опис категорії має містити не більше 500 символів.");
  if (payload.image !== undefined && (typeof payload.image !== "string" || payload.image.length > 2048)) throw badRequest("URL зображення категорії є некоректним.");
  const category = await Category.findByIdAndUpdate(req.params.id, { $set: payload }, { returnDocument: "after", runValidators: true });
  if (!category) return res.status(404).json({ message: "Категорію не знайдено." });
  return res.json({ category });
}

export async function deleteCategory(req, res) {
  const category = await Category.findById(req.params.id);
  if (!category) return res.status(404).json({ message: "Категорію не знайдено." });
  if (await Recipe.exists({ category: category._id })) return res.status(409).json({ message: "Спершу перенеси або видали рецепти з цієї категорії." });
  await category.deleteOne();
  return res.status(204).end();
}

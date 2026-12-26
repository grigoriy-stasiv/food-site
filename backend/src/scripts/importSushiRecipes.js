import "dotenv/config";
import mongoose from "mongoose";
import Recipe from "../models/Recipe.js";
import Category from "../models/Category.js";
import { connectDatabase } from "../config/database.js";
import recipes from "./sushiRecipesData.js";

const slugMap = { а:"a", б:"b", в:"v", г:"h", ґ:"g", д:"d", е:"e", є:"ye", ж:"zh", з:"z", и:"y", і:"i", ї:"yi", й:"i", к:"k", л:"l", м:"m", н:"n", о:"o", п:"p", р:"r", с:"s", т:"t", у:"u", ф:"f", х:"kh", ц:"ts", ч:"ch", ш:"sh", щ:"shch", ю:"yu", я:"ya", ь:"", ъ:"", ы:"y", э:"e", ё:"yo" };
const toSlug = (value) => value.toLocaleLowerCase("uk").split("").map((character) => slugMap[character] ?? character).join("").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

try {
  if (recipes.length !== 15) throw new Error(`Expected exactly 15 sushi recipes; found ${recipes.length}.`);
  const slugs = recipes.map(({ name }) => toSlug(name));
  const imageUrls = recipes.map(({ image }) => image);
  if (new Set(slugs).size !== recipes.length) throw new Error("Duplicate recipe slugs in sushi data.");
  if (new Set(imageUrls).size !== recipes.length) throw new Error("Every sushi recipe must have a unique image URL.");

  await connectDatabase();
  const category = await Category.findOne({ slug: "sushi" });
  if (!category || category.name !== "Суші") throw new Error('Safety stop: expected the existing category “Суші” (slug: sushi); no category was created.');

  const collision = await Recipe.find({ slug: { $in: slugs } }).select("name slug").lean();
  if (collision.length) throw new Error(`Safety stop: some target slugs already exist: ${collision.map(({ name }) => name).join("; ")}. Nothing was inserted.`);

  const existingImages = await Recipe.find({ image: { $in: imageUrls } }).select("name image").lean();
  if (existingImages.length) throw new Error(`Safety stop: selected image URLs already belong to recipes: ${existingImages.map(({ name }) => name).join("; ")}. Nothing was inserted.`);

  const documents = recipes.map((recipe, index) => ({
    ...recipe,
    slug: slugs[index],
    category: category._id,
    ingredients: recipe.ingredients.map(([name, amount]) => ({ name, amount })),
    steps: recipe.steps.map((instructions, stepIndex) => ({ order: stepIndex + 1, instructions })),
    prepTime: Math.max(5, Math.round(recipe.cookingTime * 0.65)),
    cookTime: Math.max(1, recipe.cookingTime - Math.max(5, Math.round(recipe.cookingTime * 0.65))),
    rating: 0,
    reviewsCount: 0,
  }));
  await Promise.all(documents.map((document) => new Recipe(document).validate()));
  const inserted = await Recipe.insertMany(documents, { ordered: true });
  console.info(`Sushi import complete: ${inserted.length} new recipes added to “Суші”.`);
} catch (error) {
  console.error(`Sushi import stopped: ${error.message}`);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}

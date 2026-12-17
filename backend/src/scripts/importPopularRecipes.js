import "dotenv/config";
import mongoose from "mongoose";
import Recipe from "../models/Recipe.js";
import Category from "../models/Category.js";
import { connectDatabase } from "../config/database.js";
import recipes from "./popularRecipesData.js";

const expectedExistingCatalogSize = 80;
const transliteration = {
  а: "a", б: "b", в: "v", г: "h", ґ: "g", д: "d", е: "e", є: "ye", ж: "zh", з: "z", и: "y", і: "i", ї: "yi", й: "i", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "kh", ц: "ts", ч: "ch", ш: "sh", щ: "shch", ю: "yu", я: "ya", ь: "", ъ: "", ы: "y", э: "e", ё: "yo",
};
const toSlug = (value) => value.toLocaleLowerCase("uk").split("").map((character) => transliteration[character] ?? character).join("").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

async function importPopularRecipes() {
  if (recipes.length !== 100) throw new Error(`Import file must contain exactly 100 recipes; found ${recipes.length}.`);
  await connectDatabase();

  const existingCount = await Recipe.estimatedDocumentCount();
  if (existingCount !== expectedExistingCatalogSize) {
    throw new Error(`Safety stop: expected the live catalog to contain ${expectedExistingCatalogSize} recipes, found ${existingCount}. No recipes were inserted.`);
  }

  const slugs = recipes.map(({ name }) => toSlug(name));
  if (new Set(slugs).size !== slugs.length) throw new Error("Import list contains duplicate recipe slugs.");
  const collisions = await Recipe.find({ slug: { $in: slugs } }).select("name slug").lean();
  if (collisions.length) {
    throw new Error(`Safety stop: recipes already exist: ${collisions.map(({ name }) => name).join("; ")}. No recipes were inserted.`);
  }

  const categoryNames = [...new Set(recipes.map(({ category }) => category))];
  const categories = await Category.find({ name: { $in: categoryNames } }).select("_id name").lean();
  const categoryIds = new Map(categories.map(({ _id, name }) => [name, _id]));
  const missingCategories = categoryNames.filter((name) => !categoryIds.has(name));
  if (missingCategories.length) throw new Error(`Safety stop: expected existing categories are missing: ${missingCategories.join(", ")}. No recipes were inserted.`);

  const documents = recipes.map((recipe) => ({
    name: recipe.name,
    slug: toSlug(recipe.name),
    description: recipe.description,
    image: recipe.image,
    category: categoryIds.get(recipe.category),
    cookingTime: recipe.cookingTime,
    servings: 4,
    difficulty: recipe.cookingTime > 75 ? "Середня" : "Легка",
    calories: recipe.calories,
    rating: 0,
    reviewsCount: 0,
    ingredients: recipe.ingredients.map((line) => {
      const [name, ...amount] = line.split(" — ");
      return { name, amount: amount.join(" — ") };
    }),
    steps: recipe.steps.map((instructions, index) => ({ order: index + 1, instructions })),
  }));

  await Promise.all(documents.map((document) => new Recipe(document).validate()));
  const inserted = await Recipe.insertMany(documents, { ordered: true });
  console.info(`Popular recipe import complete: ${inserted.length} new recipes inserted.`);
  for (const category of categoryNames) {
    console.info(`${category}: ${recipes.filter((recipe) => recipe.category === category).length}`);
  }
}

try {
  await importPopularRecipes();
} catch (error) {
  console.error(`Popular recipe import stopped: ${error.message}`);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}

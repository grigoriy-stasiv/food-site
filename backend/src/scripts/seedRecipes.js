import "dotenv/config";
import mongoose from "mongoose";
import recipes from "../../../frontend/src/data/recipes.js";
import Recipe from "../models/Recipe.js";
import Category from "../models/Category.js";
import { connectDatabase } from "../config/database.js";

const transliteration = {
  а: "a", б: "b", в: "v", г: "h", ґ: "g", д: "d", е: "e", є: "ye", ж: "zh", з: "z", и: "y", і: "i", ї: "yi", й: "i", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "kh", ц: "ts", ч: "ch", ш: "sh", щ: "shch", ю: "yu", я: "ya", ь: "", ъ: "", ы: "y", э: "e", ё: "yo",
};

function toSlug(value) {
  return value.toLocaleLowerCase("uk").split("").map((character) => transliteration[character] ?? character).join("")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

async function seedRecipes() {
  await connectDatabase();
  const categoryIds = new Map();
  const categoryNames = [...new Set(recipes.map((recipe) => recipe.category))];

  for (const name of categoryNames) {
    const categoryRecipe = recipes.find((recipe) => recipe.category === name);
    const slug = toSlug(name);
    const image = `https://images.unsplash.com/${categoryRecipe.image}?auto=format&fit=crop&w=1000&q=85`;
    const category = await Category.findOneAndUpdate(
      { slug },
      { $set: { name, slug, description: `Домашні рецепти: ${name.toLocaleLowerCase("uk")}.`, image } },
      { upsert: true, returnDocument: "after", runValidators: true },
    );
    categoryIds.set(name, category._id);
  }

  const results = await Promise.all(recipes.map((recipe) => {
    const slug = recipe.slug || toSlug(recipe.name);
    const imageUrl = recipe.image.startsWith("http")
      ? recipe.image
      : `https://images.unsplash.com/${recipe.image}?auto=format&fit=crop&w=1000&q=85`;
    const values = {
      name: recipe.name,
      slug,
      description: recipe.description,
      image: imageUrl,
      category: categoryIds.get(recipe.category),
      cookingTime: recipe.time,
      servings: recipe.servings || 2,
      difficulty: recipe.difficulty || "Легка",
      calories: recipe.calories,
      rating: 0,
      reviewsCount: 0,
      ingredients: (recipe.ingredients || []).map((ingredient) => {
        const [name, ...amount] = ingredient.split(" — ");
        return { name, amount: amount.join(" — ") || "за смаком" };
      }),
      steps: (recipe.steps || []).map((instructions, index) => ({ order: index + 1, instructions })),
    };

    return Recipe.updateOne({ slug }, { $set: values }, { upsert: true, runValidators: true });
  }));

  const inserted = results.filter((result) => result.upsertedCount).length;
  const updated = results.length - inserted;
  console.info(`Seed complete: ${inserted} added, ${updated} updated.`);
}

try {
  await seedRecipes();
} catch (error) {
  console.error(`Could not seed recipes: ${error.message}`);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}

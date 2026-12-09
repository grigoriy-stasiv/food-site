import seedRecipes from "../../../frontend/src/data/recipes.js";
import Category from "../models/Category.js";

const transliteration = {
  а: "a", б: "b", в: "v", г: "h", ґ: "g", д: "d", е: "e", є: "ye", ж: "zh", з: "z", и: "y", і: "i", ї: "yi", й: "i", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "kh", ц: "ts", ч: "ch", ш: "sh", щ: "shch", ю: "yu", я: "ya", ь: "", ъ: "", ы: "y", э: "e", ё: "yo",
};

function toSlug(value) {
  return value.toLocaleLowerCase("uk").split("").map((character) => transliteration[character] ?? character)
    .join("").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

export async function ensureDefaultCategories() {
  if (await Category.estimatedDocumentCount() > 0) return;

  const names = [...new Set(seedRecipes.map((recipe) => recipe.category))];
  for (const name of names) {
    const categoryRecipe = seedRecipes.find((recipe) => recipe.category === name);
    const image = categoryRecipe.image.startsWith("http")
      ? categoryRecipe.image
      : `https://images.unsplash.com/${categoryRecipe.image}?auto=format&fit=crop&w=1000&q=85`;
    try {
      await Category.updateOne(
        { slug: toSlug(name) },
        { $setOnInsert: { name, slug: toSlug(name), description: `Домашні рецепти: ${name.toLocaleLowerCase("uk")}.`, image } },
        { upsert: true },
      );
    } catch (error) {
      // Another API instance may have inserted the same unique slug at startup.
      if (error.code !== 11000) throw error;
    }
  }
}

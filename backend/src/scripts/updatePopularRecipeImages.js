import "dotenv/config";
import mongoose from "mongoose";
import Recipe from "../models/Recipe.js";
import { connectDatabase } from "../config/database.js";
import recipes from "./popularRecipesData.js";

const expectedCatalogSize = 180;
const transliteration = {
  а: "a", б: "b", в: "v", г: "h", ґ: "g", д: "d", е: "e", є: "ye", ж: "zh", з: "z", и: "y", і: "i", ї: "yi", й: "i", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "kh", ц: "ts", ч: "ch", ш: "sh", щ: "shch", ю: "yu", я: "ya", ь: "", ъ: "", ы: "y", э: "e", ё: "yo",
};
const toSlug = (value) => value.toLocaleLowerCase("uk").split("").map((character) => transliteration[character] ?? character).join("").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

async function updatePopularRecipeImages() {
  if (recipes.length !== 100) throw new Error(`Expected exactly 100 popular recipes; got ${recipes.length}.`);
  await connectDatabase();

  const catalogSize = await Recipe.estimatedDocumentCount();
  if (catalogSize !== expectedCatalogSize) throw new Error(`Safety stop: expected ${expectedCatalogSize} recipes, found ${catalogSize}. No images were changed.`);

  const targets = recipes.map(({ name, image }) => ({ slug: toSlug(name), image }));
  const targetSlugs = targets.map(({ slug }) => slug);
  if (new Set(targetSlugs).size !== targetSlugs.length) throw new Error("Safety stop: duplicate target recipe slugs found.");
  const targetPhotoIds = targets.map(({ image }) => image.match(/images\.unsplash\.com\/(photo-[^?]+)/)?.[1] ?? image);
  if (new Set(targetPhotoIds).size !== targets.length) throw new Error("Safety stop: target recipes contain duplicate source photos.");

  const matches = await Recipe.find({ slug: { $in: targetSlugs } }).select("slug").lean();
  if (matches.length !== targets.length) throw new Error(`Safety stop: found ${matches.length} of ${targets.length} target recipes. No images were changed.`);

  const existingImages = await Recipe.find({ slug: { $nin: targetSlugs } }).select("image").lean();
  const existingPhotoIds = new Set(existingImages.map(({ image }) => image?.match(/images\.unsplash\.com\/(photo-[^?]+)/)?.[1] ?? image).filter(Boolean));
  const imageCollisions = [...new Set(targetPhotoIds.filter((photoId) => existingPhotoIds.has(photoId)))];
  if (imageCollisions.length) throw new Error(`Safety stop: ${imageCollisions.length} source photos are already used by other recipes. No images were changed.`);

  const operations = targets.map(({ slug, image }) => ({ updateOne: { filter: { slug }, update: { $set: { image } } } }));
  const result = await Recipe.bulkWrite(operations, { ordered: true });
  const updated = result.modifiedCount;
  const uniqueImages = new Set(targetPhotoIds).size;
  console.info(`Updated images for ${updated} recipes using ${uniqueImages} distinct food photos.`);
}

try {
  await updatePopularRecipeImages();
} catch (error) {
  console.error(`Recipe image update stopped: ${error.message}`);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}

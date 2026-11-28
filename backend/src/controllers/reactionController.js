import mongoose from "mongoose";
import Recipe from "../models/Recipe.js";
import RecipeReaction from "../models/RecipeReaction.js";

function recipeQuery(id) {
  return mongoose.isValidObjectId(id) ? { _id: id } : { slug: id };
}

async function getReactionSummary(recipeId, userId) {
  const [counts, userReaction] = await Promise.all([
    RecipeReaction.aggregate([
      { $match: { recipe: recipeId } },
      { $group: { _id: "$reaction", count: { $sum: 1 } } },
    ]),
    userId ? RecipeReaction.findOne({ recipe: recipeId, user: userId }).select("reaction").lean() : null,
  ]);
  return {
    likes: counts.find((item) => item._id === "like")?.count || 0,
    dislikes: counts.find((item) => item._id === "dislike")?.count || 0,
    userReaction: userReaction?.reaction || null,
  };
}

export async function getRecipeReactions(req, res) {
  const recipe = await Recipe.findOne(recipeQuery(req.params.id)).select("_id").lean();
  if (!recipe) return res.status(404).json({ message: "Рецепт не знайдено." });
  return res.json(await getReactionSummary(recipe._id, req.user?._id));
}

export async function setRecipeReaction(req, res) {
  const reaction = req.body?.reaction;
  if (reaction !== null && !["like", "dislike"].includes(reaction)) {
    return res.status(400).json({ message: "Реакція має бути like, dislike або null." });
  }

  const recipe = await Recipe.findOne(recipeQuery(req.params.id)).select("_id").lean();
  if (!recipe) return res.status(404).json({ message: "Рецепт не знайдено." });

  if (reaction === null) {
    await RecipeReaction.deleteOne({ recipe: recipe._id, user: req.user._id });
  } else {
    try {
      await RecipeReaction.findOneAndUpdate(
        { recipe: recipe._id, user: req.user._id },
        { $set: { reaction } },
        { upsert: true, returnDocument: "after", runValidators: true, setDefaultsOnInsert: true },
      );
    } catch (error) {
      if (error.code !== 11000) throw error;
      await RecipeReaction.updateOne({ recipe: recipe._id, user: req.user._id }, { $set: { reaction } });
    }
  }

  return res.json(await getReactionSummary(recipe._id, req.user._id));
}

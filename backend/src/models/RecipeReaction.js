import mongoose from "mongoose";

const recipeReactionSchema = new mongoose.Schema({
  recipe: { type: mongoose.Schema.Types.ObjectId, ref: "Recipe", required: true, index: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  reaction: { type: String, enum: ["like", "dislike"], required: true },
}, { timestamps: true });

recipeReactionSchema.index({ recipe: 1, user: 1 }, { unique: true });

const RecipeReaction = mongoose.models.RecipeReaction || mongoose.model("RecipeReaction", recipeReactionSchema);
export default RecipeReaction;

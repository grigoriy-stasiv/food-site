import mongoose from "mongoose";

const ingredientSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 120 },
  amount: { type: String, default: "", trim: true, maxlength: 120 },
}, { _id: false });

const stepSchema = new mongoose.Schema({
  order: { type: Number, required: true, min: 1 },
  instructions: { type: String, required: true, trim: true, maxlength: 2000 },
}, { _id: false });

const recipeSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 140 },
  slug: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 180, match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/ },
  description: { type: String, required: true, trim: true, maxlength: 1000 },
  image: { type: String, default: "", maxlength: 2048 },
  category: { type: mongoose.Schema.Types.ObjectId, ref: "Category", required: true, index: true },
  author: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  ingredients: { type: [ingredientSchema], default: [], validate: { validator: (value) => value.length <= 100, message: "У рецепті має бути не більше 100 інгредієнтів." } },
  steps: { type: [stepSchema], default: [], validate: { validator: (value) => value.length <= 100, message: "У рецепті має бути не більше 100 кроків." } },
  cookingTime: { type: Number, required: true, min: 1, max: 1440 },
  prepTime: { type: Number, min: 0, max: 1440 },
  cookTime: { type: Number, min: 1, max: 1440 },
  servings: { type: Number, required: true, min: 1, max: 200 },
  difficulty: { type: String, enum: ["Легка", "Середня", "Складна"], default: "Легка" },
  calories: { type: Number, min: 0, max: 100000 },
  rating: { type: Number, min: 0, max: 5, default: 0 },
  reviewsCount: { type: Number, min: 0, default: 0 },
}, { timestamps: true });

recipeSchema.index({ name: "text", description: "text" });

const Recipe = mongoose.models.Recipe || mongoose.model("Recipe", recipeSchema);
export default Recipe;

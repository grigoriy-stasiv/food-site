import mongoose from "mongoose";

const ingredientSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 120 },
  amount: { type: String, default: "", trim: true, maxlength: 120 },
}, { _id: false });

const stepSchema = new mongoose.Schema({
  order: { type: Number, required: true, min: 1 },
  instructions: { type: String, required: true, trim: true, maxlength: 2000 },
}, { _id: false });

const recipeSubmissionSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 140 },
  description: { type: String, required: true, trim: true, maxlength: 1000 },
  image: { type: String, default: "", maxlength: 2048 },
  category: { type: mongoose.Schema.Types.ObjectId, ref: "Category", required: true },
  ingredients: { type: [ingredientSchema], required: true, validate: { validator: (items) => items.length >= 2 && items.length <= 100, message: "Додай від 2 до 100 інгредієнтів." } },
  steps: { type: [stepSchema], required: true, validate: { validator: (items) => items.length >= 1 && items.length <= 100, message: "Додай від 1 до 100 кроків приготування." } },
  cookingTime: { type: Number, required: true, min: 1, max: 1440 },
  prepTime: { type: Number, min: 0, max: 1440 },
  cookTime: { type: Number, min: 1, max: 1440 },
  servings: { type: Number, required: true, min: 1, max: 200 },
  difficulty: { type: String, enum: ["Легка", "Середня", "Складна"], default: "Легка" },
  calories: { type: Number, min: 0, max: 100000 },
  author: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  status: { type: String, enum: ["pending", "approved", "rejected"], default: "pending", index: true },
  reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  reviewedAt: { type: Date, default: null },
  publishedRecipe: { type: mongoose.Schema.Types.ObjectId, ref: "Recipe", default: null },
}, { timestamps: true });

recipeSubmissionSchema.index({ status: 1, createdAt: -1 });
recipeSubmissionSchema.index({ author: 1, createdAt: -1 });

const RecipeSubmission = mongoose.models.RecipeSubmission || mongoose.model("RecipeSubmission", recipeSubmissionSchema);
export default RecipeSubmission;

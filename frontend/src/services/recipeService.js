import axios from "axios";
import { getAccessToken } from "./authService";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:5050/api",
  headers: { "Content-Type": "application/json" },
  timeout: 60000,
});

api.interceptors.request.use((config) => {
  const token = getAccessToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export function normalizeRecipe(recipe) {
  const category = recipe.category && typeof recipe.category === "object" ? recipe.category : null;
  return {
    ...recipe,
    id: recipe._id || recipe.id,
    category: category?.name || recipe.category || "Інше",
    categorySlug: category?.slug,
    time: recipe.cookingTime ?? recipe.time ?? 0,
    ingredients: (recipe.ingredients || []).map((ingredient) => typeof ingredient === "string"
      ? ingredient
      : [ingredient.name, ingredient.amount].filter(Boolean).join(" — ")),
    steps: (recipe.steps || []).map((step) => typeof step === "string" ? step : step.instructions),
  };
}

export async function getRecipes(params = {}, { summary = false } = {}) {
  const { data } = await api.get("/recipes", { params: { ...params, ...(summary ? { summary: "true" } : {}) } });
  return { ...data, recipes: (data.recipes || []).map(normalizeRecipe) };
}

export async function getRecipe(id) {
  const { data } = await api.get(`/recipes/${encodeURIComponent(id)}`);
  return { recipe: normalizeRecipe(data.recipe), reviews: data.reviews || [] };
}

export async function getRecipeReactions(id) {
  const { data } = await api.get(`/recipes/${encodeURIComponent(id)}/reactions`);
  return data;
}

export async function setRecipeReaction(id, reaction) {
  const { data } = await api.put(`/recipes/${encodeURIComponent(id)}/reaction`, { reaction });
  return data;
}

export async function getCategories() {
  const { data } = await api.get("/categories");
  return data.categories || [];
}

export async function createCategory(category) {
  const { data } = await api.post("/categories", category);
  return data.category;
}

export async function updateCategory(id, category) {
  const { data } = await api.put(`/categories/${encodeURIComponent(id)}`, category);
  return data.category;
}

export async function deleteCategory(id) {
  await api.delete(`/categories/${encodeURIComponent(id)}`);
}

export async function getUsers(params = {}) {
  const { data } = await api.get("/users", { params });
  return data;
}

export async function getUserProfile() {
  const { data } = await api.get("/users/me");
  return data;
}

export async function saveRecipe(id) {
  const { data } = await api.post(`/users/me/saved/${encodeURIComponent(id)}`);
  return data;
}

export async function removeSavedRecipe(id) {
  const { data } = await api.delete(`/users/me/saved/${encodeURIComponent(id)}`);
  return data;
}

export async function getReviews(params = {}) {
  const { data } = await api.get("/reviews", { params });
  return data;
}

export async function getGallery(params = {}) {
  const { data } = await api.get("/reviews/gallery", { params });
  return data;
}

export async function createReview(review) {
  const { data } = await api.post("/reviews", review);
  return data;
}

export async function updateReviewStatus(id, status) {
  const { data } = await api.patch(`/reviews/${encodeURIComponent(id)}/status`, { status });
  return data.review;
}

export async function deleteReview(id) {
  await api.delete(`/reviews/${encodeURIComponent(id)}`);
}

export async function getAnalytics(days = 30) {
  const { data } = await api.get("/analytics", { params: { days } });
  return data;
}

export async function getAdminNotifications() {
  const { data } = await api.get("/admin/notifications");
  return data;
}

export async function markAdminUsersViewed() {
  const { data } = await api.post("/admin/notifications/users/viewed");
  return data;
}

export async function recordPageView(path) {
  await api.post("/analytics/views", { path });
}

export async function uploadImage(file) {
  const body = new FormData();
  body.append("image", file);
  const { data } = await api.post("/uploads/images", body, { headers: { "Content-Type": "multipart/form-data" } });
  return data.image;
}

export async function createRecipe(recipe) {
  const { data } = await api.post("/recipes", recipe);
  return normalizeRecipe(data.recipe);
}

export async function updateRecipe(id, recipe) {
  const { data } = await api.put(`/recipes/${encodeURIComponent(id)}`, recipe);
  return normalizeRecipe(data.recipe);
}

export async function deleteRecipe(id) {
  await api.delete(`/recipes/${encodeURIComponent(id)}`);
}

export async function submitRecipe(recipe) {
  const { data } = await api.post("/recipe-submissions", recipe);
  return data;
}

export async function getMyRecipeSubmissions() {
  const { data } = await api.get("/recipe-submissions/mine");
  return data.submissions || [];
}

export async function getRecipeSubmissions(params = {}) {
  const { data } = await api.get("/admin/recipe-submissions", { params });
  return data.submissions || [];
}

export async function reviewRecipeSubmission(id, status) {
  const { data } = await api.patch(`/admin/recipe-submissions/${encodeURIComponent(id)}/status`, { status });
  return data;
}

export function getApiError(error) {
  return error.response?.data?.message || "Не вдалося зв’язатися із сервером. Перевір, чи запущений backend.";
}

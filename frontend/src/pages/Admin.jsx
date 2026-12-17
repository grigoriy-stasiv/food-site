import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  createCategory, createRecipe, deleteCategory, deleteRecipe, deleteReview,
  getAdminNotifications, getAnalytics, getApiError, getCategories, getRecipeSubmissions, getRecipes, getReviews, getUsers, markAdminUsersViewed,
  reviewRecipeSubmission, updateCategory, updateRecipe, updateReviewStatus, uploadImage,
} from "../services/recipeService";
import { getAuthError, refreshCurrentUser } from "../services/authService";
import "./Admin.css";
import { useSeo } from "../hooks/useSeo";

const tabs = [
  { id: "recipes", label: "Рецепти", icon: "▤" },
  { id: "categories", label: "Категорії", icon: "◈" },
  { id: "users", label: "Користувачі", icon: "♙" },
  { id: "reviews", label: "Відгуки", icon: "☆" },
  { id: "submissions", label: "Заявки рецептів", icon: "✎" },
  { id: "stats", label: "Статистика", icon: "↗" },
];
const statusNames = { pending: "На розгляді", approved: "Опублікований", rejected: "Відхилений" };
const numberFormat = new Intl.NumberFormat("uk-UA");

function AnalyticsTrend({ title, metric, daily, color }) {
  const values = daily.map((item) => item[metric]);
  const max = Math.max(1, ...values);
  const points = values.map((value, index) => {
    const x = values.length < 2 ? 320 : 12 + (index / (values.length - 1)) * 616;
    const y = 108 - (value / max) * 92;
    return `${x},${y}`;
  }).join(" ");
  const total = values.reduce((sum, value) => sum + value, 0);
  const firstDate = daily[0]?.date?.slice(5).replace("-", ".") || "";
  const lastDate = daily.at(-1)?.date?.slice(5).replace("-", ".") || "";

  return <section className="admin-trend">
    <div className="admin-trend__heading"><div><span>{title}</span><strong>{numberFormat.format(total)}</strong></div><small>за обраний період</small></div>
    <svg viewBox="0 0 640 120" role="img" aria-label={`${title}: ${numberFormat.format(total)} за період`} preserveAspectRatio="none">
      <line x1="12" y1="108" x2="628" y2="108" stroke="#eee5dc" strokeWidth="1" />
      <polyline points={points} fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
    <div className="admin-trend__dates"><span>{firstDate}</span><span>{lastDate}</span></div>
  </section>;
}

function AnalyticsDashboard({ analytics, days, onDaysChange }) {
  const totals = analytics.totals;
  const cards = [
    ["Перегляди сторінок", totals.pageViews, "З моменту запуску статистики"],
    ["Перегляди рецептів", totals.recipeViews, "З моменту запуску статистики"],
    ["Користувачі", totals.users, "Усього зареєстровано"],
    ["Рецепти", totals.recipes, "Опубліковано в каталозі"],
    ["Відгуки", totals.reviews, "Усього надіслано"],
    ["Лайки", totals.likes, "Оцінки всіх рецептів"],
    ["Дизлайки", totals.dislikes, "Оцінки всіх рецептів"],
    ["Збереження рецептів", totals.savedRecipes, "Додано до профілів"],
  ];

  return <div className="admin-analytics">
    <div className="admin-analytics__toolbar"><p>Перегляди почали рахуватися після запуску цієї статистики.</p><label>Період<select value={days} onChange={(event) => onDaysChange(event.target.value === "all" ? "all" : Number(event.target.value))}><option value="7">7 днів</option><option value="30">30 днів</option><option value="90">90 днів</option><option value="all">За весь час</option></select></label></div>
    <div className="admin-stat-grid">{cards.map(([label, value, detail]) => <article className="admin-stat-card" key={label}><span>{label}</span><strong>{numberFormat.format(value)}</strong><small>{detail}</small></article>)}</div>
    <div className="admin-trend-grid">
      <AnalyticsTrend title="Перегляди сторінок" metric="pageViews" daily={analytics.daily} color="#a95224" />
      <AnalyticsTrend title="Перегляди рецептів" metric="recipeViews" daily={analytics.daily} color="#6f8050" />
      <AnalyticsTrend title="Нові реєстрації" metric="registrations" daily={analytics.daily} color="#c28a45" />
      <AnalyticsTrend title="Нові відгуки" metric="reviews" daily={analytics.daily} color="#8b6a9e" />
    </div>
    <section className="admin-popular"><div className="admin-popular__heading"><div><span className="admin-eyebrow">Попит аудиторії</span><h3>Найпопулярніші рецепти</h3></div><small>за обраний період</small></div>
      {analytics.popularRecipes.length ? <div className="admin-popular__list">{analytics.popularRecipes.map(({ recipe, views }) => <article className="admin-popular__row" key={recipe.slug}>{recipe.image && <img src={recipe.image} alt="" loading="lazy" />}<b>{recipe.name}</b><span>{numberFormat.format(views)} переглядів</span></article>)}</div> : <p className="admin-empty">Поки немає переглядів рецептів за цей період.</p>}
    </section>
  </div>;
}

function RecipeEditor({ recipe, categories, onSave, onCancel, busy, error }) {
  const [ingredients, setIngredients] = useState((recipe?.ingredients || []).join("\n"));
  const [steps, setSteps] = useState((recipe?.steps || []).join("\n"));
  const [selectedCategory, setSelectedCategory] = useState(recipe?.categorySlug || "");
  const [imageUrl, setImageUrl] = useState(recipe?.image || "");
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");

  async function handleImageUpload(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setUploadError("");
    try { const image = await uploadImage(file); setImageUrl(image.url); }
    catch (uploadRequestError) { setUploadError(getApiError(uploadRequestError)); }
    finally { setUploading(false); event.target.value = ""; }
  }

  async function submit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const recipeData = {
      name: form.get("name").trim(),
      slug: form.get("slug").trim() || undefined,
      description: form.get("description").trim(),
      image: imageUrl.trim(),
      category: selectedCategory,
      cookingTime: Number(form.get("cookingTime")),
      prepTime: form.get("prepTime") ? Number(form.get("prepTime")) : null,
      cookTime: form.get("cookTime") ? Number(form.get("cookTime")) : null,
      servings: Number(form.get("servings")),
      difficulty: form.get("difficulty"),
      calories: form.get("calories") ? Number(form.get("calories")) : undefined,
      ingredients: ingredients.split("\n").map((item) => item.trim()).filter(Boolean).map((item) => {
        const [name, ...amount] = item.split(" — ");
        return { name: name.trim(), amount: amount.join(" — ").trim() };
      }),
      steps: steps.split("\n").map((instructions) => instructions.trim()).filter(Boolean).map((instructions, index) => ({ order: index + 1, instructions })),
    };
    await onSave(recipeData);
  }

  return <div className="admin-modal" role="presentation"><form className="admin-editor" onSubmit={submit}>
    <div className="admin-editor__head"><div><span className="admin-eyebrow">Керування каталогом</span><h2>{recipe ? "Редагувати рецепт" : "Новий рецепт"}</h2></div><button type="button" className="admin-icon-button" onClick={onCancel} aria-label="Закрити">×</button></div>
    {error && <p className="admin-error" role="alert">{error}</p>}
    <div className="admin-editor__grid">
      <label>Назва<input name="name" defaultValue={recipe?.name || ""} required minLength={2} maxLength={140} /></label>
      <label>Slug<input name="slug" defaultValue={recipe?.slug || ""} placeholder="Створиться з назви автоматично" /></label>
      <label className="admin-editor__wide">Короткий опис<textarea name="description" defaultValue={recipe?.description || ""} rows="2" required /></label>
      <label>Категорія<select value={selectedCategory} onChange={(event) => setSelectedCategory(event.target.value)} required><option value="" disabled>Обери категорію</option>{categories.map((item) => <option value={item.slug} key={item._id}>{item.name}</option>)}</select></label>
      <label className="admin-editor__wide">Фото<input type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" onChange={handleImageUpload} /><small>JPEG, PNG, WebP, GIF або AVIF; до 8 МБ. Файл завантажиться в Cloudinary.</small>{uploading && <small>Завантажуємо фото…</small>}{uploadError && <small className="admin-upload-error" role="alert">{uploadError}</small>}{imageUrl && <img className="admin-image-preview" src={imageUrl} alt="Попередній перегляд" />}</label>
      <label className="admin-editor__wide">Або URL зображення<input name="image" value={imageUrl} onChange={(event) => setImageUrl(event.target.value)} type="url" placeholder="https://…" /></label>
      <label>Час, хв<input name="cookingTime" type="number" min="1" defaultValue={recipe?.time || 30} required /></label>
      <label>Підготовка, хв<input name="prepTime" type="number" min="0" defaultValue={recipe?.prepTime ?? ""} placeholder="Необов’язково" /></label>
      <label>Активне приготування, хв<input name="cookTime" type="number" min="1" defaultValue={recipe?.cookTime ?? ""} placeholder="Необов’язково" /></label>
      <label>Порції<input name="servings" type="number" min="1" defaultValue={recipe?.servings || 2} required /></label>
      <label>Складність<select name="difficulty" defaultValue={recipe?.difficulty || "Легка"}><option>Легка</option><option>Середня</option><option>Складна</option></select></label>
      <label>Калорійність, ккал<input name="calories" type="number" min="0" defaultValue={recipe?.calories ?? ""} /></label>
      <label className="admin-editor__wide">Інгредієнти <small>Один на рядок, формат: назва — кількість</small><textarea value={ingredients} onChange={(event) => setIngredients(event.target.value)} rows="5" placeholder={"Буряк — 2 шт.\nКартопля — 3 шт."} /></label>
      <label className="admin-editor__wide">Кроки приготування <small>Один крок на рядок</small><textarea value={steps} onChange={(event) => setSteps(event.target.value)} rows="6" placeholder={"Підготуй інгредієнти.\nЗвари до готовності."} /></label>
    </div>
    <div className="admin-editor__actions"><button className="admin-button admin-button--quiet" type="button" onClick={onCancel}>Скасувати</button><button className="admin-button" disabled={busy || uploading}>{uploading ? "Завантажуємо фото…" : busy ? "Зберігаємо…" : recipe ? "Зберегти зміни" : "Створити рецепт"}</button></div>
  </form></div>;
}

function CategoryEditor({ category, onSave, onCancel, busy, error }) {
  const [imageUrl, setImageUrl] = useState(category?.image || "");
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");

  async function handleImageUpload(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setUploadError("");
    try { const image = await uploadImage(file); setImageUrl(image.url); }
    catch (uploadRequestError) { setUploadError(getApiError(uploadRequestError)); }
    finally { setUploading(false); event.target.value = ""; }
  }

  async function submit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    await onSave({ name: form.get("name").trim(), slug: form.get("slug").trim() || undefined, description: form.get("description").trim(), image: imageUrl.trim() });
  }
  return <div className="admin-modal" role="presentation"><form className="admin-editor admin-editor--small" onSubmit={submit}>
    <div className="admin-editor__head"><div><span className="admin-eyebrow">Керування каталогом</span><h2>{category ? "Редагувати категорію" : "Нова категорія"}</h2></div><button type="button" className="admin-icon-button" onClick={onCancel} aria-label="Закрити">×</button></div>
    {error && <p className="admin-error" role="alert">{error}</p>}<div className="admin-editor__grid"><label>Назва<input name="name" defaultValue={category?.name || ""} required minLength="2" maxLength="60" /></label><label>Slug<input name="slug" defaultValue={category?.slug || ""} placeholder="Створиться з назви" /></label><label className="admin-editor__wide">Опис<textarea name="description" defaultValue={category?.description || ""} rows="3" /></label><label className="admin-editor__wide">Фото<input type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" onChange={handleImageUpload} /><small>JPEG, PNG, WebP, GIF або AVIF; до 8 МБ. Файл завантажиться в Cloudinary.</small>{uploading && <small>Завантажуємо фото…</small>}{uploadError && <small className="admin-upload-error" role="alert">{uploadError}</small>}{imageUrl && <img className="admin-image-preview" src={imageUrl} alt="Попередній перегляд" />}</label><label className="admin-editor__wide">Або URL зображення<input name="image" type="url" value={imageUrl} onChange={(event) => setImageUrl(event.target.value)} placeholder="https://…" /></label></div>
    <div className="admin-editor__actions"><button className="admin-button admin-button--quiet" type="button" onClick={onCancel}>Скасувати</button><button className="admin-button" disabled={busy || uploading}>{uploading ? "Завантажуємо фото…" : busy ? "Зберігаємо…" : "Зберегти категорію"}</button></div>
  </form></div>;
}

function Admin() {
  useSeo({ title: "Адмін-панель | FoodUA", description: "Керування рецептами, категоріями, користувачами та відгуками FoodUA.", path: "/admin", noIndex: true });
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [activeTab, setActiveTab] = useState(() => {
    try {
      const savedTab = window.localStorage.getItem("foodua-admin-active-tab");
      return tabs.some((tab) => tab.id === savedTab) ? savedTab : "recipes";
    } catch {
      return "recipes";
    }
  });
  const [recipes, setRecipes] = useState([]);
  const [recipePage, setRecipePage] = useState(1);
  const [recipePagination, setRecipePagination] = useState({ total: 0, pages: 0 });
  const [categories, setCategories] = useState([]);
  const [users, setUsers] = useState([]);
  const [usersPage, setUsersPage] = useState(1);
  const [usersPagination, setUsersPagination] = useState({ total: 0, pages: 0 });
  const [reviews, setReviews] = useState([]);
  const [recipeSubmissions, setRecipeSubmissions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [editorError, setEditorError] = useState("");
  const [notice, setNotice] = useState("");
  const [editingRecipe, setEditingRecipe] = useState(null);
  const [recipeEditorOpen, setRecipeEditorOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [categoryEditorOpen, setCategoryEditorOpen] = useState(false);
  const [reviewStatus, setReviewStatus] = useState("pending");
  const [submissionStatus, setSubmissionStatus] = useState("pending");
  const [userSearch, setUserSearch] = useState("");
  const [analytics, setAnalytics] = useState(null);
  const [analyticsDays, setAnalyticsDays] = useState(30);
  const [notifications, setNotifications] = useState({ newUsers: 0, pendingReviews: 0, pendingRecipeSubmissions: 0 });
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let active = true;
    refreshCurrentUser().then((currentUser) => { if (active) setUser(currentUser); })
      .catch((authError) => { if (active) setError(getAuthError(authError)); })
      .finally(() => { if (active) setAuthLoading(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    try { window.localStorage.setItem("foodua-admin-active-tab", activeTab); }
    catch { /* Storage may be unavailable in private browsing. */ }
  }, [activeTab]);

  useEffect(() => {
    if (user?.role !== "admin") return undefined;
    let active = true;
    const refreshNotifications = () => {
      getAdminNotifications().then((result) => {
        if (active) setNotifications(result);
      }).catch(() => {});
    };
    refreshNotifications();
    const interval = window.setInterval(refreshNotifications, 30000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [user]);

  useEffect(() => {
    if (user?.role !== "admin") return undefined;
    let active = true;
    setLoading(true);
    setError("");
    let request;
    if (activeTab === "recipes") request = Promise.all([getRecipes({ page: recipePage, limit: 10, sort: "newest" }), getCategories()]).then(([result, categoryList]) => { if (active) { setRecipes(result.recipes); setRecipePagination(result.pagination || { total: 0, pages: 0 }); setCategories(categoryList); if (result.pagination?.pages && recipePage > result.pagination.pages) setRecipePage(result.pagination.pages); } });
    if (activeTab === "categories") request = getCategories().then((result) => { if (active) setCategories(result); });
    if (activeTab === "users") request = getUsers({ page: usersPage, limit: 10, search: userSearch.trim() || undefined }).then((result) => { if (active) { setUsers(result.users || []); setUsersPagination(result.pagination || { total: 0, pages: 0 }); if (result.pagination?.pages && usersPage > result.pagination.pages) setUsersPage(result.pagination.pages); } });
    if (activeTab === "reviews") request = getReviews({ limit: 100, status: reviewStatus || undefined }).then((result) => { if (active) setReviews(result.reviews || []); });
    if (activeTab === "submissions") request = getRecipeSubmissions({ status: submissionStatus }).then((result) => { if (active) setRecipeSubmissions(result); });
    if (activeTab === "stats") request = getAnalytics(analyticsDays).then((result) => { if (active) setAnalytics(result); });
    request.catch((requestError) => { if (active) setError(getApiError(requestError)); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [activeTab, user, reload, reviewStatus, submissionStatus, userSearch, analyticsDays, recipePage, usersPage]);

  async function saveRecipe(data) {
    setSaving(true);
    setError("");
    setEditorError("");
    try {
      if (editingRecipe) await updateRecipe(editingRecipe.id, data);
      else await createRecipe(data);
      setRecipeEditorOpen(false);
      setEditingRecipe(null);
      setRecipePage(1);
      setNotice(editingRecipe ? "Рецепт оновлено." : "Рецепт додано.");
      setReload((value) => value + 1);
    } catch (requestError) { setEditorError(getApiError(requestError)); }
    finally { setSaving(false); }
  }

  async function removeRecipe(recipe) {
    if (!window.confirm(`Видалити рецепт «${recipe.name}»?`)) return;
    try { await deleteRecipe(recipe.id); setNotice("Рецепт видалено."); setRecipePage(1); setReload((value) => value + 1); }
    catch (requestError) { setError(getApiError(requestError)); }
  }

  async function saveCategory(data) {
    setSaving(true);
    setError("");
    setEditorError("");
    try {
      if (editingCategory) await updateCategory(editingCategory._id, data);
      else await createCategory(data);
      setCategoryEditorOpen(false);
      setEditingCategory(null);
      setNotice(editingCategory ? "Категорію оновлено." : "Категорію створено.");
      setReload((value) => value + 1);
    } catch (requestError) { setEditorError(getApiError(requestError)); }
    finally { setSaving(false); }
  }

  async function removeCategory(category) {
    if (!window.confirm(`Видалити категорію «${category.name}»?`)) return;
    try { await deleteCategory(category._id); setNotice("Категорію видалено."); setReload((value) => value + 1); }
    catch (requestError) { setError(getApiError(requestError)); }
  }

  async function moderateReview(review, status) {
    try { await updateReviewStatus(review._id, status); getAdminNotifications().then(setNotifications).catch(() => {}); setNotice(`Статус відгуку: ${statusNames[status].toLowerCase()}.`); setReload((value) => value + 1); }
    catch (requestError) { setError(getApiError(requestError)); }
  }

  async function moderateRecipeSubmission(submission, status) {
    try {
      const result = await reviewRecipeSubmission(submission._id, status);
      setNotice(result.message);
      getAdminNotifications().then(setNotifications).catch(() => {});
      setReload((value) => value + 1);
    } catch (requestError) { setError(getApiError(requestError)); }
  }

  async function removeReview(review) {
    if (!window.confirm("Видалити цей відгук?")) return;
    try { await deleteReview(review._id); getAdminNotifications().then(setNotifications).catch(() => {}); setNotice("Відгук видалено."); setReload((value) => value + 1); }
    catch (requestError) { setError(getApiError(requestError)); }
  }

  async function openAdminTab(tabId) {
    setActiveTab(tabId);
    setError("");
    setNotice("");
    if (tabId === "users") {
      setNotifications((current) => ({ ...current, newUsers: 0 }));
      try { setNotifications(await markAdminUsersViewed()); }
      catch (requestError) { setError(getApiError(requestError)); }
    }
  }

  if (authLoading) return <main className="admin-page"><div className="container admin-status">Перевіряємо доступ…</div></main>;
  if (!user) return <main className="admin-page"><div className="container admin-status"><h1>Увійди до акаунта</h1><p>Адмін-панель доступна лише авторизованим адміністраторам.</p><Link to="/login" className="admin-button">Увійти</Link></div></main>;
  if (user.role !== "admin") return <main className="admin-page"><div className="container admin-status"><h1>Недостатньо прав</h1><p>Твій акаунт має роль «користувач». Для доступу потрібна роль адміністратора.</p><Link to="/recipes" className="admin-button">До рецептів</Link></div></main>;

  const currentTab = tabs.find((tab) => tab.id === activeTab);
  return <main className="admin-page"><div className="container admin-shell">
    <header className="admin-heading"><div><span className="admin-eyebrow">FoodUA · керування</span><h1>Адмін-панель</h1><p>Вітаємо, {user.name}. Керуйте вмістом сайту.</p></div><span className="admin-role">Адміністратор</span></header>
    <div className="admin-layout"><nav className="admin-sidebar" aria-label="Розділи адмін-панелі">{tabs.map((tab) => <button className={activeTab === tab.id ? "is-active" : ""} onClick={() => openAdminTab(tab.id)} key={tab.id}><span>{tab.icon}</span>{tab.label}{tab.id === "users" && notifications.newUsers > 0 && <small className="admin-badge" aria-label={`${notifications.newUsers} нових реєстрацій`}>{notifications.newUsers}</small>}{tab.id === "reviews" && notifications.pendingReviews > 0 && <small className="admin-badge" aria-label={`${notifications.pendingReviews} відгуків очікують модерації`}>{notifications.pendingReviews}</small>}{tab.id === "submissions" && notifications.pendingRecipeSubmissions > 0 && <small className="admin-badge" aria-label={`${notifications.pendingRecipeSubmissions} нових заявок на рецепти`}>{notifications.pendingRecipeSubmissions}</small>}</button>)}</nav>
      <section className="admin-content"><div className="admin-content__heading"><div><span className="admin-eyebrow">Робочий простір</span><h2>{currentTab.label}</h2></div>{activeTab === "recipes" && <button className="admin-button" onClick={() => { setEditingRecipe(null); setEditorError(""); setRecipeEditorOpen(true); }}>＋ Додати рецепт</button>}{activeTab === "categories" && <button className="admin-button" onClick={() => { setEditingCategory(null); setEditorError(""); setCategoryEditorOpen(true); }}>＋ Створити категорію</button>}{activeTab === "reviews" && <select className="admin-filter" value={reviewStatus} onChange={(event) => setReviewStatus(event.target.value)}><option value="pending">На розгляді</option><option value="approved">Опубліковані</option><option value="rejected">Відхилені</option><option value="">Усі відгуки</option></select>}{activeTab === "submissions" && <select className="admin-filter" value={submissionStatus} onChange={(event) => setSubmissionStatus(event.target.value)}><option value="pending">На розгляді</option><option value="approved">Опубліковані</option><option value="rejected">Відхилені</option><option value="all">Усі заявки</option></select>}{activeTab === "users" && <input className="admin-search" value={userSearch} onChange={(event) => { setUserSearch(event.target.value); setUsersPage(1); }} placeholder="Пошук користувача…" />}</div>
        {notice && <p className="admin-notice" role="status">{notice}</p>}{error && <p className="admin-error" role="alert">{error}</p>}
        {loading ? <div className="admin-empty">Завантажуємо дані…</div> : <>
          {activeTab === "stats" && analytics && <AnalyticsDashboard analytics={analytics} days={analyticsDays} onDaysChange={setAnalyticsDays} />}
          {activeTab === "recipes" && <><div className="admin-list">{recipes.length ? recipes.map((recipe) => <article className="admin-row" key={recipe.id}><img src={recipe.image} alt="" /><div className="admin-row__main"><b>{recipe.name}</b><span>{recipe.category} · {recipe.time} хв · {recipe.difficulty}</span></div><div className="admin-row__actions"><button onClick={() => { setEditingRecipe(recipe); setRecipeEditorOpen(true); }}>Редагувати</button><button className="is-danger" onClick={() => removeRecipe(recipe)}>Видалити</button></div></article>) : <div className="admin-empty">Рецептів поки немає.</div>}</div>{recipePagination.pages > 1 && <nav className="admin-pagination" aria-label="Сторінки рецептів"><button onClick={() => setRecipePage((page) => Math.max(1, page - 1))} disabled={recipePage <= 1}>← Назад</button><span>Сторінка {recipePage} із {recipePagination.pages} · {recipePagination.total} рецептів · 10 на сторінці</span><button onClick={() => setRecipePage((page) => Math.min(recipePagination.pages, page + 1))} disabled={recipePage >= recipePagination.pages}>Далі →</button></nav>}</>}
          {activeTab === "categories" && <div className="admin-list">{categories.length ? categories.map((category) => <article className="admin-row admin-row--category" key={category._id}><div className="admin-row__main"><b>{category.name}</b><span>/{category.slug} · {category.recipesCount} рецептів</span></div><div className="admin-row__actions"><button onClick={() => { setEditingCategory(category); setCategoryEditorOpen(true); }}>Редагувати</button><button className="is-danger" onClick={() => removeCategory(category)}>Видалити</button></div></article>) : <div className="admin-empty">Категорій поки немає.</div>}</div>}
          {activeTab === "users" && <><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Користувач</th><th>Email</th><th>Роль</th><th>Реєстрація</th></tr></thead><tbody>{users.map((item) => <tr key={item._id}><td>{item.name}</td><td>{item.email}</td><td><span className={`admin-role-tag ${item.role === "admin" ? "is-admin" : ""}`}>{item.role}</span></td><td>{new Date(item.createdAt).toLocaleDateString("uk-UA")}</td></tr>)}</tbody></table>{!users.length && <div className="admin-empty">Користувачів не знайдено.</div>}</div>{usersPagination.pages > 1 && <nav className="admin-pagination" aria-label="Сторінки користувачів"><button onClick={() => setUsersPage((page) => Math.max(1, page - 1))} disabled={usersPage <= 1}>← Назад</button><span>Сторінка {usersPage} із {usersPagination.pages} · {usersPagination.total} користувачів · 10 на сторінці</span><button onClick={() => setUsersPage((page) => Math.min(usersPagination.pages, page + 1))} disabled={usersPage >= usersPagination.pages}>Далі →</button></nav>}</>}
          {activeTab === "reviews" && <div className="admin-reviews">{reviews.length ? reviews.map((review) => <article className="admin-review" key={review._id}><div className="admin-review__top"><div><b>{review.user?.name || "Користувач"}</b><span>{review.user?.email || ""} · {review.recipe?.name || "Рецепт видалено"}</span></div><span className={`admin-review__status is-${review.status}`}>{statusNames[review.status]}</span></div><div className="admin-review__rating">{"★".repeat(review.rating)}<small>{new Date(review.createdAt).toLocaleDateString("uk-UA")}</small></div><p>{review.comment}</p>{review.image && <a className="admin-review__photo-link" href={review.image} target="_blank" rel="noreferrer"><img src={review.image} alt={`Фото страви до відгуку від ${review.user?.name || "користувача"}`} loading="lazy" /></a>}<div className="admin-row__actions">{review.status !== "approved" && <button onClick={() => moderateReview(review, "approved")}>Опублікувати</button>}{review.status !== "rejected" && <button onClick={() => moderateReview(review, "rejected")}>Відхилити</button>}{review.status !== "pending" && <button onClick={() => moderateReview(review, "pending")}>На розгляд</button>}<button className="is-danger" onClick={() => removeReview(review)}>Видалити</button></div></article>) : <div className="admin-empty">Відгуків у цьому фільтрі немає.</div>}</div>}
          {activeTab === "submissions" && <div className="admin-submissions">{recipeSubmissions.length ? recipeSubmissions.map((submission) => <article className="admin-submission" key={submission._id}><div className="admin-submission__top">{submission.image && <img src={submission.image} alt="" loading="lazy" />}<div><b>{submission.name}</b><span>{submission.category?.name || "Категорія"} · {submission.cookingTime} хв · {submission.difficulty}</span><small>Автор: {submission.author?.name || "Користувач"} · {submission.author?.email || ""} · {new Date(submission.createdAt).toLocaleDateString("uk-UA")}</small></div><span className={`admin-review__status is-${submission.status}`}>{statusNames[submission.status]}</span></div><p>{submission.description}</p><details><summary>Інгредієнти та кроки приготування</summary><div className="admin-submission__details"><div><b>Інгредієнти</b><ul>{submission.ingredients.map((ingredient, index) => <li key={`${ingredient.name}-${index}`}>{ingredient.name}{ingredient.amount ? ` — ${ingredient.amount}` : ""}</li>)}</ul></div><div><b>Приготування</b><ol>{submission.steps.map((step, index) => <li key={`${step.order}-${index}`}>{step.instructions}</li>)}</ol></div></div></details>{submission.status === "pending" && <div className="admin-row__actions"><button onClick={() => moderateRecipeSubmission(submission, "approved")}>Схвалити й опублікувати</button><button className="is-danger" onClick={() => moderateRecipeSubmission(submission, "rejected")}>Відхилити</button></div>}{submission.publishedRecipe?.slug && <Link className="admin-submission__published" to={`/recipes/${submission.publishedRecipe.slug}`}>Відкрити опублікований рецепт ↗</Link>}</article>) : <div className="admin-empty">Заявок у цьому фільтрі немає.</div>}</div>}
        </>}
      </section></div>
    {recipeEditorOpen && <RecipeEditor recipe={editingRecipe} categories={categories.length ? categories : []} onSave={saveRecipe} onCancel={() => setRecipeEditorOpen(false)} busy={saving} error={editorError} />}
    {categoryEditorOpen && <CategoryEditor category={editingCategory} onSave={saveCategory} onCancel={() => setCategoryEditorOpen(false)} busy={saving} error={editorError} />}
  </div></main>;
}

export default Admin;

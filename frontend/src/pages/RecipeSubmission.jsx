import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getApiError, getCategories, getMyRecipeSubmissions, submitRecipe, uploadImage } from "../services/recipeService";
import { useSeo } from "../hooks/useSeo";
import "./RecipeSubmission.css";

const submissionStatus = { pending: "На розгляді", approved: "Опубліковано", rejected: "Не схвалено" };

function RecipeSubmission() {
  useSeo({ title: "Подати власний рецепт | FoodUA", description: "Поділися сімейним рецептом із кулінарною спільнотою FoodUA.", path: "/submit-recipe", noIndex: true });
  const [categories, setCategories] = useState([]);
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [categoryError, setCategoryError] = useState("");
  const [submissions, setSubmissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [image, setImage] = useState("");

  async function refreshSubmissions() {
    const items = await getMyRecipeSubmissions();
    setSubmissions(items);
  }

  useEffect(() => {
    let active = true;
    getCategories()
      .then((categoryList) => { if (active) setCategories(categoryList); })
      .catch((requestError) => { if (active) setCategoryError(getApiError(requestError)); })
      .finally(() => { if (active) setCategoriesLoading(false); });
    getMyRecipeSubmissions()
      .then((items) => { if (active) setSubmissions(items); })
      .catch((requestError) => { if (active) setError(getApiError(requestError)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  async function handleImageUpload(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError("");
    try {
      const uploadedImage = await uploadImage(file);
      setImage(uploadedImage.url);
    } catch (requestError) { setError(getApiError(requestError)); }
    finally { setUploading(false); event.target.value = ""; }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const lines = (value) => String(value || "").split(/\r?\n/).map((item) => item.trim()).filter(Boolean);
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const result = await submitRecipe({
        name: String(form.get("name")).trim(),
        description: String(form.get("description")).trim(),
        image,
        category: form.get("category"),
        cookingTime: Number(form.get("cookingTime")),
        prepTime: form.get("prepTime") ? Number(form.get("prepTime")) : undefined,
        cookTime: form.get("cookTime") ? Number(form.get("cookTime")) : undefined,
        servings: Number(form.get("servings")),
        difficulty: form.get("difficulty"),
        calories: form.get("calories") ? Number(form.get("calories")) : undefined,
        ingredients: lines(form.get("ingredients")),
        steps: lines(form.get("steps")),
      });
      formElement.reset();
      setImage("");
      setSuccess(result.message || "Рецепт надіслано адміністратору на розгляд.");
      await refreshSubmissions();
    } catch (requestError) { setError(getApiError(requestError)); }
    finally { setSaving(false); }
  }

  return <main className="submission-page"><div className="container submission-container">
    <header className="submission-heading"><span>FoodUA · спільнота</span><h1>Поділися своїм рецептом</h1><p>Заповни форму, а адміністратор перевірить рецепт. Після схвалення він з’явиться у каталозі FoodUA із зазначенням твого авторства.</p></header>
    <div className="submission-layout">
      <form className="submission-form" onSubmit={handleSubmit}>
        <h2>Про страву</h2>
        <label>Назва рецепта<input name="name" required minLength="3" maxLength="140" placeholder="Наприклад, бабусин яблучний пиріг" /></label>
        <label>Короткий опис<textarea name="description" required minLength="10" maxLength="1000" rows="3" placeholder="Чим особлива ця страва?" /></label>
        <label>Категорія<select name="category" required defaultValue="" disabled={categoriesLoading || categories.length === 0}><option value="" disabled>{categoriesLoading ? "Завантажуємо категорії…" : "Обери категорію"}</option>{categories.map((category) => <option key={category._id} value={category.slug}>{category.name}</option>)}</select>{categoryError ? <small role="alert">{categoryError}</small> : !categoriesLoading && categories.length === 0 ? <small role="alert">Категорій поки немає. Попроси адміністратора додати категорії.</small> : null}</label>
        <div className="submission-fields"><label>Загальний час, хв<input name="cookingTime" type="number" min="1" max="1440" required defaultValue="30" /></label><label>Порцій<input name="servings" type="number" min="1" max="200" required defaultValue="2" /></label><label>Підготовка, хв<input name="prepTime" type="number" min="0" max="1440" /></label><label>Активне приготування, хв<input name="cookTime" type="number" min="1" max="1440" /></label><label>Складність<select name="difficulty" defaultValue="Легка"><option>Легка</option><option>Середня</option><option>Складна</option></select></label><label>Калорійність на порцію<input name="calories" type="number" min="0" max="100000" /></label></div>
        <label>Інгредієнти <small>Кожен з нового рядка, кількість відділи тире: «борошно — 200 г»</small><textarea name="ingredients" required rows="6" placeholder={"Борошно — 200 г\nЯйця — 2 шт\nМолоко — 250 мл"} /></label>
        <label>Кроки приготування <small>Опиши кожен крок з нового рядка</small><textarea name="steps" required minLength="10" rows="7" placeholder={"Підготуй інгредієнти.\nЗмішай усе у великій мисці.\nВипікай до готовності."} /></label>
        <div className="submission-image"><label htmlFor="submission-image">Фото страви <small>Додай фото з пристрою або встав HTTPS-посилання.</small></label><input id="submission-image" type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" onChange={handleImageUpload} /><label className="submission-image__url">URL зображення<input type="url" value={image} onChange={(event) => setImage(event.target.value)} placeholder="https://…" /></label>{uploading && <span>Завантажуємо фото…</span>}{image && <img src={image} alt="Попередній перегляд фото страви" />}</div>
        {error && <p className="submission-error" role="alert">{error}</p>}{success && <p className="submission-success" role="status">{success}</p>}
        <button className="submission-submit" type="submit" disabled={saving || uploading || categoriesLoading || categories.length === 0}>{saving ? "Надсилаємо…" : uploading ? "Завантажуємо фото…" : "Надіслати на розгляд"}</button>
      </form>
      <aside className="submission-sidebar"><div className="submission-sidebar__note"><span aria-hidden="true">✦</span><h2>Що далі?</h2><ol><li>Адміністратор перевірить склад і кроки.</li><li>Після схвалення рецепт з’явиться у каталозі.</li><li>Інші кухарі побачать твоє ім’я як автора.</li></ol></div><Link to="/recipes">← Повернутися до рецептів</Link></aside>
    </div>
    <section className="submission-history"><div><span>Твій внесок</span><h2>Мої заявки</h2></div>{loading ? <p>Завантажуємо…</p> : submissions.length ? <div className="submission-history__list">{submissions.map((item) => <article key={item._id}><div><b>{item.name}</b><small>{item.category?.name || "Категорія"} · {new Date(item.createdAt).toLocaleDateString("uk-UA")}</small></div><span className={`submission-status is-${item.status}`}>{submissionStatus[item.status]}</span>{item.publishedRecipe?.slug && <Link to={`/recipes/${item.publishedRecipe.slug}`}>Переглянути</Link>}</article>)}</div> : <p>Тут відображатимуться надіслані тобою рецепти та їхній статус.</p>}</section>
  </div></main>;
}

export default RecipeSubmission;

import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { createReview, getApiError, getGallery, getRecipes, uploadImage } from "../services/recipeService";
import { getCurrentUser } from "../services/authService";
import { useSeo } from "../hooks/useSeo";
import "./Gallery.css";

function SharePhoto({ onClose }) {
  const [search, setSearch] = useState("");
  const [recipes, setRecipes] = useState([]);
  const [recipe, setRecipe] = useState("");
  const [photo, setPhoto] = useState(null);
  const [preview, setPreview] = useState("");
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [replace, setReplace] = useState(false);
  const [uploadedUrl, setUploadedUrl] = useState("");

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      getRecipes({ search, limit: 20, sort: "name" }, { summary: true })
        .then((result) => { if (active) setRecipes(result.recipes); })
        .catch((requestError) => { if (active) setError(getApiError(requestError)); });
    }, 300);
    return () => { active = false; clearTimeout(timer); };
  }, [search]);

  useEffect(() => {
    if (!photo) { setPreview(""); return undefined; }
    const url = URL.createObjectURL(photo);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  async function submit(event) {
    event.preventDefault();
    if (!recipe || !photo) { setError("Оберіть рецепт і фото страви."); return; }
    setBusy(true);
    setError("");
    try {
      let imageUrl = uploadedUrl;
      if (!imageUrl) { imageUrl = (await uploadImage(photo)).url; setUploadedUrl(imageUrl); }
      await createReview({ recipe, image: imageUrl, rating, comment: comment.trim(), replaceReview: replace });
      setSent(true);
    } catch (requestError) {
      if (requestError.response?.status === 409) setReplace(true);
      setError(getApiError(requestError));
    }
    finally { setBusy(false); }
  }

  if (sent) return <div className="gallery-share" role="status"><h2>Фото надіслано</h2><p>Після схвалення адміністратором воно з’явиться в галереї.</p><button onClick={onClose}>Готово</button></div>;
  return <form className="gallery-share" onSubmit={submit}>
    <h2>Поділитися результатом</h2>
    <p>Оберіть рецепт, додайте фото та напишіть кілька слів. Публікація з’явиться після модерації.</p>
    <label>Знайти рецепт<input value={search} onChange={(event) => { setSearch(event.target.value); setRecipe(""); setReplace(false); }} placeholder="Назва рецепта" /></label>
    <label>Рецепт<select value={recipe} onChange={(event) => { setRecipe(event.target.value); setReplace(false); setError(""); }} required><option value="">Оберіть рецепт</option>{recipes.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
    <label>Фото страви, до 8 МБ<input type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" required onChange={(event) => { const file = event.target.files?.[0]; setUploadedUrl(""); if (file && file.size > 8 * 1024 * 1024) { setError("Фото має бути не більше 8 МБ."); setPhoto(null); event.target.value = ""; } else { setError(""); setPhoto(file || null); } }} /></label>
    {preview && <img className="gallery-share__preview" src={preview} alt="Попередній перегляд фото" />}
    <label>Оцінка<select value={rating} onChange={(event) => setRating(Number(event.target.value))}>{[5, 4, 3, 2, 1].map((value) => <option key={value} value={value}>{value} з 5</option>)}</select></label>
    <label>Ваш відгук<textarea required minLength={3} maxLength={1500} value={comment} onChange={(event) => setComment(event.target.value)} rows={4} placeholder="Як вдалася страва?" /></label>
    {error && <p role="alert" className="gallery-share__error">{error}</p>}
    {replace && <p>Підтвердження оновить ваш попередній відгук, оцінку та фото. Відгук знову потрапить на модерацію.</p>}
    <div className="gallery-share__actions"><button type="submit" disabled={busy}>{busy ? "Надсилаємо…" : replace ? "Оновити відгук" : "Надіслати на модерацію"}</button><button type="button" className="gallery-share__cancel" onClick={onClose} disabled={busy}>Скасувати</button></div>
  </form>;
}

export default function Gallery() {
  const [user, setUser] = useState(() => getCurrentUser());
  const [sharing, setSharing] = useState(false);
  const [page, setPage] = useState(1);
  const [photos, setPhotos] = useState([]);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  useSeo({ title: "Галерея результатів | FoodUA", description: "Фото страв користувачів FoodUA, відгуки та рецепти, за якими їх приготували.", path: "/gallery" });

  useEffect(() => {
    const sync = () => { setUser(getCurrentUser()); setSharing(false); };
    window.addEventListener("foodua:authchange", sync);
    return () => window.removeEventListener("foodua:authchange", sync);
  }, []);
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    getGallery({ page, limit: 12 }).then((data) => {
      if (!active) return;
      setPhotos(data.photos || []);
      setPages(Math.max(1, data.pagination?.pages || 1));
    }).catch((requestError) => { if (active) setError(getApiError(requestError)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [page, retry]);

  function changePage(next) { setPage(next); window.scrollTo({ top: 0, behavior: "smooth" }); }
  return <main className="gallery-page"><div className="container gallery-container">
    <div className="gallery-heading"><div><span>Спільнота FoodUA</span><h1>Галерея результатів</h1><p>Дивіться, як інші готують за рецептами, та діліться своїми стравами.</p></div>
      {!sharing && (user ? <button onClick={() => setSharing(true)}>Додати фото</button> : <Link to="/login">Увійти, щоб додати фото</Link>)}
    </div>
    {sharing && <SharePhoto onClose={() => setSharing(false)} />}
    {loading ? <p role="status">Завантажуємо галерею…</p> : error ? <div role="alert"><p>{error}</p><button onClick={() => setRetry((value) => value + 1)}>Спробувати ще раз</button></div> : photos.length ? <div className="gallery-grid">{photos.map((photo) => <article className="gallery-card" key={photo._id}>
      <Link to={`/recipes/${photo.recipe.slug}`}><img src={photo.image} alt={`Фото страви ${photo.recipe.name} від ${photo.user.name}`} loading="lazy" decoding="async" /></Link>
      <div className="gallery-card__body"><span>{photo.user.name} · ★ {photo.rating}/5</span><h2><Link to={`/recipes/${photo.recipe.slug}`}>{photo.recipe.name}</Link></h2><p>{photo.comment}</p><Link className="gallery-card__link" to={`/recipes/${photo.recipe.slug}`}>До рецепта →</Link></div>
    </article>)}</div> : <div className="gallery-empty"><h2>Тут будуть ваші страви</h2><p>Фото зі схвалених відгуків з’являться в галереї.</p><Link to="/recipes">Обрати рецепт →</Link></div>}
    {!loading && !error && pages > 1 && <nav className="gallery-pagination" aria-label="Сторінки галереї"><button disabled={page === 1} onClick={() => changePage(page - 1)}>← Назад</button><span>Сторінка {page} з {pages}</span><button disabled={page === pages} onClick={() => changePage(page + 1)}>Далі →</button></nav>}
  </div></main>;
}

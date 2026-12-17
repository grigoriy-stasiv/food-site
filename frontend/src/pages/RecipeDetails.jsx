import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { createReview, getApiError, getRecipe, getRecipeReactions, getRecipes, getUserProfile, removeSavedRecipe, saveRecipe, setRecipeReaction, uploadImage } from "../services/recipeService";
import { getCurrentUser, getAuthError } from "../services/authService";
import { useSeo } from "../hooks/useSeo";
import { responsiveImage } from "../utils/responsiveImage";
import "./RecipeDetails.css";

const isoDuration = (minutes) => `PT${minutes}M`;

function RecipeDetails() {
  const { id } = useParams();
  const [recipe, setRecipe] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [similarRecipes, setSimilarRecipes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewText, setReviewText] = useState("");
  const [reviewPhoto, setReviewPhoto] = useState(null);
  const [reviewPhotoPreview, setReviewPhotoPreview] = useState("");
  const reviewPhotoInputRef = useRef(null);
  const [reviewMessage, setReviewMessage] = useState("");
  const [reviewError, setReviewError] = useState("");
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [user, setUser] = useState(() => getCurrentUser());
  useSeo({ title: recipe ? `${recipe.name}: рецепт з фото та покроковим приготуванням | FoodUA` : "Рецепт | FoodUA", description: recipe ? `${recipe.description} Інгредієнти, час приготування та покроковий рецепт ${recipe.name} на FoodUA.` : "Домашні рецепти з фото та покроковим приготуванням на FoodUA.", image: recipe?.image, path: `/recipes/${recipe?.slug || id}` });
  const [isSaved, setIsSaved] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");
  const [saveBusy, setSaveBusy] = useState(false);
  const [reactions, setReactions] = useState({ likes: 0, dislikes: 0, userReaction: null });
  const [reactionBusy, setReactionBusy] = useState(false);
  const [reactionMessage, setReactionMessage] = useState("");
  useEffect(() => {
    const syncUser = () => setUser(getCurrentUser());
    window.addEventListener("foodua:authchange", syncUser);
    return () => window.removeEventListener("foodua:authchange", syncUser);
  }, []);
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    setRecipe(null);
    setReviews([]);
    setSimilarRecipes([]);
    setReviewMessage("");
    setReactions({ likes: 0, dislikes: 0, userReaction: null });
    setReactionMessage("");
    getRecipe(id).then((result) => {
      if (!active) return;
      setRecipe(result.recipe);
      setReviews(result.reviews.map((review) => ({
        name: review.user?.name || "Кухар FoodUA",
        date: review.createdAt ? new Date(review.createdAt).toLocaleDateString("uk-UA") : "",
        rating: review.rating,
        comment: review.comment,
        image: review.image || "",
      })));
      setLoading(false);

      getRecipeReactions(result.recipe.id).then((summary) => {
        if (active) setReactions(summary);
      }).catch(() => {});

      if (getCurrentUser()) {
        getUserProfile().then((profile) => {
          if (active) setIsSaved((profile.user?.savedRecipes || []).some((saved) => String(saved._id || saved) === String(result.recipe.id)));
        }).catch(() => {});
      } else setIsSaved(false);

      if (result.recipe.categorySlug) {
        getRecipes({ category: result.recipe.categorySlug, limit: 4, sort: "popular" }, { summary: true })
          .then((related) => {
            if (active) setSimilarRecipes(related.recipes.filter((item) => item.id !== result.recipe.id).slice(0, 3));
          }).catch(() => {});
      }
    }).catch((requestError) => { if (active) setError(getApiError(requestError)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id]);

  useEffect(() => {
    if (!reviewPhoto) { setReviewPhotoPreview(""); return undefined; }
    const preview = URL.createObjectURL(reviewPhoto);
    setReviewPhotoPreview(preview);
    return () => URL.revokeObjectURL(preview);
  }, [reviewPhoto]);

  useEffect(() => {
    if (!recipe?.name || !recipe.image || !recipe.ingredients?.length || !recipe.steps?.length) return undefined;

    const recipeUrl = document.querySelector('link[rel="canonical"]')?.href || window.location.href;
    const structuredData = {
      "@context": "https://schema.org",
      "@type": "Recipe",
      name: recipe.name,
      image: [new URL(recipe.image, window.location.origin).href],
      author: recipe.author?.name ? { "@type": "Person", name: recipe.author.name } : { "@type": "Organization", name: "FoodUA" },
      description: recipe.description,
      datePublished: recipe.createdAt ? new Date(recipe.createdAt).toISOString() : undefined,
      recipeCategory: recipe.category,
      recipeYield: String(recipe.servings || 2),
      totalTime: isoDuration(recipe.time),
      recipeIngredient: recipe.ingredients,
      recipeInstructions: recipe.steps.map((text) => ({ "@type": "HowToStep", text })),
      ...(Number.isFinite(recipe.prepTime) && Number.isFinite(recipe.cookTime)
        ? { prepTime: isoDuration(recipe.prepTime), cookTime: isoDuration(recipe.cookTime) }
        : {}),
      ...(recipe.calories !== undefined && recipe.calories !== null
        ? { nutrition: { "@type": "NutritionInformation", calories: `${recipe.calories} kcal` } }
        : {}),
      ...(recipe.reviewsCount > 0 && recipe.rating > 0
        ? { aggregateRating: { "@type": "AggregateRating", ratingValue: recipe.rating, ratingCount: recipe.reviewsCount } }
        : {}),
      url: recipeUrl,
    };
    const script = document.querySelector('script[data-prerender-recipe="true"]') || document.createElement("script");
    script.type = "application/ld+json";
    script.dataset.recipeStructuredData = "true";
    script.textContent = JSON.stringify(structuredData);
    if (!script.isConnected) document.head.append(script);
    return () => script.remove();
  }, [recipe]);

  if (loading) {
    return <main className="recipe-detail"><div className="container recipe-detail__missing">Завантажуємо рецепт…</div></main>;
  }

  if (error) {
    return <main className="recipe-detail"><div className="container recipe-detail__missing" role="alert"><h1>Не вдалося завантажити рецепт</h1><p>{error}</p><Link className="recipe-detail__button" to="/recipes">До каталогу рецептів</Link></div></main>;
  }

  if (!recipe) {
    return <main className="recipe-detail"><div className="container recipe-detail__missing"><h1>Рецепт не знайдено</h1><p>Можливо, посилання застаріло. Переглянь каталог і обери іншу страву.</p><Link className="recipe-detail__button" to="/recipes">До каталогу рецептів</Link></div></main>;
  }

  const currentRating = recipe.rating || (reviews.length ? (reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length).toFixed(1) : 0);
  const submitReview = async (event) => {
    event.preventDefault();
    if (!reviewText.trim()) return;
    setReviewSubmitting(true);
    setReviewError("");
    try {
      const uploadedPhoto = reviewPhoto ? await uploadImage(reviewPhoto) : null;
      await createReview({ recipe: recipe.id, rating: reviewRating, comment: reviewText.trim(), image: uploadedPhoto?.url || "" });
      setReviewText("");
      setReviewPhoto(null);
      if (reviewPhotoInputRef.current) reviewPhotoInputRef.current.value = "";
      setReviewMessage("Дякуємо! Відгук надіслано на модерацію.");
    } catch (requestError) { setReviewError(getAuthError(requestError)); }
    finally { setReviewSubmitting(false); }
  };

  const toggleSaved = async () => {
    setSaveBusy(true);
    setSaveMessage("");
    try {
      if (isSaved) { await removeSavedRecipe(recipe.slug || recipe.id); setIsSaved(false); setSaveMessage("Рецепт видалено зі збережених."); }
      else { await saveRecipe(recipe.slug || recipe.id); setIsSaved(true); setSaveMessage("Рецепт збережено у профілі."); }
    } catch (requestError) { setSaveMessage(getAuthError(requestError)); }
    finally { setSaveBusy(false); }
  };

  const chooseReaction = async (reaction) => {
    if (!user) {
      setReactionMessage("Створи акаунт, щоб залишити оцінку.");
      return;
    }
    const nextReaction = reactions.userReaction === reaction ? null : reaction;
    setReactionBusy(true);
    setReactionMessage("");
    try {
      const summary = await setRecipeReaction(recipe.id, nextReaction);
      setReactions(summary);
      setReactionMessage(nextReaction ? "Дякуємо за оцінку!" : "Твою оцінку прибрано.");
    } catch (requestError) {
      setReactionMessage(getAuthError(requestError));
    } finally {
      setReactionBusy(false);
    }
  };

  return (
    <main className="recipe-detail">
      <div className="container recipe-detail__container">
        <Link className="recipe-detail__back" to="/recipes">← До каталогу рецептів</Link>
        <section className="recipe-intro">
          <div className="recipe-intro__copy"><span className="recipe-intro__category">{recipe.category}</span><h1>{recipe.name}</h1><p>{recipe.description}</p><p className="recipe-intro__author">Автор: {recipe.author?.name || "FoodUA"}</p><div className="recipe-intro__rating"><span aria-label={`Рейтинг ${currentRating} з 5`}>★★★★★</span><b>{currentRating}</b><a href="#reviews">({recipe.reviewsCount || reviews.length} відгуки)</a></div>{user ? <div className="recipe-save"><button type="button" onClick={toggleSaved} disabled={saveBusy}>{saveBusy ? "Зберігаємо…" : isSaved ? "♥ Збережено" : "♡ Зберегти рецепт"}</button><span aria-live="polite">{saveMessage}</span></div> : <div className="recipe-save recipe-save--guest"><span>Хочеш зберегти рецепт у своєму профілі?</span><Link to="/register">Створи акаунт безкоштовно</Link></div>}<div className="recipe-facts"><div><span>◷</span><small>Час</small><b>{recipe.time} хв</b>{recipe.prepTime != null && recipe.cookTime != null && <small>Підготовка: {recipe.prepTime} хв · приготування: {recipe.cookTime} хв</small>}</div><div><span>♧</span><small>Порції</small><b>{recipe.servings ?? 2} порції</b></div><div><span>♨</span><small>Складність</small><b>{recipe.difficulty ?? "Легка"}</b></div><div><span>♡</span><small>Калорійність</small><b>{recipe.calories ?? "—"}{recipe.calories != null ? " ккал" : ""}</b></div></div></div>
          <img className="recipe-intro__image" {...responsiveImage(recipe.image, "(max-width: 760px) 100vw, 50vw")} alt={recipe.name} width="900" height="650" fetchPriority="high" decoding="async" />
        </section>

        <section className="recipe-reaction" aria-label="Оцінка рецепта">
          <div className="recipe-reaction__copy"><span>Твоя думка важлива</span><h2>Чи сподобався рецепт?</h2></div>
          <div className="recipe-reaction__buttons">
            <button type="button" className={reactions.userReaction === "like" ? "is-selected" : ""} aria-pressed={reactions.userReaction === "like"} onClick={() => chooseReaction("like")} disabled={reactionBusy}><span aria-hidden="true">👍</span><b>{reactions.likes}</b><span>Подобається</span></button>
            <button type="button" className={reactions.userReaction === "dislike" ? "is-selected" : ""} aria-pressed={reactions.userReaction === "dislike"} onClick={() => chooseReaction("dislike")} disabled={reactionBusy}><span aria-hidden="true">👎</span><b>{reactions.dislikes}</b><span>Не сподобався</span></button>
          </div>
          <p aria-live="polite">{!user && <><Link to="/register">Створи акаунт</Link>, щоб оцінювати рецепти. </>}{reactionMessage}</p>
        </section>

        {recipe.ingredients?.length && recipe.steps?.length ? <>
          <div className="recipe-detail__layout">
            <section className="recipe-panel recipe-ingredients"><div className="recipe-panel__heading"><span>01</span><div><small>Підготуй усе необхідне</small><h2>Інгредієнти</h2></div></div><ul>{recipe.ingredients.map((ingredient) => <li key={ingredient}><span className="ingredient-check" aria-hidden="true">✓</span>{ingredient}</li>)}</ul><p className="recipe-ingredients__note">Кількість розрахована на {recipe.servings} порцій.</p></section>
            <section className="recipe-panel recipe-method"><div className="recipe-panel__heading"><span>02</span><div><small>Крок за кроком</small><h2>Приготування</h2></div></div><ol>{recipe.steps.map((step, index) => <li key={step}><span className="recipe-method__number">{String(index + 1).padStart(2, "0")}</span><p>{step}</p></li>)}</ol></section>
          </div>
          {recipe.calories != null && <section className="recipe-nutrition"><span className="recipe-nutrition__icon">✳</span><div><b>Харчова цінність</b><p>Калорійність на одну порцію</p></div><strong>{recipe.calories} <small>ккал</small></strong></section>}
        </> : <section className="recipe-panel recipe-detail__coming"><span className="recipe-intro__category">Рецепт у роботі</span><h2>Повна картка цієї страви скоро з’явиться</h2><p>Поки що можна переглянути борщ та інші докладні рецепти у нашому каталозі.</p><Link className="recipe-detail__button" to="/recipes/borshch">Відкрити рецепт борщу</Link></section>}

        <section className="recipe-reviews" id="reviews"><div className="recipe-section-heading"><div><span>Слово за кухарями</span><h2>Відгуки</h2></div><div className="recipe-reviews__average"><b>★ {currentRating}</b><span>на основі {recipe.reviewsCount || reviews.length} відгуків</span></div></div>
          <div className="recipe-reviews__content"><div className="recipe-reviews__list">{reviews.length ? reviews.map((review, index) => <article className="review" key={`${review.name}-${index}`}><div className="review__top"><div className="review__avatar">{review.name.charAt(0)}</div><div><b>{review.name}</b><small>{review.date}</small></div><span className="review__stars" aria-label={`${review.rating} з 5`}>{"★".repeat(review.rating)}</span></div><p>{review.comment}</p>{review.image && <a className="review__photo-link" href={review.image} target="_blank" rel="noreferrer"><img className="review__photo" src={review.image} alt={`Фото страви у відгуку користувача ${review.name}`} loading="lazy" /></a>}</article>) : <p className="recipe-reviews__empty">Поки що немає відгуків. Будь першим!</p>}</div>
            {user ? <form className="review-form" onSubmit={submitReview}><h3>Поділися враженням</h3><label>Твоя оцінка</label><div className="review-form__stars" role="radiogroup" aria-label="Оцінка рецепта">{[1, 2, 3, 4, 5].map((star) => <button type="button" key={star} onClick={() => setReviewRating(star)} aria-label={`${star} з 5`} aria-pressed={reviewRating === star} className={star <= reviewRating ? "is-selected" : ""}>★</button>)}</div><label htmlFor="review-text">Відгук</label><textarea id="review-text" value={reviewText} onChange={(event) => setReviewText(event.target.value)} placeholder="Як тобі рецепт?" rows="4" required minLength={3} maxLength={1500}></textarea><label htmlFor="review-photo">Фото готової страви <small>(необов’язково, до 8 МБ)</small></label><input ref={reviewPhotoInputRef} id="review-photo" type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" onChange={(event) => { const file = event.target.files?.[0]; if (!file) { setReviewPhoto(null); return; } if (!file.type.startsWith("image/")) { setReviewPhoto(null); setReviewError("Оберіть файл зображення."); event.target.value = ""; return; } if (file.size > 8 * 1024 * 1024) { setReviewPhoto(null); setReviewError("Фото має бути не більше 8 МБ."); event.target.value = ""; return; } setReviewError(""); setReviewPhoto(file); }} />{reviewPhotoPreview && <div className="review-form__photo-preview"><img src={reviewPhotoPreview} alt="Попередній перегляд фото відгуку" /><button type="button" onClick={() => { setReviewPhoto(null); if (reviewPhotoInputRef.current) reviewPhotoInputRef.current.value = ""; }}>Прибрати фото</button></div>}{reviewError && <span className="review-form__error" role="alert">{reviewError}</span>}<button className="recipe-detail__button" type="submit" disabled={reviewSubmitting}>{reviewSubmitting ? (reviewPhoto ? "Завантажуємо фото…" : "Надсилаємо…") : "Надіслати відгук"}</button><span className="review-form__message" aria-live="polite">{reviewMessage}</span></form> : <div className="review-form"><h3>Поділися враженням</h3><p>Рецепти можна читати без акаунту. Зареєструйся, щоб залишити відгук.</p><Link className="recipe-detail__button" to="/register">Створити акаунт</Link></div>}
          </div>
        </section>

        {!!similarRecipes.length && <section className="similar-recipes"><div className="recipe-section-heading"><div><span>Ще щось смачненьке</span><h2>Схожі рецепти</h2></div><Link to="/recipes">Усі рецепти&nbsp; →</Link></div><div className="similar-recipes__grid">{similarRecipes.map((item) => <Link className="similar-card" to={`/recipes/${item.slug || item.id}`} key={item.id}><img {...responsiveImage(item.image, "(max-width: 520px) 100vw, 33vw")} alt={item.name} width="720" height="480" loading="lazy" decoding="async" /><div><span>{item.category} · {item.time} хв</span><h3>{item.name}</h3><small>Автор: {item.author?.name || "FoodUA"}</small></div></Link>)}</div></section>}
      </div>
    </main>
  );
}

export default RecipeDetails;

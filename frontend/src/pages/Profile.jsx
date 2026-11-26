import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { getCurrentUser, getAuthError, logoutUser, refreshCurrentUser } from "../services/authService";
import { getApiError, getUserProfile, removeSavedRecipe } from "../services/recipeService";
import "./Profile.css";
import { useSeo } from "../hooks/useSeo";
import { responsiveImage } from "../utils/responsiveImage";

function Profile() {
  useSeo({ title: "Профіль користувача | FoodUA", description: "Твої збережені рецепти, відгуки й оцінки на FoodUA.", path: "/profile", noIndex: true });
  const navigate = useNavigate();
  const [sessionUser, setSessionUser] = useState(() => getCurrentUser());
  const [profile, setProfile] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    if (!getCurrentUser()) { setLoading(false); return () => { active = false; }; }
    Promise.all([refreshCurrentUser(), getUserProfile()]).then(([user, data]) => {
      if (!active) return;
      setSessionUser(user);
      setProfile(data.user);
      setReviews(data.reviews || []);
    }).catch((requestError) => { if (active) setError(getApiError(requestError) || getAuthError(requestError)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  async function unsave(recipe) {
    try {
      await removeSavedRecipe(recipe.slug || recipe._id);
      setProfile((current) => ({ ...current, savedRecipes: current.savedRecipes.filter((item) => item._id !== recipe._id) }));
    } catch (requestError) { setError(getApiError(requestError)); }
  }

  if (!sessionUser) return <main className="profile-page"><section className="profile-empty"><span>Твоя кулінарна книжка</span><h1>Увійди до профілю</h1><p>Щоб переглянути збережені рецепти й відгуки, увійди у свій акаунт.</p><Link to="/login" className="profile-button">Увійти</Link></section></main>;
  if (loading) return <main className="profile-page"><div className="profile-status">Завантажуємо профіль…</div></main>;

  return <main className="profile-page"><div className="container profile-container">
    <header className="profile-heading"><div><span>Особистий кабінет</span><h1>Привіт, {profile?.name || sessionUser.name}!</h1><p>{profile?.email || sessionUser.email}</p></div><button className="profile-button profile-button--light" onClick={() => { logoutUser(); navigate("/"); }}>Вийти з акаунта</button></header>
    {error && <p className="profile-error" role="alert">{error}</p>}
    <section className="profile-section"><div className="profile-section__heading"><div><span>Твоя колекція</span><h2>Збережені рецепти</h2></div><b>{profile?.savedRecipes?.length || 0}</b></div>
      {profile?.savedRecipes?.length ? <div className="profile-recipes">{profile.savedRecipes.map((recipe) => <article className="profile-recipe" key={recipe._id}><Link to={`/recipes/${recipe.slug}`}><img {...responsiveImage(recipe.image, "(max-width: 600px) 100vw, 33vw")} alt={recipe.name} width="720" height="480" loading="lazy" decoding="async" /><div><span>{recipe.category?.name || "FoodUA"}</span><h3>{recipe.name}</h3></div></Link><button onClick={() => unsave(recipe)} aria-label={`Видалити ${recipe.name} зі збережених`}>×</button></article>)}</div> : <div className="profile-empty profile-empty--compact"><p>Тут будуть рецепти, які ти збережеш.</p><Link to="/recipes">Знайти рецепти&nbsp; →</Link></div>}
    </section>
    <section className="profile-section"><div className="profile-section__heading"><div><span>Твої враження</span><h2>Мої відгуки й оцінки</h2></div><b>{reviews.length}</b></div>
      {reviews.length ? <div className="profile-reviews">{reviews.map((review) => <article className="profile-review" key={review._id}><div><Link to={`/recipes/${review.recipe?.slug}`}>{review.recipe?.name || "Рецепт"}</Link><span className={`profile-review__status profile-review__status--${review.status}`}>{review.status === "approved" ? "Опубліковано" : review.status === "rejected" ? "Не опубліковано" : "На модерації"}</span></div><span className="profile-review__stars" aria-label={`${review.rating} з 5`}>{"★".repeat(review.rating)}{"☆".repeat(5 - review.rating)}</span><p>{review.comment}</p><small>{new Date(review.createdAt).toLocaleDateString("uk-UA")}</small></article>)}</div> : <div className="profile-empty profile-empty--compact"><p>Ти ще не залишав відгуків. Оціни страву після приготування.</p><Link to="/recipes">Обрати рецепт&nbsp; →</Link></div>}
    </section>
  </div></main>;
}

export default Profile;

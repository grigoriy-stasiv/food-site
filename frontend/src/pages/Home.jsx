import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Hero from "../components/Hero";
import { getApiError, getCategories, getRecipes } from "../services/recipeService";
import { useSeo } from "../hooks/useSeo";
import { responsiveImage } from "../utils/responsiveImage";
import { getCurrentUser } from "../services/authService";
import "./Home.css";

const categoryIcons = { snidanok: "☀", obid: "🥗", vecherya: "✦", deserty: "♡", salaty: "✿", supy: "♨" };

function RecipeCard({ recipe, badge }) {
  return (
    <Link className="home-recipe" to={`/recipes/${recipe.slug || recipe.id}`}>
      <div className="home-recipe__image"><img {...responsiveImage(recipe.image, "(max-width: 560px) 100vw, (max-width: 800px) 50vw, 33vw")} alt={recipe.name} width="640" height="420" loading="lazy" decoding="async" />{badge && <span className="home-recipe__badge">{badge}</span>}</div>
      <div className="home-recipe__body"><span className="home-recipe__category">{recipe.category}</span><h3>{recipe.name}</h3><p>{recipe.description}</p><div className="home-recipe__meta"><span>◷ {recipe.time} хв</span><span>Переглянути рецепт&nbsp; ↗</span></div></div>
    </Link>
  );
}

function Home() {
  useSeo({ title: "FoodUA — домашні рецепти на кожен день", description: "Знаходь прості домашні рецепти українською: сніданки, салати, супи й десерти з фото та покроковими інструкціями.", path: "/" });
  const [query, setQuery] = useState("");
  const [user, setUser] = useState(() => getCurrentUser());
  const [popularRecipes, setPopularRecipes] = useState([]);
  const [newRecipes, setNewRecipes] = useState([]);
  const [categories, setCategories] = useState([]);
  const [searchResults, setSearchResults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchLoading, setSearchLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const syncUser = () => setUser(getCurrentUser());
    window.addEventListener("foodua:authchange", syncUser);
    return () => window.removeEventListener("foodua:authchange", syncUser);
  }, []);

  useEffect(() => {
    let active = true;
    getCategories().then((categoryResult) => { if (active) setCategories(categoryResult); }).catch(() => {});
    if (!user) {
      setPopularRecipes([]);
      setNewRecipes([]);
      setError("");
      setLoading(false);
      return () => { active = false; };
    }
    setLoading(true);
    Promise.all([getRecipes({ limit: 3, sort: "popular" }, { summary: true }), getRecipes({ limit: 3, sort: "newest" }, { summary: true })])
      .then(([popularResult, newResult]) => { if (active) { setPopularRecipes(popularResult.recipes); setNewRecipes(newResult.recipes); setError(""); } })
      .catch((requestError) => { if (active) setError(getApiError(requestError)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [user]);

  useEffect(() => {
    if (!user || !query.trim()) { setSearchResults([]); setSearchLoading(false); return undefined; }
    let active = true;
    setSearchLoading(true);
    const timer = window.setTimeout(() => getRecipes({ search: query.trim(), limit: 9, sort: "popular" }, { summary: true })
      .then((result) => { if (active) setSearchResults(result.recipes); })
      .catch((requestError) => { if (active) setError(getApiError(requestError)); })
      .finally(() => { if (active) setSearchLoading(false); }), 250);
    return () => { active = false; window.clearTimeout(timer); };
  }, [query, user]);

  return (
    <main className="home-page">
      <Hero />
      <section className="home-search" aria-label="Пошук рецептів">
        <div className="container home-search__inner"><div><span className="home-eyebrow">Маєш ідею?</span><h2>Знайди свій рецепт</h2></div>{user ? <label className="home-search__field"><span aria-hidden="true">⌕</span><input value={query} onChange={(event) => setQuery(event.target.value)} type="search" placeholder="Наприклад, паста або сирники…" aria-label="Пошук за назвою, описом або категорією" />{query && <button onClick={() => setQuery("")} aria-label="Очистити пошук">×</button>}</label> : <p className="home-locked-note">Пошук рецептів доступний після <Link to="/login">входу</Link> або <Link to="/register">реєстрації</Link>.</p>}</div>
        {user && query && <div className="container home-search__results"><p>{searchLoading ? "Шукаємо в рецептах…" : `Знайдено рецептів: ${searchResults.length}`}</p>{searchResults.length > 0 && <div className="home-grid">{searchResults.map((recipe) => <RecipeCard key={recipe.id} recipe={recipe} />)}</div>}</div>}
      </section>
      {error && <div className="container home-api-message" role="alert"><b>Не вдалося завантажити рецепти з бази</b><span>{error}</span></div>}

      <section className="home-section container" id="popular"><div className="home-section__heading"><div><span className="home-eyebrow">Найчастіше обирають</span><h2>Популярні рецепти</h2></div><Link className="home-text-link" to="/recipes">Усі рецепти <span>↗</span></Link></div>{user ? loading ? <p className="home-data-status">Завантажуємо рецепти з бази…</p> : <div className="home-grid">{popularRecipes.map((recipe) => <RecipeCard key={recipe.id} recipe={recipe} badge="Популярне" />)}</div> : <LockedRecipes />}</section>

      <section className="home-section home-section--new"><div className="container"><div className="home-section__heading"><div><span className="home-eyebrow">Щойно з кухні</span><h2>Нові рецепти</h2></div><Link className="home-text-link" to="/recipes">Більше натхнення <span>↗</span></Link></div>{user ? loading ? <p className="home-data-status">Завантажуємо рецепти…</p> : <div className="home-grid">{newRecipes.map((recipe) => <RecipeCard key={recipe.id} recipe={recipe} badge="Новинка" />)}</div> : <LockedRecipes />}</div></section>

      <section className="home-section container"><div className="home-section__heading"><div><span className="home-eyebrow">Обирай настрій</span><h2>Категорії рецептів</h2></div></div><div className="home-categories">{categories.map((category) => <Link className="home-category" to={`/recipes?category=${encodeURIComponent(category.name)}`} key={category.slug}><img {...responsiveImage(category.image, "(max-width: 560px) 50vw, (max-width: 800px) 50vw, 25vw")} alt="" width="500" height="500" loading="lazy" decoding="async" /><span className="home-category__icon">{categoryIcons[category.slug] || "✦"}</span><span className="home-category__name">{category.name}</span><span className="home-category__description">{category.description}</span></Link>)}</div></section>

      <section className="today-section"><div className="container today-section__inner"><img {...responsiveImage("https://images.unsplash.com/photo-1498837167922-ddd27525d352", "(max-width: 560px) 100vw, 50vw")} alt="Свіжі овочі та інгредієнти для домашньої вечері" width="900" height="600" loading="lazy" decoding="async" /><div className="today-section__copy"><span className="home-eyebrow">Ідея на сьогодні</span><h2>Що приготувати сьогодні?</h2><p>Коли хочеться чогось смачного, але без довгих роздумів — обери сезонні овочі, улюблені спеції та простий рецепт.</p><Link className="today-section__button" to="/recipes">Знайти ідею для вечері&nbsp; →</Link></div></div></section>
      <section className="home-cta"><div className="container home-cta__inner"><div><span className="home-eyebrow">Смачно готувати разом</span><h2>Твоя наступна улюблена страва вже чекає.</h2><p>Зазирни до колекції рецептів і надихнись на щось нове.</p></div><Link to="/recipes" className="home-cta__button">Переглянути рецепти&nbsp; ↗</Link></div></section>
    </main>
  );
}

export default Home;

function LockedRecipes() {
  return <div className="home-locked-recipes"><p>Зареєструйся або увійди, щоб відкрити добірку рецептів.</p><div><Link to="/login">Увійти</Link><Link to="/register">Створити акаунт</Link></div></div>;
}

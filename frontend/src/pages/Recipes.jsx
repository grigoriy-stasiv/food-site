import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { getApiError, getCategories, getRecipes } from "../services/recipeService";
import { useSeo } from "../hooks/useSeo";
import { responsiveImage } from "../utils/responsiveImage";
import { getCurrentUser } from "../services/authService";
import "./Recipes.css";

const categoryLabels = { Сніданок: "Сніданки", Обід: "Обіди", Вечеря: "Вечері" };
const pageSize = 6;

function sortRecipes(recipes, sort) {
  const compareName = (a, b) => a.name.localeCompare(b.name, "uk") || String(a.id).localeCompare(String(b.id));
  return [...recipes].sort((a, b) => {
    if (sort === "newest") return (new Date(b.createdAt || 0) - new Date(a.createdAt || 0)) || compareName(a, b);
    if (sort === "popular") return ((b.rating || 0) - (a.rating || 0)) || ((b.reviewsCount || 0) - (a.reviewsCount || 0)) || compareName(a, b);
    if (sort === "quickest") return ((a.time || 0) - (b.time || 0)) || compareName(a, b);
    return compareName(a, b);
  });
}

function getVisiblePages(currentPage, pageCount) {
  if (pageCount <= 7) return Array.from({ length: pageCount }, (_, index) => index + 1);

  const start = Math.max(2, Math.min(currentPage - 1, pageCount - 3));
  const end = Math.min(pageCount - 1, Math.max(currentPage + 1, 4));
  return [
    1,
    ...(start > 2 ? ["start-ellipsis"] : []),
    ...Array.from({ length: end - start + 1 }, (_, index) => start + index),
    ...(end < pageCount - 1 ? ["end-ellipsis"] : []),
    pageCount,
  ];
}

function Recipes() {
  useSeo({ title: "Усі рецепти: пошук страв на FoodUA", description: "Переглядай домашні рецепти, шукай страви за назвою, категорією, часом приготування та складністю.", path: "/recipes" });
  const [searchParams] = useSearchParams();
  const requestedCategory = searchParams.get("category");
  const [category, setCategory] = useState("Усі");
  const [categories, setCategories] = useState([]);
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [maxCookingTime, setMaxCookingTime] = useState("");
  const [difficulty, setDifficulty] = useState("");
  const [sort, setSort] = useState("newest");
  const [page, setPage] = useState(1);
  const [recipes, setRecipes] = useState([]);
  const [pageCount, setPageCount] = useState(0);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [user, setUser] = useState(() => getCurrentUser());

  useEffect(() => {
    const syncUser = () => setUser(getCurrentUser());
    window.addEventListener("foodua:authchange", syncUser);
    return () => window.removeEventListener("foodua:authchange", syncUser);
  }, []);

  useEffect(() => {
    let active = true;
    getCategories().then((result) => {
      if (!active) return;
      setCategories(result);
      if (requestedCategory) {
        const matchedCategory = result.find((item) => item.slug === requestedCategory || item.name === requestedCategory);
        setCategory(matchedCategory?.slug || "Усі");
      }
    }).catch(() => {});
    return () => { active = false; };
  }, [requestedCategory]);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(query.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    const params = {
      page: 1,
      limit: 50,
      sort: "name",
      search: debouncedQuery || undefined,
      category: category === "Усі" ? undefined : category,
      maxCookingTime: maxCookingTime || undefined,
      difficulty: difficulty || undefined,
    };
    getRecipes(params, { summary: true }).then(async (firstPage) => {
        const remainingPages = await Promise.all(Array.from(
          { length: Math.max(0, (firstPage.pagination?.pages || 1) - 1) },
          (_, index) => getRecipes({ ...params, page: index + 2 }, { summary: true }),
        ));
        const allRecipes = sortRecipes([
          ...firstPage.recipes,
          ...remainingPages.flatMap((result) => result.recipes),
        ], sort);
        if (!active) return;
        const recipeCount = firstPage.pagination?.total ?? allRecipes.length;
        setRecipes(allRecipes);
        setPageCount(Math.ceil(recipeCount / pageSize));
        setTotal(recipeCount);
      })
      .catch((requestError) => { if (active) setError(getApiError(requestError)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [category, sort, debouncedQuery, maxCookingTime, difficulty, retry]);

  const changeCategory = (item) => { setCategory(item); setPage(1); };
  const changeQuery = (value) => { setQuery(value); setPage(1); };
  const changeSort = (value) => { setSort(value); setPage(1); };
  const clearFilters = () => { setCategory("Усі"); setQuery(""); setDebouncedQuery(""); setMaxCookingTime(""); setDifficulty(""); setPage(1); };
  const hasFilters = category !== "Усі" || query || maxCookingTime || difficulty;
  const visibleRecipes = recipes.slice((page - 1) * pageSize, page * pageSize);
  const visiblePages = getVisiblePages(page, pageCount);

  return (
    <main className="recipes-page">
      <section className="recipes container">
        <div className="recipes__heading">
          <div><span className="recipes__eyebrow">Натхнення для кухні</span><h1>Усі рецепти</h1></div>
          <div className="recipes__controls">
            <label className="recipes__search-wrap"><span aria-hidden="true">⌕</span><input className="recipes__search" type="search" value={query} onChange={(event) => changeQuery(event.target.value)} placeholder="Знайти рецепт…" aria-label="Знайти рецепт" /></label>
            <label className="recipes__sort-label"><span>Сортувати:</span><select className="recipes__sort" value={sort} onChange={(event) => changeSort(event.target.value)} aria-label="Сортування рецептів"><option value="newest">Найновіші</option><option value="popular">Популярні</option><option value="quickest">Спочатку швидкі</option><option value="name">За назвою</option></select></label>
          </div>
        </div>
        {!user && <p className="recipes__signup-note">Рецепти відкриті для всіх. <Link to="/register">Створи акаунт</Link>, щоб зберігати улюблене та залишати відгуки.</p>}
        <div className="recipes__filters" aria-label="Категорії рецептів">
          {[{ slug: "Усі", name: "Усі рецепти" }, ...categories].map((item) => <button key={item.slug} className={`recipes__filter${category === item.slug ? " is-active" : ""}`} onClick={() => changeCategory(item.slug)}>{item.slug === "Усі" ? item.name : categoryLabels[item.name] || item.name}</button>)}
        </div>
        <div className="recipes__advanced-filters" aria-label="Додаткові фільтри">
          <label><span>Час приготування</span><select value={maxCookingTime} onChange={(event) => { setMaxCookingTime(event.target.value); setPage(1); }}><option value="">Будь-який</option><option value="15">До 15 хв</option><option value="30">До 30 хв</option><option value="45">До 45 хв</option><option value="60">До 60 хв</option></select></label>
          <label><span>Складність</span><select value={difficulty} onChange={(event) => { setDifficulty(event.target.value); setPage(1); }}><option value="">Будь-яка</option><option value="Легка">Легка</option><option value="Середня">Середня</option><option value="Складна">Складна</option></select></label>
          {hasFilters && <button className="recipes__clear" onClick={clearFilters}>Скинути фільтри&nbsp; ×</button>}
        </div>
        <div className="recipes__category-pages"><span>Окремі добірки:</span><Link to="/recipes/salaty">Салати</Link><Link to="/recipes/deserty">Десерти</Link><Link to="/recipes/supy">Супи</Link><Link to="/recipes/sushi">Суші</Link></div>
        <p className="recipes__count">{loading ? "Завантажуємо рецепти…" : `Показано ${total ? (page - 1) * pageSize + 1 : 0}–${Math.min(page * pageSize, total)} із ${total} рецептів`}</p>
        {error ? <div className="recipes__error" role="alert"><b>Не вдалося завантажити каталог</b><span>{error}</span><button onClick={() => setRetry((current) => current + 1)}>Спробувати ще раз</button></div> : loading ? <div className="recipes__loading" aria-live="polite">Завантажуємо смачні ідеї…</div> : visibleRecipes.length ? <div className="recipes__grid">{visibleRecipes.map((recipe) => (
          <Link className="recipe-card" to={`/recipes/${recipe.slug || recipe.id}`} key={recipe.id}>
            <img {...responsiveImage(recipe.image, "(max-width: 520px) 100vw, (max-width: 760px) 50vw, 33vw")} alt={recipe.name} width="720" height="480" loading="lazy" decoding="async" />
            <div className="recipe-card__body"><span className="recipe-card__category">{recipe.category}</span><h2>{recipe.name}</h2><span className="recipe-card__author">Автор: {recipe.author?.name || "FoodUA"}</span><p>{recipe.description}</p><div className="recipe-card__meta"><span>◷ {recipe.time} хв</span><span>{recipe.rating ? `★ ${recipe.rating}` : "Ще без оцінок"}</span></div></div>
          </Link>
        ))}</div> : <p className="recipes__empty">За цим запитом рецептів не знайдено. Спробуй змінити пошук.</p>}
        {!error && pageCount > 1 && <nav className="recipes__pagination" aria-label={`Сторінки каталогу, сторінка ${page} із ${pageCount}`}><button className="recipes__page-button" onClick={() => setPage((current) => Math.max(1, current - 1))} disabled={page === 1} aria-label="Попередня сторінка">← <span>Назад</span></button><div className="recipes__page-numbers">{visiblePages.map((pageNumber) => typeof pageNumber === "string" ? <span className="recipes__page-ellipsis" key={pageNumber} aria-hidden="true">…</span> : <button key={pageNumber} className={`recipes__page-number${page === pageNumber ? " is-current" : ""}`} onClick={() => setPage(pageNumber)} aria-label={`Сторінка ${pageNumber}`} aria-current={page === pageNumber ? "page" : undefined}>{pageNumber}</button>)}</div><button className="recipes__page-button" onClick={() => setPage((current) => Math.min(pageCount, current + 1))} disabled={page === pageCount} aria-label="Наступна сторінка"><span>Далі</span> →</button></nav>}
      </section>
    </main>
  );
}

export default Recipes;

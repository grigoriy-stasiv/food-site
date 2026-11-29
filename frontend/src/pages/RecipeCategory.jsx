import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { getApiError, getCategories, getRecipes } from "../services/recipeService";
import { useSeo } from "../hooks/useSeo";
import { responsiveImage } from "../utils/responsiveImage";
import "./RecipeCategory.css";

function RecipeCategory() {
  const { slug } = useParams();
  const [category, setCategory] = useState(null);
  const [categories, setCategories] = useState([]);
  const [recipes, setRecipes] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useSeo({ title: category ? `${category.name}: домашні рецепти | FoodUA` : "Категорія рецептів | FoodUA", description: category ? `${category.description} Добірка рецептів ${category.name.toLocaleLowerCase("uk")} з фото та покроковим приготуванням.` : "Переглядай категорії домашніх рецептів на FoodUA.", image: category?.image, path: `/recipes/${slug}` });

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    Promise.all([getCategories(), getRecipes({ category: slug, limit: 50, sort: "newest" }, { summary: true })])
      .then(([allCategories, result]) => {
        if (!active) return;
        setCategories(allCategories);
        setCategory(allCategories.find((item) => item.slug === slug) || null);
        setRecipes(result.recipes);
        setTotal(result.pagination?.total || 0);
      })
      .catch((requestError) => { if (active) setError(getApiError(requestError)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [slug]);

  if (loading) return <main className="category-page"><div className="container category-page__status">Завантажуємо категорію…</div></main>;
  if (error) return <main className="category-page"><div className="container category-page__status" role="alert"><h1>Не вдалося завантажити категорію</h1><p>{error}</p><Link to="/recipes">До каталогу рецептів</Link></div></main>;
  if (!category) return <main className="category-page"><div className="container category-page__not-found"><h1>Категорію не знайдено</h1><Link to="/recipes">Повернутися до каталогу</Link></div></main>;

  return (
    <main className="category-page">
      <section className="category-hero">
        <img className="category-hero__image" {...responsiveImage(category.image, "100vw")} alt="" width="1600" height="600" fetchPriority="high" decoding="async" />
        <div className="container category-hero__content"><Link className="category-hero__back" to="/recipes">← Усі рецепти</Link><span className="category-hero__eyebrow">Категорія рецептів</span><h1>{category.name}</h1><p>{category.description}</p></div>
      </section>
      <section className="container category-content">
        <div className="category-content__heading"><div><span className="category-content__eyebrow">Обирай і готуй</span><h2>Рецепти: {category.name.toLocaleLowerCase("uk")}</h2></div><span className="category-content__count">{total} рецептів</span></div>
        <div className="category-tabs" aria-label="Інші категорії">{categories.map((item) => <Link key={item.slug} className={`category-tab${item.slug === slug ? " is-active" : ""}`} to={`/recipes/${item.slug}`}>{item.name}</Link>)}</div>
        {recipes.length ? <div className="category-grid">{recipes.map((recipe) => <Link className="category-card" to={`/recipes/${recipe.slug || recipe.id}`} key={recipe.id}><img {...responsiveImage(recipe.image, "(max-width: 520px) 100vw, (max-width: 760px) 50vw, 33vw")} alt={recipe.name} width="720" height="480" loading="lazy" decoding="async" /><div className="category-card__body"><span>{recipe.category}</span><h3>{recipe.name}</h3><small className="category-card__author">Автор: {recipe.author?.name || "FoodUA"}</small><p>{recipe.description}</p><div className="category-card__meta"><span>◷ {recipe.time} хв</span><span>{recipe.rating ? `★ ${recipe.rating}` : "Ще без оцінок"}</span></div></div></Link>)}</div> : <p className="category-content__empty">У цій категорії скоро з’являться рецепти.</p>}
        <div className="category-content__cta"><span>Не знайшов потрібну страву?</span><Link to="/recipes">Переглянути всі рецепти&nbsp; →</Link></div>
      </section>
    </main>
  );
}

export default RecipeCategory;

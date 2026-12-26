import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadEnv } from "vite";
import seedRecipes from "../src/data/recipes.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = path.join(root, "dist");
const env = { ...loadEnv("production", root, ""), ...process.env };
const siteUrl = (env.VITE_SITE_URL || env.VERCEL_PROJECT_PRODUCTION_URL && `https://${env.VERCEL_PROJECT_PRODUCTION_URL}` || "http://localhost:5173").replace(/\/+$/, "");
const apiUrl = (env.VITE_API_URL || "http://localhost:5050/api").replace(/\/+$/, "");
const timeoutMs = Number(env.SEO_API_TIMEOUT_MS) || 60000;
const xmlEscape = (value = "") => String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
const safeJson = (value) => JSON.stringify(value).replaceAll("<", "\\u003c").replaceAll(">", "\\u003e").replaceAll("&", "\\u0026");
const transliteration = { а: "a", б: "b", в: "v", г: "h", ґ: "g", д: "d", е: "e", є: "ye", ж: "zh", з: "z", и: "y", і: "i", ї: "yi", й: "i", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "kh", ц: "ts", ч: "ch", ш: "sh", щ: "shch", ю: "yu", я: "ya", ь: "", ъ: "", ы: "y", э: "e", ё: "yo" };
const toSlug = (value) => value.toLocaleLowerCase("uk").split("").map((character) => transliteration[character] ?? character).join("").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

async function fetchJson(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
  if (!response.ok) throw new Error(`SEO source returned HTTP ${response.status}`);
  return response.json();
}

async function loadPublishedRecipes() {
  try {
    const firstPage = await fetchJson(`${apiUrl}/recipes?page=1&limit=50&sort=name`);
    const recipes = firstPage.recipes || [];
    const pages = Math.min(firstPage.pagination?.pages || 1, 50);
    if (pages > 1) {
      const extraPages = await Promise.all(Array.from({ length: pages - 1 }, (_, index) =>
        fetchJson(`${apiUrl}/recipes?page=${index + 2}&limit=50&sort=name`)));
      extraPages.forEach((page) => recipes.push(...(page.recipes || [])));
    }
    return recipes;
  } catch (error) {
    console.warn(`SEO prerender could not reach the recipe API; using bundled seed recipes: ${error.message}`);
    return seedRecipes;
  }
}

function withMeta(html, { title, description, image, url, structuredData, noIndex = false }) {
  const setMeta = (source, attribute, key, content) => {
    const escaped = xmlEscape(content);
    const pattern = new RegExp(`<meta\\s+${attribute}=["']${key}["']\\s+content=["'][^"']*["']\\s*\\/?>`, "i");
    const reversePattern = new RegExp(`<meta\\s+content=["'][^"']*["']\\s+${attribute}=["']${key}["']\\s*\\/?>`, "i");
    const replacement = `<meta ${attribute}="${key}" content="${escaped}" />`;
    if (pattern.test(source)) return source.replace(pattern, replacement);
    if (reversePattern.test(source)) return source.replace(reversePattern, replacement);
    return source.replace("</head>", `    ${replacement}\n  </head>`);
  };

  let result = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${xmlEscape(title)}</title>`);
  result = setMeta(result, "name", "description", description);
  result = setMeta(result, "name", "robots", noIndex ? "noindex, nofollow" : "index, follow");
  result = setMeta(result, "property", "og:type", structuredData?.["@type"] === "Recipe" ? "article" : "website");
  result = setMeta(result, "property", "og:title", title);
  result = setMeta(result, "property", "og:description", description);
  result = setMeta(result, "property", "og:url", url);
  result = setMeta(result, "property", "og:image", image || "https://images.unsplash.com/photo-1547592180-85f173990554?fit=crop&crop=entropy&w=1200&h=630&q=85&fm=jpg");
  result = setMeta(result, "property", "og:image:alt", title);
  result = setMeta(result, "name", "twitter:title", title);
  result = setMeta(result, "name", "twitter:description", description);
  result = setMeta(result, "name", "twitter:image", image || "https://images.unsplash.com/photo-1547592180-85f173990554?fit=crop&crop=entropy&w=1200&h=630&q=85&fm=jpg");
  result = setMeta(result, "name", "twitter:image:alt", title);

  if (/<link\s+rel=["']canonical["'][^>]*>/i.test(result)) {
    result = result.replace(/<link\s+rel=["']canonical["'][^>]*>/i, `<link rel="canonical" href="${xmlEscape(url)}" />`);
  } else {
    result = result.replace("</head>", `    <link rel="canonical" href="${xmlEscape(url)}" />\n  </head>`);
  }
  if (structuredData) result = result.replace("</head>", `    <script type="application/ld+json" data-prerender-recipe="true">${safeJson(structuredData)}</script>\n  </head>`);
  return result;
}

function imageUrl(image) {
  if (!image) return undefined;
  if (/^https?:\/\//i.test(image)) return image;
  return `https://images.unsplash.com/${image}?auto=format&fit=crop&w=1200&q=85`;
}

function recipeStructuredData(recipe, canonical) {
  const ingredients = (recipe.ingredients || []).map((ingredient) => typeof ingredient === "string"
    ? ingredient
    : [ingredient.name, ingredient.amount].filter(Boolean).join(" — "));
  const steps = (recipe.steps || []).map((step) => typeof step === "string" ? step : step.instructions).filter(Boolean);
  if (ingredients.length < 2 || steps.length < 2) return undefined;
  const category = recipe.category?.name || recipe.category || "Домашня кухня";
  const duration = recipe.cookingTime ?? recipe.time;
  return {
    "@context": "https://schema.org",
    "@type": "Recipe",
    name: recipe.name,
    image: imageUrl(recipe.image) ? [imageUrl(recipe.image)] : undefined,
    author: recipe.author?.name ? { "@type": "Person", name: recipe.author.name } : { "@type": "Organization", name: "FoodUA" },
    description: recipe.description,
    datePublished: recipe.createdAt ? new Date(recipe.createdAt).toISOString() : undefined,
    recipeCategory: category,
    recipeYield: String(recipe.servings || 2),
    ...(duration ? { totalTime: `PT${duration}M` } : {}),
    recipeIngredient: ingredients,
    recipeInstructions: steps.map((text) => ({ "@type": "HowToStep", text })),
    ...(Number.isFinite(recipe.prepTime) ? { prepTime: `PT${recipe.prepTime}M` } : {}),
    ...(Number.isFinite(recipe.cookTime) ? { cookTime: `PT${recipe.cookTime}M` } : {}),
    ...(recipe.calories != null ? { nutrition: { "@type": "NutritionInformation", calories: `${recipe.calories} kcal` } } : {}),
    ...(recipe.reviewsCount > 0 && recipe.rating > 0 ? { aggregateRating: { "@type": "AggregateRating", ratingValue: recipe.rating, ratingCount: recipe.reviewsCount } } : {}),
    url: canonical,
  };
}

async function writeRoute(baseHtml, route, meta) {
  const folder = path.join(dist, route.replace(/^\/+|\/+$/g, ""));
  await mkdir(folder, { recursive: true });
  await writeFile(path.join(folder, "index.html"), withMeta(baseHtml, { ...meta, url: new URL(route, `${siteUrl}/`).href }));
}

const baseDocument = await readFile(path.join(dist, "index.html"), "utf8");
const homeTitle = "FoodUA — домашні рецепти на кожен день";
const homeDescription = "Знаходь прості домашні рецепти українською: сніданки, салати, супи й десерти з фото та покроковими інструкціями.";
const baseHtml = withMeta(baseDocument, { title: homeTitle, description: homeDescription, url: new URL("/", `${siteUrl}/`).href });
await writeFile(path.join(dist, "index.html"), baseHtml);
const recipes = await loadPublishedRecipes();
const recipeRoutes = recipes.map((recipe) => ({ route: `/recipes/${recipe.slug || toSlug(recipe.name)}`, recipe })).filter(({ route }) => route !== "/recipes/");
const staticRoutes = [
  ["/gallery", "Галерея результатів | FoodUA", "Фото страв, які користувачі FoodUA приготували за рецептами, з відгуками та оцінками."],
  ["/recipes", "Усі рецепти: пошук страв на FoodUA", "Переглядай домашні рецепти, шукай страви за назвою, категорією, часом приготування та складністю."],
  ["/recipes/salaty", "Салати: домашні рецепти | FoodUA", "Добірка домашніх салатів з фото та покроковим приготуванням."],
  ["/recipes/deserty", "Десерти: домашні рецепти | FoodUA", "Добірка домашніх десертів з фото та покроковим приготуванням."],
  ["/recipes/supy", "Супи: домашні рецепти | FoodUA", "Добірка домашніх супів з фото та покроковим приготуванням."],
  ["/recipes/sushi", "Суші: домашні рецепти | FoodUA", "Добірка домашніх суші та ролів з фото й покроковим приготуванням."],
  ["/about", "Про FoodUA | Домашні рецепти та кулінарна спільнота", "Дізнайся про FoodUA — кулінарну спільноту з домашніми рецептами."],
  ["/privacy", "Політика конфіденційності | FoodUA", "Як FoodUA збирає, використовує та зберігає дані користувачів."],
  ["/contact", "Контакти | FoodUA", "Напишіть команді FoodUA з питаннями, пропозиціями або повідомленням про помилку."],
];
const privateRoutes = [
  ["/admin", "Адмін-панель | FoodUA", "Керування FoodUA."],
  ["/profile", "Профіль користувача | FoodUA", "Твої збережені рецепти, відгуки й оцінки на FoodUA."],
  ["/login", "Вхід | FoodUA", "Увійди до кулінарної спільноти FoodUA."],
  ["/register", "Реєстрація | FoodUA", "Створи акаунт FoodUA, щоб зберігати рецепти та ділитися враженнями."],
  ["/submit-recipe", "Подати власний рецепт | FoodUA", "Поділися сімейним рецептом із кулінарною спільнотою FoodUA."],
];

await Promise.all([
  ...staticRoutes.map(([route, title, description]) => writeRoute(baseHtml, route, { title, description })),
  ...privateRoutes.map(([route, title, description]) => writeRoute(baseHtml, route, { title, description, noIndex: true })),
  ...recipeRoutes.map(({ route, recipe }) => {
    const canonical = new URL(route, `${siteUrl}/`).href;
    const title = `${recipe.name}: рецепт з фото та покроковим приготуванням | FoodUA`;
    const description = `${recipe.description} Інгредієнти, час приготування та покроковий рецепт ${recipe.name} на FoodUA.`;
    return writeRoute(baseHtml, route, { title, description, image: imageUrl(recipe.image), structuredData: recipeStructuredData(recipe, canonical) });
  }),
]);

console.info(`SEO HTML generated for ${1 + staticRoutes.length + recipeRoutes.length + privateRoutes.length} routes on ${siteUrl}.`);

import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadEnv } from "vite";
import seedRecipes from "../src/data/recipes.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const env = { ...loadEnv("production", root, ""), ...process.env };
const configuredSiteUrl = env.VITE_SITE_URL?.trim();
const vercelDomain = env.VERCEL_PROJECT_PRODUCTION_URL || env.VERCEL_URL;
const isPlaceholderSiteUrl = !configuredSiteUrl || /your-domain\.com|foodua\.example/i.test(configuredSiteUrl);
const siteUrl = (isPlaceholderSiteUrl
  ? vercelDomain
    ? `https://${vercelDomain.replace(/^https?:\/\//, "")}`
    : env.VERCEL === "1" || env.VERCEL_ENV
      ? (() => { throw new Error("Set VITE_SITE_URL or configure Vercel's production domain before building SEO files."); })()
      : "http://localhost:5173"
  : configuredSiteUrl).replace(/\/+$/, "");
const parsedSiteUrl = new URL(siteUrl);
if (!["http:", "https:"].includes(parsedSiteUrl.protocol) || ((env.VERCEL === "1" || env.VERCEL_ENV) && parsedSiteUrl.protocol !== "https:")) {
  throw new Error("VITE_SITE_URL must be an absolute HTTPS URL for production.");
}
const apiUrl = (env.VITE_API_URL || "http://localhost:5050/api").replace(/\/+$/, "");
const transliteration = { а: "a", б: "b", в: "v", г: "h", ґ: "g", д: "d", е: "e", є: "ye", ж: "zh", з: "z", и: "y", і: "i", ї: "yi", й: "i", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "kh", ц: "ts", ч: "ch", ш: "sh", щ: "shch", ю: "yu", я: "ya", ь: "", ъ: "", ы: "y", э: "e", ё: "yo" };
const toSlug = (value) => value.toLocaleLowerCase("uk").split("").map((character) => transliteration[character] ?? character).join("").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

let recipeSlugs = seedRecipes.map((recipe) => recipe.slug || toSlug(recipe.name));
try {
  const response = await fetch(`${apiUrl}/recipes?page=1&limit=50&sort=name`, { signal: AbortSignal.timeout(60000) });
  if (response.ok) {
    const { recipes, pagination } = await response.json();
    recipeSlugs = (recipes || []).map((recipe) => recipe.slug).filter(Boolean);
    const pages = Math.min(pagination?.pages || 1, 50);
    for (let page = 2; page <= pages; page += 1) {
      const pageResponse = await fetch(`${apiUrl}/recipes?page=${page}&limit=50&sort=name`, { signal: AbortSignal.timeout(60000) });
      if (!pageResponse.ok) break;
      const pageData = await pageResponse.json();
      recipeSlugs.push(...(pageData.recipes || []).map((recipe) => recipe.slug).filter(Boolean));
    }
  }
} catch {
  // Keep the sitemap build independent of MongoDB or a running API.
}

const routes = ["/", "/recipes", "/gallery", "/recipes/salaty", "/recipes/deserty", "/recipes/supy", "/recipes/sushi", "/about", "/privacy", "/contact", ...new Set(recipeSlugs.map((slug) => `/recipes/${slug}`))];
const xmlEscape = (value) => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${routes.map((route) => `  <url><loc>${xmlEscape(`${siteUrl}${route}`)}</loc></url>`).join("\n")}\n</urlset>\n`;
const robots = `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /profile\nSitemap: ${siteUrl}/sitemap.xml\n`;

await mkdir(path.join(root, "public"), { recursive: true });
await Promise.all([
  writeFile(path.join(root, "public", "sitemap.xml"), sitemap),
  writeFile(path.join(root, "public", "robots.txt"), robots),
]);
console.info(`SEO files generated for ${siteUrl} (${routes.length} URLs).`);

import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadEnv } from "vite";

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
const routes = ["/"];
const xmlEscape = (value) => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${routes.map((route) => `  <url><loc>${xmlEscape(`${siteUrl}${route}`)}</loc></url>`).join("\n")}\n</urlset>\n`;
const robots = `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /profile\nSitemap: ${siteUrl}/sitemap.xml\n`;

await mkdir(path.join(root, "public"), { recursive: true });
await Promise.all([
  writeFile(path.join(root, "public", "sitemap.xml"), sitemap),
  writeFile(path.join(root, "public", "robots.txt"), robots),
]);
console.info(`SEO files generated for ${siteUrl} (${routes.length} URLs).`);

import { useEffect } from "react";

const defaultShareImage = "https://images.unsplash.com/photo-1547592180-85f173990554?fit=crop&crop=entropy&w=1200&h=630&q=85&fm=jpg";

function setMeta(attribute, key, content) {
  let element = document.head.querySelector(`meta[${attribute}="${key}"]`);
  if (!element) {
    element = document.createElement("meta");
    element.setAttribute(attribute, key);
    document.head.append(element);
  }
  element.setAttribute("content", content);
}

export function useSeo({ title, description, path, image, noIndex = false }) {
  useEffect(() => {
    document.title = title;
    setMeta("name", "description", description);
    setMeta("name", "robots", noIndex ? "noindex, nofollow" : "index, follow");
    setMeta("property", "og:type", "website");
    setMeta("property", "og:title", title);
    setMeta("property", "og:description", description);
    const shareImage = image || defaultShareImage;
    setMeta("property", "og:image", shareImage);
    setMeta("property", "og:image:alt", title);
    setMeta("name", "twitter:card", "summary_large_image");
    setMeta("name", "twitter:title", title);
    setMeta("name", "twitter:description", description);
    setMeta("name", "twitter:image", shareImage);
    setMeta("name", "twitter:image:alt", title);

    const configuredSiteUrl = import.meta.env.VITE_SITE_URL;
    const isPlaceholderSiteUrl = configuredSiteUrl && /your-domain\.com|foodua\.example/i.test(configuredSiteUrl);
    const configuredBase = (configuredSiteUrl && !isPlaceholderSiteUrl ? configuredSiteUrl : window.location.origin).replace(/\/+$/, "");
    const canonicalUrl = new URL(path || window.location.pathname, `${configuredBase}/`).href;
    let canonical = document.head.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement("link");
      canonical.rel = "canonical";
      document.head.append(canonical);
    }
    canonical.href = canonicalUrl;
    setMeta("property", "og:url", canonicalUrl);
  }, [title, description, path, image, noIndex]);
}

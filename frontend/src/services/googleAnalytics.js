const measurementId = import.meta.env.VITE_GOOGLE_ANALYTICS_ID?.trim() || "";
const validMeasurementId = /^G-[A-Z0-9]+$/i.test(measurementId) ? measurementId : "";

export function initializeGoogleAnalytics() {
  if (!validMeasurementId || typeof window === "undefined" || window.gtag) return;

  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag() {
    window.dataLayer.push(arguments);
  };
  window.gtag("js", new Date());
  window.gtag("config", validMeasurementId, { send_page_view: false });

  const script = document.createElement("script");
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(validMeasurementId)}`;
  document.head.append(script);
}

export function trackGooglePageView(pathname) {
  if (!validMeasurementId || typeof window === "undefined" || typeof window.gtag !== "function") return;
  const pageLocation = new URL(pathname, window.location.origin);
  window.gtag("event", "page_view", {
    page_path: `${pageLocation.pathname}${pageLocation.search}`,
    page_location: pageLocation.href,
    page_title: document.title,
  });
}

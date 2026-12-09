# FoodUA Frontend

The FoodUA frontend is a single-page recipe application built with React and Vite. It provides the public recipe catalog, account pages, recipe submission, user profile, and admin interface.

## Technology

- **React 19** and **React DOM** for the UI.
- **React Router 7** for client-side routes.
- **Vite 8** with `@vitejs/plugin-react` for local development and production builds.
- **Axios** for requests to the FoodUA API.
- **CSS** for component and page styling.
- **Oxlint** for linting.

## Requirements

- Node.js **20.19 or later**
- npm
- A running FoodUA backend for API-backed features

## Setup

From this directory:

```sh
npm ci
cp .env.example .env.local
npm run dev
```

Vite prints the local URL when the development server starts (usually `http://localhost:5173`). The API defaults to `http://localhost:5050/api`; start and configure the backend separately. See the repository's [root README](../README.md) and [backend setup guide](../backend/README.md).

## Environment variables

Set these in `.env.local` for local development or in the frontend hosting provider's build environment:

| Variable | Purpose | Default |
| --- | --- | --- |
| `VITE_API_URL` | Base URL for the backend API | `http://localhost:5050/api` |
| `VITE_SITE_URL` | Canonical public site origin used to generate SEO files | No production default; set for deployment |
| `VITE_GOOGLE_SITE_VERIFICATION` | Search Console HTML-tag verification value for a URL-prefix property | Optional |
| `VITE_GOOGLE_ANALYTICS_ID` | GA4 web stream measurement ID (format `G-...`) | Optional; Analytics is disabled when unset |
| `VITE_CONTACT_EMAIL` | Public email shown on the Contact page and used by its mailto form | Defaults to `grek436@gmail.com` |

Vite embeds every `VITE_*` value in browser-accessible assets. These variables are public configuration only. Never put API keys, database credentials, JWT secrets, or other private values in them.

## Routes and features

- `/` — home page
- `/recipes` — searchable and filterable recipe catalog
- `/recipes/salaty`, `/recipes/deserty`, `/recipes/supy` — category pages
- `/recipes/:id` — recipe details
- `/login`, `/register` — account access
- `/profile` — saved recipes and user profile (requires sign-in)
- `/submit-recipe` — submit a recipe for review (requires sign-in)
- `/admin` — administrative tools (requires admin role)
- `/about` — project information
- `/privacy` — privacy and cookie policy
- `/contact` — public contact details and mailto form

The route guard improves navigation and user experience; authorization is enforced by the backend as well. Do not rely on frontend route checks to protect data or operations.

## Project layout

```text
src/
├── components/   # Shared layout, navigation, route guard, and session timeout
├── data/         # Local recipe seed data used by SEO generation
├── hooks/        # Reusable hooks, including page SEO
├── pages/        # Route-level screens and their styles
├── services/     # Axios API clients and session helpers
├── utils/        # Reusable utilities
├── App.jsx       # Route definitions and page-view tracking
└── main.jsx      # React application entry point
public/            # Static assets, icons, robots.txt, and sitemap.xml
scripts/            # SEO file generation before production builds
```

## Scripts

- `npm run dev` — start the Vite development server.
- `npm run lint` — run Oxlint.
- `npm run build` — generate SEO files, then create the production bundle in `dist/`.
- `npm run preview` — serve the production bundle locally for review.

The prebuild SEO script uses `VITE_SITE_URL` for canonical URLs and the sitemap. If no site URL is set during local development, it falls back to `http://localhost:5173`. Production deployments must use the real HTTPS site origin. The script can include recipe slugs returned by the configured API; if the API is unavailable, it falls back to the local seed data.

## Google Search Console and Analytics

For Search Console, create a URL-prefix property for the production site and choose HTML tag verification. Set the value from Google's `content` attribute as `VITE_GOOGLE_SITE_VERIFICATION` in the frontend hosting environment. The Vite build inserts the verification meta tag into the homepage `<head>`; after deployment, complete verification in Search Console. See Google's [site ownership verification guide](https://support.google.com/webmasters/answer/9008080). Domain properties use DNS verification instead.

Submit `https://<your-domain>/sitemap.xml` in Search Console's [Sitemaps report](https://support.google.com/webmasters/answer/7451001). The sitemap is generated before each build using `VITE_SITE_URL` and recipe slugs from the configured API (or local seed data when the API cannot be reached). The generated `robots.txt` references that sitemap.

For GA4, create a web data stream and set its measurement ID (for example, `G-ABC1234567`) as `VITE_GOOGLE_ANALYTICS_ID`. The app sends manual page views when the client-side route changes and skips admin routes. In the GA4 web stream, turn off **Enhanced Measurement → Page changes based on browser history events** to prevent duplicate SPA page views, following Google's [SPA page-view guidance](https://developers.google.com/analytics/devguides/collection/ga4/views?client_type=gtag). Check incoming events in Analytics Realtime or DebugView.

Google Analytics loads only when a valid measurement ID is configured. Measurement IDs and Search Console verification values are public in the built site; do not use these variables for secrets. Add appropriate privacy information and consent controls for the site's audience.

To check indexing, use Search Console's [URL Inspection](https://support.google.com/webmasters/answer/9012289) for specific recipe URLs and its **Pages** report for site-wide status. A live URL test or indexing request does not guarantee that Google will index or show the page.

## Authentication and security

- The frontend sends bearer tokens to the backend for authenticated API calls. The current implementation stores the token and user session in `sessionStorage`, which is scoped to the browser tab session and can be read by JavaScript running on the site.
- Keep dependencies current and prevent cross-site scripting (XSS). Any script executing in the page can access browser storage; never treat `sessionStorage` as a secure secret vault.
- Do not place credentials or authorization secrets in client-side source, static assets, logs, or `VITE_*` variables.
- The backend is the authority for authentication and role checks. Frontend visibility or route guards are not security boundaries.
- Configure the backend's `FRONTEND_URL` with the exact deployed frontend origin. CORS configuration does not replace backend authentication or authorization.
- Use HTTPS for production frontend and API URLs.

## Deployment

Deploy this directory as a Vite static frontend (the repository is configured for Vercel). Set `VITE_API_URL` to the deployed API URL and `VITE_SITE_URL` to the public HTTPS origin before building. The Vercel rewrite in `vercel.json` directs client-side routes to `index.html`. Configure the corresponding origin in the backend's `FRONTEND_URL`.

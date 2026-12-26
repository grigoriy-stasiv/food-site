# FoodUA

FoodUA is a Ukrainian-language cooking community for discovering recipes and sharing cooking results. Visitors can browse the catalog and community gallery. Registered users can save recipes, submit their own recipes, and share reviews with photos. Administrators moderate submissions and reviews from the admin dashboard.

## Technology stack

### Frontend
- **React 19** — component-based user interface.
- **React Router 7** — client-side routing.
- **Vite 8** and **@vitejs/plugin-react** — development server with HMR and production builds.
- **Axios** — HTTP client for API requests.
- **CSS** — page and component styling.
- **Oxlint** — frontend linting.

### Backend
- **Node.js 20.19+** with ES modules — runtime.
- **Express 5** — REST API.
- **MongoDB** and **Mongoose 9** — database, schemas, and queries.
- **jsonwebtoken** — HS256 JWT authentication.
- **bcryptjs** — password hashing.
- **Multer** — image upload parsing into process memory.
- **Cloudinary** — uploaded image storage.
- **Helmet**, **CORS**, and **express-rate-limit** — security headers, allowed-origin control, and request throttling.
- **dotenv** — environment variable loading.

### Deployment and SEO
- **Render** — backend configuration in `render.yaml`, with a health check at `/api/health`.
- **Vercel** — frontend hosting; `frontend/vercel.json` rewrites client-side routes to `index.html`.
- `frontend/scripts/generate-seo-files.mjs` prepares SEO files before builds. `frontend/public` contains `robots.txt` and `sitemap.xml`.

## Project structure

```text
.
├── frontend/                 # React app, Vite, styles, and SEO
│   ├── src/
│   │   ├── components/       # Shared components and route guards
│   │   ├── hooks/            # React hooks, including SEO
│   │   ├── pages/            # Site and admin pages
│   │   ├── services/         # API clients and requests
│   │   └── utils/            # Helpers
│   └── scripts/
├── backend/                  # Express API
│   └── src/
│       ├── config/           # MongoDB and Cloudinary
│       ├── controllers/      # Request handling
│       ├── middleware/       # Authentication, security, and uploads
│       ├── models/           # Mongoose models
│       ├── routes/           # API routes
│       └── scripts/          # Seed and admin utilities
└── render.yaml               # Render configuration
```

The frontend and backend have separate `package.json` files, lockfiles, and environment configuration. The API is organized into routes, controllers, models, and middleware.

## Features and data models

- Recipe catalog with search, category, cooking-time and difficulty filters, and sorting.
- Recipe details, saved recipes, reviews, and user reactions.
- Dedicated category pages, including Sushi at `/recipes/sushi`.
- Registration, login, user profiles, and recipe submissions for moderation.
- Community results gallery at `/gallery`, featuring approved reviews with photos, ratings, authors, and links to recipes.
- Admin tools for recipes, categories, users, reviews, submissions, and analytics.
- Public About, Privacy Policy, and Contact pages linked from the footer.
- Image uploads to Cloudinary.
- Page-view tracking and daily analytics aggregates.
- Optional Telegram notifications for new accounts, reviews awaiting moderation, and recipe submissions.

Mongoose models: **Recipe**, **Category**, **User**, **Review**, **RecipeSubmission**, **RecipeReaction**, **AnalyticsDaily**, and **AdminNotificationState**. They represent the catalog, accounts, moderation, reactions, analytics, and admin notification state.

### Sharing a cooking result

Sign in and open **Gallery** to add a photo. Choose a recipe, select a photo up to 8 MB, and enter a rating and comment. The submission uses the existing review moderation workflow. Only approved reviews with photos appear in the gallery. If you already reviewed the recipe, the form asks you to confirm updating your existing review. The updated review goes back to moderation.

Photos are uploaded to Cloudinary. MongoDB stores the image URL alongside the review. Gallery results are paginated, and each card links to the corresponding recipe.

## Local development

Requirements: Node.js **20.19 or later**, npm, and a MongoDB database (local or Atlas).

1. Configure the API:

```sh
cd backend
npm ci
cp .env.example .env
```

Set the MongoDB URI, JWT secret, frontend origin, and (for image uploads) Cloudinary credentials in `backend/.env`. Never commit real secrets.

2. Start the API:

```sh
npm run dev
```

The example environment sets the port to `5050`. Without `PORT`, the server uses `5000`. With the example configuration, the health check is `http://localhost:5050/api/health`.

3. In another terminal, configure and start the frontend:

```sh
cd frontend
npm ci
cp .env.example .env.local
npm run dev
```

The API base URL defaults to `http://localhost:5050/api`; override it with `VITE_API_URL`. Vite typically serves the app at `http://localhost:5173`.

### Commands

In `backend`:
- `npm start` — start the API.
- `npm run seed` — add or update initial recipes by slug.
- `npm run import:popular` — import the curated popular recipe set when the script's catalog checks pass.
- `npm run import:sushi` — add 15 sushi recipes to the existing Sushi category. The script stops if target recipes or image URLs already exist. This import has already been run against the FoodUA database.
- `npm run refresh:popular-images` — update images for the curated popular recipes.
- `npm run promote-admin -- user@example.com` — grant admin role to a registered user.
- `npm run reset-admin-password` — interactively reset an admin password.

In `frontend`:
- `npm run build` — prepare SEO files and create a production build in `dist/`.
- `npm run preview` — preview the production build locally.
- `npm run lint` — run Oxlint.

## API overview

Main routes use the `/api` prefix:

- `/health` — server and database status.
- `/auth` — registration, login, and current-user details.
- `/recipes`, `/categories` — catalog and categories.
- `/reviews` — submit reviews and manage moderation.
- `/reviews/gallery?page=1&limit=12` — public, paginated gallery of approved reviews with photos. The limit is capped at 24.
- `/recipe-submissions`, `/admin/recipe-submissions` — user submissions and admin review.
- `/uploads/images` — image uploads.
- `/analytics` — page views and reports.
- `/users`, `/admin/notifications` — admin data.

Protected requests use `Authorization: Bearer <token>`. See `backend/src/routes/` and the corresponding controllers for exact methods, parameters, and access rules.

## Site pages

| Path | Page |
| --- | --- |
| `/` | Home and recipe discovery |
| `/recipes` | Searchable recipe catalog |
| `/recipes/:slug` | Recipe details, ingredients, instructions, and reviews |
| `/recipes/sushi` | Sushi category |
| `/gallery` | Community photos and result submissions |
| `/register`, `/login` | Account access |
| `/profile` | User profile and saved recipes |
| `/submit-recipe` | Submit a recipe for moderation |
| `/admin` | Administration and moderation |

## Environment variables

Backend (`backend/.env`):
- `PORT` — server port (defaults to 5050).
- `MONGODB_URI` — MongoDB connection string.
- `FRONTEND_URL` — comma-separated allowed origins, without trailing slashes.
- `JWT_SECRET` — random secret of at least 32 characters.
- `TRUST_PROXY_HOPS` — exact number of trusted proxy hops.
- `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` — Cloudinary credentials.
- `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` — optional Telegram admin notifications; configured on the backend only.
- `NODE_ENV` — runtime environment; production requires HTTPS origins.

Frontend (`frontend/.env.local`):
- `VITE_API_URL` — API base URL.
- `VITE_SITE_URL` — canonical site origin used by SEO logic.
- `VITE_GOOGLE_SITE_VERIFICATION` — optional Search Console HTML verification value.
- `VITE_GOOGLE_ANALYTICS_ID` — optional GA4 measurement ID.
- `VITE_CONTACT_EMAIL` — public contact address (defaults to `grek436@gmail.com`).

Values prefixed with `VITE_` are included in the browser build. Never put passwords, private keys, or server-side secrets in them.

## Security

- Helmet sets HTTP security headers, and Express disables `X-Powered-By`.
- CORS accepts only exact origins configured in `FRONTEND_URL`. CORS is not authentication; protected endpoints still require a valid bearer token.
- JWTs use HS256 and expire after seven days. For protected routes, the API loads the current user and role from MongoDB; the role claim in a token is not the authorization source. Registration always creates a regular user.
- Passwords are hashed with bcryptjs (cost 12) and are not returned by API user queries.
- Rate limits include 300 API requests per IP per 15 minutes, 10 login attempts per 15 minutes, 5 registrations per hour, 20 uploads per 15 minutes, and 5 recipe submissions per hour. The limiter store is in process memory; use a shared store such as Redis when running multiple instances.
- JSON request bodies are limited to 1 MB. Image uploads are limited to one file of 8 MB and accept JPEG, PNG, WebP, GIF, and AVIF MIME types.
- Request processing rejects keys containing MongoDB operators or dots, as well as prototype-related keys. Search input is escaped, and MongoDB filters are built from allowed fields.
- Keep secrets in local environment files or your hosting provider's secret settings. The repository ignores `.env` files while allowing `.env.example`. Do not put backend secrets in `VITE_*` variables. Restrict database credentials to the required database and trusted network origins.
- Telegram credentials are server-side only. If either Telegram variable is unset, notifications are disabled; Telegram delivery errors do not interrupt website requests.

See [backend/README.md](backend/README.md) for MongoDB Atlas setup and additional operational security guidance.

## Deployment

- **API on Render:** the service root is `backend`; it runs `npm ci`, starts with `npm start`, and checks `/api/health`. Configure MongoDB URI, frontend origin, and Cloudinary credentials in Render. To enable Telegram notifications, also set `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID`. The deployment configuration generates the JWT secret.
- **Frontend on Vercel:** deploy the `frontend` directory and set `VITE_API_URL` and `VITE_SITE_URL`. The rewrite in `frontend/vercel.json` supports React Router routes.
- Add the exact HTTPS frontend origin to the API's `FRONTEND_URL` in production.

## Google Search and Analytics

The frontend build generates `/sitemap.xml` and `/robots.txt` from `VITE_SITE_URL` and the configured API. Set `VITE_SITE_URL` to the canonical production HTTPS origin and `VITE_API_URL` to the deployed API in Vercel so the sitemap uses the live recipe catalog.

To connect Google Search Console:

1. Add the production URL-prefix property matching `VITE_SITE_URL`.
2. Choose HTML tag verification and copy its verification value to Vercel's `VITE_GOOGLE_SITE_VERIFICATION` variable.
3. Deploy the frontend and complete verification in Search Console.
4. Submit `https://<your-domain>/sitemap.xml` in the Search Console Sitemaps report. The sitemap is also referenced by `/robots.txt`.
5. Use [URL Inspection](https://support.google.com/webmasters/answer/9012289) for individual pages and the Pages report to monitor indexing. A successful live test or indexing request does not guarantee inclusion in Google Search.

See Google's guides for [site ownership verification](https://support.google.com/webmasters/answer/9008080) and the [Sitemaps report](https://support.google.com/webmasters/answer/7451001). Domain properties require DNS verification instead of the HTML meta tag. The Google verification value is public site metadata, not a secret.

For Google Analytics 4, create a web data stream and set its `G-...` measurement ID as `VITE_GOOGLE_ANALYTICS_ID` in the frontend's production build environment. The app sends one manual `page_view` for each non-admin client-side route. To avoid duplicate page views, disable the data stream's Enhanced Measurement option for page changes based on browser history, as described in Google's [SPA page-view guidance](https://developers.google.com/analytics/devguides/collection/ga4/views?client_type=gtag). Analytics is disabled when no valid measurement ID is configured. Disclose analytics in the site's privacy information and provide any consent controls required for your audience.

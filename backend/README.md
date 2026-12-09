# FoodUA API

## Configure MongoDB Atlas

1. In Atlas, create a database user with `readWrite` access to the `foodua` database.
2. Under **Network Access**, allow the IP address of the machine that will run the API.
3. Open your cluster, choose **Connect → Drivers → Node.js**, and copy the connection string.
4. Save it in `backend/.env`, replacing the username, password, and cluster host:

```env
PORT=5050
MONGODB_URI=mongodb+srv://<db_username>:<db_password>@<cluster-host>/foodua?retryWrites=true&w=majority
FRONTEND_URL=http://localhost:5173
JWT_SECRET=<random-secret-at-least-32-characters>
TRUST_PROXY_HOPS=0
TELEGRAM_BOT_TOKEN=
TELEGRAM_CHAT_ID=
```

Generate a random `JWT_SECRET` of at least 32 characters, for example with `openssl rand -base64 48`. Keep `TRUST_PROXY_HOPS=0` when the API is directly exposed. If it is behind a reverse proxy, set the exact number of trusted proxy hops; do not use `true` or an arbitrary value.

If the database password contains special characters, URL-encode it before placing it in the connection string. Do not commit `.env` or share the connection string in messages.

For image uploads, copy the Cloud name, API Key, and API Secret from **Cloudinary Console → Settings → API Keys** into `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` in `backend/.env`. Keep these values only in your local environment file or the hosting provider's secret settings. The `.env.example` file contains placeholders.

### Optional Telegram admin notifications

The API can send Telegram messages when a new user registers, a review is submitted for moderation, or a recipe submission is created. To enable them:

1. Create a bot with Telegram's [@BotFather](https://t.me/BotFather) and keep its token private.
2. Open a chat with the bot and send `/start`. For a group destination, add the bot to the group and send a message there.
3. Obtain the destination chat ID using a trusted Telegram Bot API client. Telegram's [Bot API](https://core.telegram.org/bots/api) `getUpdates` response includes the chat ID for incoming messages.
4. Set `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID` in `backend/.env`. For production, store both as backend hosting secrets.

These settings are optional. If either value is missing, Telegram notifications remain disabled. A Telegram delivery failure is logged by the API and does not fail the website operation. Never put the bot token in frontend code, a `VITE_*` variable, or a public repository.

## Run the API

From the repository root, install the locked dependencies and seed the recipe catalog:

```sh
cd backend
npm ci
npm run seed
```

The seed script inserts new recipes and updates existing ones by `slug`; it does not delete other records.

Start the API:

```sh
npm run dev
```

Use `npm start` to run the server without a file watcher.

## API routes

- `GET /api/health`
- `GET /api/recipes?page=1&limit=12&search=borshch&category=supy&maxCookingTime=30&difficulty=Easy&sort=newest`
- `GET /api/recipes/:id` — accepts a MongoDB `_id` or a `slug`, and returns the recipe and reviews.
- `POST /api/recipes`
- `PUT /api/recipes/:id`
- `DELETE /api/recipes/:id`
- `GET /api/categories`
- `POST /api/uploads/images` — accepts the multipart field `image`; admin only; returns the Cloudinary `secure_url`.
- `POST /api/categories`, `PUT /api/categories/:id`, `DELETE /api/categories/:id` — admin only.
- `GET /api/users` — admin only; password hashes are never returned.
- `GET /api/reviews`, `PATCH /api/reviews/:id/status`, `DELETE /api/reviews/:id` — admin only.
- `POST /api/auth/register`
- `POST /api/auth/login`
- `GET /api/auth/me` — requires `Authorization: Bearer <token>`.
- `POST /api/reviews` — an authenticated user submits a review for moderation (`recipe`, `rating`, `comment`).

The recipe list can be filtered by name (`search`), category, maximum cooking time (`maxCookingTime`), and difficulty. Recipe creation and updates accept the fields defined by the `Recipe` model. For `category`, pass either the category slug or MongoDB `_id`. Supported catalog sort values are `newest`, `popular`, `quickest`, and `name`.

Registration always creates a user with the `user` role. Only admins can create, update, or delete recipes. To promote an administrator, first register the account through the site, then run this command from the `backend` directory:

```sh
npm run promote-admin -- user@example.com
```

The promoted user must sign out and sign in again.

The site's admin route is `/admin`. A category containing recipes cannot be deleted until those recipes have been moved or deleted. Reviews have `pending`, `approved`, and `rejected` statuses; only approved reviews appear on recipe pages.

Admin recipe and category forms upload selected images to Cloudinary and store only the returned `secure_url` in MongoDB. The maximum upload size is 8 MB. Allowed MIME types are JPEG, PNG, WebP, GIF, and AVIF. Configure Cloudinary credentials before enabling uploads.

The frontend uses `http://localhost:5050/api` by default. Override the API URL with `VITE_API_URL` in `frontend/.env.local`.

## Security

- Helmet sets standard HTTP security headers, and `X-Powered-By` is disabled.
- CORS accepts only exact origins listed in `FRONTEND_URL`. CORS is not authentication: protected routes separately require a bearer JWT and the appropriate role.
- In production, use HTTPS origins in `FRONTEND_URL`, without paths or trailing slashes. HTTP localhost origins are allowed for local development.
- JWTs are signed with HS256 and expire after seven days. Protected API requests load the user's current role from MongoDB; the token's role claim is not used as the authorization source. Passwords are hashed with `bcryptjs` at cost 12 and are never returned by the API.
- Rate limits are 300 API requests per IP per 15 minutes, 10 login attempts per 15 minutes, 5 registrations per hour, and 20 uploads per 15 minutes. Counters are stored in process memory. Use a shared store such as Redis when running multiple instances or scaling horizontally.
- JSON request bodies are limited to 1 MB and image files to 8 MB. Uploads accept one file and allowlist JPEG, PNG, WebP, GIF, and AVIF MIME types.
- Request processing rejects keys containing `$`, dots, or prototype-related names. MongoDB filters are built from an allowlist of fields, and search text is escaped before being used in a regular expression.
- The root `.gitignore` excludes `backend/.env` and local `.env` files while allowing `.env.example`. Never expose connection strings or secrets in client-side `VITE_*` variables. On shared machines, restrict access to `backend/.env` (for example, `chmod 600 backend/.env`).
- In MongoDB Atlas, use a dedicated database user with only the permissions required for `foodua`, and restrict its network access to trusted IP addresses.

## Data models

- `Recipe`: `name`, `slug`, `description`, `image`, a reference to `Category`, `ingredients`, `steps`, `cookingTime`, `servings`, `difficulty`, `calories`, `rating`, `reviewsCount`, `createdAt`, and `updatedAt`.
- `User`: name, unique email, `passwordHash` (excluded from query results by default), role, and timestamps.
- `Review`: references to a recipe and user, rating, comment, and timestamps. A user can leave one review per recipe.
- `Category`: name, unique `slug`, description, image, and timestamps. Recipes store a reference to their category.

The seed script does not create user accounts or reviews. Newly seeded recipes start with `rating: 0` and `reviewsCount: 0`.

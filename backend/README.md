# FoodUA API

## Підключення MongoDB Atlas

1. У Atlas створи database user із доступом `readWrite` до бази `foodua`.
2. У **Network Access** додай IP-адресу комп’ютера, з якого запускатиметься сервер.
3. Відкрий кластер → **Connect** → **Drivers** → **Node.js** та скопіюй connection string.
4. Запиши його в `backend/.env`, замінивши логін, пароль і адресу кластера:

```env
PORT=5050
MONGODB_URI=mongodb+srv://<db_username>:<db_password>@<cluster-host>/foodua?retryWrites=true&w=majority
FRONTEND_URL=http://localhost:5173
JWT_SECRET=<random-secret-at-least-32-characters>
TRUST_PROXY_HOPS=0
```

Згенеруй `JWT_SECRET` випадковим значенням щонайменше 32 символи, наприклад `openssl rand -base64 48`. `TRUST_PROXY_HOPS` залишай `0`, якщо API доступне напряму. Якщо API стоїть за reverse proxy, задай точну кількість довірених proxy hops; не використовуй `true` або довільне число.

Якщо пароль містить спеціальні символи, URL-кодуй його перед вставленням у URI. Не додавай `.env` до git і не передавай connection string у повідомленнях.

Для зображень у **Cloudinary Console → Settings → API Keys** скопіюй Cloud name, API Key і API Secret у `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` та `CLOUDINARY_API_SECRET` у `backend/.env`. Значення зберігай лише локально в `.env`; `.env.example` містить безпечні заглушки.

## Запуск

Уперше встанови залежності та завантаж рецепти:

```sh
npm install
npm run seed
```

Імпорт додає нові рецепти й оновлює наявні за `slug`; інші записи не видаляються.

Запусти API:

```sh
npm run dev
```

Якщо потрібно запустити сервер без file watcher, використовуй `npm start`.

API-адреси:

- `GET /api/health`
- `GET /api/recipes?page=1&limit=12&search=борщ&category=supy&maxCookingTime=30&difficulty=Легка&sort=newest`
- `GET /api/recipes/:id` — приймає MongoDB `_id` або `slug` і повертає рецепт та відгуки.
- `POST /api/recipes`
- `PUT /api/recipes/:id`
- `DELETE /api/recipes/:id`
- `GET /api/categories`
- `POST /api/uploads/images` — multipart-поле `image`, лише для admin; повертає Cloudinary `secure_url`.
- `POST /api/categories`, `PUT /api/categories/:id`, `DELETE /api/categories/:id` — admin only.
- `GET /api/users` — admin only; password hashes are never returned.
- `GET /api/reviews`, `PATCH /api/reviews/:id/status`, `DELETE /api/reviews/:id` — admin only.
- `POST /api/auth/register`
- `POST /api/auth/login`
- `GET /api/auth/me` — потребує `Authorization: Bearer <token>`.
- `POST /api/reviews` — авторизований користувач надсилає відгук на модерацію (`recipe`, `rating`, `comment`).

Список фільтрується одночасно за назвою (`search`), категорією, максимальною тривалістю (`maxCookingTime`) і складністю (`difficulty`). Створення й оновлення рецепта очікують поля моделі `Recipe`; для `category` передавай slug категорії або її MongoDB `_id`. Сортування каталогу: `newest`, `popular`, `quickest`, `name`.

Реєстрація завжди створює користувача з роллю `user`. Тільки `admin` може створювати, оновлювати й видаляти рецепти. Щоб призначити адміністратора, спочатку зареєструй його через сайт, потім виконай `npm run promote-admin -- user@example.com` у `backend`. Після цього користувач має вийти й увійти знову.

Адмін-маршрут сайту: `/admin`. Категорію з рецептами видалити не можна, доки рецепти з неї не буде перенесено або видалено. Відгуки мають стани `pending`, `approved`, `rejected`; на сторінці рецепта показуються лише схвалені відгуки.

Адмін-форми рецептів і категорій завантажують вибране фото на Cloudinary та зберігають у MongoDB лише `secure_url`. Максимальний розмір файлу — 8 МБ; підтримуються JPEG, PNG, WebP, GIF і AVIF. Для нових завантажень спершу налаштуй Cloudinary credentials у `.env`.

Frontend використовує `http://localhost:5050/api` за замовчуванням. За потреби перевизнач адресу змінною `VITE_API_URL` у `frontend/.env.local`.

## Безпека

- `helmet` додає стандартні HTTP security headers; `X-Powered-By` вимкнено.
- CORS приймає лише точні origin-и з `FRONTEND_URL`. CORS не замінює авторизацію: закриті маршрути окремо вимагають Bearer JWT і роль `admin`.
- У production вкажи для `FRONTEND_URL` лише HTTPS origin-и, без шляхів і кінцевого `/`; локально дозволено HTTP localhost.
- JWT підписується `HS256`, дійсний 7 днів і перевіряється з актуальною роллю користувача з MongoDB. Паролі хешуються `bcryptjs` із cost 12; пароль ніколи не повертається API.
- Загальне обмеження — 300 запитів за 15 хвилин з IP; вхід — 10 за 15 хвилин; реєстрація — 5 за годину; завантаження — 20 за 15 хвилин. Лімітери зберігають лічильники в пам’яті процесу: при кількох інстансах або горизонтальному масштабуванні підключи спільне сховище, наприклад Redis.
- JSON body обмежено 1 МБ, файл зображення — 8 МБ. Небезпечні ключі з `$`, крапкою та prototype-іменами відхиляються; фільтри MongoDB будуються з whitelist полів, а текст пошуку екранується перед regex.
- Admin API перевіряє роль із бази даних на кожному запиті; роль із JWT не є джерелом авторизації. Реєстрація завжди створює `user`.
- `backend/.env` і локальні `.env` файли ігноруються через кореневий `.gitignore`. Не передавай connection string чи секрети в клієнтський `VITE_*` env. У багатокористувацькому середовищі обмеж доступ до `backend/.env` правами власника (`chmod 600 backend/.env`).
- У MongoDB Atlas використовуй окремого database user із мінімальними правами лише на базу `foodua` та обмежений список IP-адрес.

## Моделі даних

- `Recipe`: `name`, `slug`, `description`, `image`, посилання на `Category`, `ingredients`, `steps`, `cookingTime`, `servings`, `difficulty`, `calories`, `rating`, `reviewsCount`, `createdAt`, `updatedAt`.
- `User`: ім’я, унікальна електронна пошта, `passwordHash` (не повертається запитами за замовчуванням), роль і часові мітки.
- `Review`: посилання на рецепт і користувача, оцінка, коментар і часові мітки. Один користувач може залишити один відгук на рецепт.
- `Category`: назва, унікальний `slug`, опис, зображення та часові мітки. У рецепті зберігається посилання на категорію.

Seed-імпорт поки не створює облікові записи чи відгуки. Нові рецепти починаються з `rating: 0` і `reviewsCount: 0`.

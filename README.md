# JobFeed

Утилітарний агрегатор, розумна стрічка та Bento-трекер IT-вакансій (**Djinni**, **DOU**, **Happy Monday**, **LinkedIn**) із динамічним скорингом під профіль кандидата, щитами якості, анонімними просторами без реєстрації та автоматичним фоновим парсингом 24/7 на **Cloudflare Workers**.

---

## Основні можливості

- **Мультиджерельний автозбір 24/7:**
  - Погодинний Cron-тригер із гнучким інтервалом і захистом від rate-limit (`sync_interval_minutes`, `cooldown_until`) для кожного джерела: **Djinni** (HTML), **DOU** (RSS через `rss2json` або прямий `/ingest`), **Happy Monday** (HTML + дотягування повного опису), **LinkedIn** (через JSearch API + pacing-затримки в черзі).
  - Автоматична гігієна бази в Cron: очищення застарілих сирітських вакансій (`> 45 днів`, без втрати збережених станів користувачів) та старих логів `scrape_runs` (`> 7 днів`).
- **Трирівнева дедуплікація та крос-джерельне обʼєднання:**
  - *Рівень 1:* Cloudflare KV (`{source}:{externalId}`, TTL 30 днів).
  - *Рівень 2:* `UNIQUE(source, external_id)` у Cloudflare D1.
  - *Рівень 3:* Склеювання однакових вакансій із різних платформ в одну картку (`duplicateSources`) з атомарним скіпом і відкатом усіх повʼязаних дублікатів.
- **Розумна стрічка («Inbox Zero») та миттєвий Skip:**
  - 3-рівневе ранжування: свіжі активні (`≤ 7 днів`) зверху → старіші активні посередині → вже опрацьовані (`applied` / `interview` / `offer` / `rejected`) внизу.
  - Вотермарка візиту з підсвіткою нових вакансій, фільтром «Тільки нові», позначенням прочитаного та живим SLA-таймером очікування відповіді після відгуку.
  - **Миттєвий Write-Through Skip + Undo:** клік «Скіп» одразу зберігається у D1 (`keepalive: true`), показує тост із причинами скіпу (pre-apply та post-apply), 1-клік мутом компанії / активацією щитів і чистим відкатом на `×` / `Скасувати` / `Esc` / `⌘Z`.
  - **Щити стрічки (Smart Feed Shields):** автоматичне приховування або маркування гемблінгу/скаму, позицій `Lead`/`Junior` і невідповідних мовних вимог (EN CEFR / іноземні мови).
  - Адаптивний 3-колонковий Master-Detail інтерфейс (`max-w-9xl`), клавіатурні шорткати (`J`/`K`, `Enter`, `S`, `A`, `X`/`H`, `[`/`]`, `/`, `?`), shimmer-скелетони з anti-flicker (`120ms/220ms`), лазерний `RouteProgressBar` та фірмові лоадери (`BrandLoader`).
- **Анонімні простори без авторизації (Zero-Auth Workspaces):**
  - Кожен браузер отримує ізольований простір у D1 (`workspaces` + `user_job_states`, `HttpOnly` cookie `jobfeed_ws`) при першій персональній дії — без паролів і OAuth.
  - **Magic Sync Link & Ключ синхронізації (`JF-XXXX-XXXX-XXXX`):** миттєве перенесення профілю, скіпів, відгуків і нотаток на інший пристрій чи браузер в 1 клік.
  - Налаштування стеку, досвіду, формату, мов, щитів, ігнор-листа або локальний парсинг тексту CV прямо в браузері.
- **Одно-екранний Bento-трекер і аналітика (`/tracker`):**
  - Компактний `100vh` дашборд із 4 KPI-картками, фільтром періоду (`7д` / `30д` / `Усе`) та 4 вкладками: **Огляд**, **Воронка** (конверсія та причини скіпу), **Джерела** (сигнал/шум, медіана ЗП, Skill Gap Radar), **Канбан** (оптимістичний Drag & Drop, нотатки, контакти, Ghosting Radar > 5 днів, ручне додавання вакансій).
- **Конструктор джерел (`/sources`):**
  - Керування активними платформами, пошуковими URL (із серверним allowlist HTTPS-доменів), інтервалами синхронізації та діагностикою здоровʼя джерел.

---

## Архітектура

```text
[Cloudflare Cron (щогодини, "0 * * * *")]
             │
             ▼
[Worker: jobfeed-scraper-worker] ──► перевіряє інтервали/cooldown активних sources у D1
             │                   ──► чистить старі сирітські вакансії (45д) і логи (7д)
             ▼
[Cloudflare Queue (jobfeed-scrape-queue)]
             │
             ▼
[Queue Consumer] ──► завантажує HTML / RSS (rss2json) / JSearch API (із pacing для LinkedIn)
                 ──► парсить (linkedom / JSON), відсіює не-розробницькі ролі
                 ──► дедуплікація в Cloudflare KV -> дотягування деталей для нових
                 ──► пре-обчислює skills, work_format, red_flag_meta на етапі запису
             │
             ▼
[Cloudflare D1 (SQLite + Drizzle ORM: jobs, sources, scrape_runs, workspaces, user_job_states)]
             ▲
             │ (O(1) SSR читання в межах 10ms Free-plan CPU + API фільтри + ручний тригер)
[SvelteKit App: jobfeed-web (Cloudflare Workers Static Assets)]
```

---

## Стек технологій

- **Frontend / BFF:** SvelteKit, Svelte 5 Runes, Tailwind CSS v4, Lucide Icons, TypeScript (`strict: true`)
- **База даних:** Cloudflare D1 (SQLite), Drizzle ORM + 8 SQL-міграцій (`0000..0007`)
- **Фонова інфраструктура:** Cloudflare Workers, Cloudflare Queues, Cloudflare KV, Cron Triggers
- **Парсинг:** `linkedom`, `rss2json` API (DOU RSS), JSearch API (LinkedIn), нативний `fetch`
- **Монорепозиторій і тестування:** `pnpm workspaces`, Vitest (`27` файлів / `85` тестів, включно з інтеграцією D1 на реальному `node:sqlite` та регресійним тестом CPU-бюджету Workers), `svelte-check`

---

## Структура монорепозиторію

```text
jobfeed/
├── packages/
│   ├── shared/              # Типи, пресети, скоринг, щити/red-flags, parseSalaryRange, parseCvText, Bento-аналітика
│   └── db/                  # Drizzle-схема (5 таблиць), міграції D1 (0000..0007), запити, in-memory node:sqlite D1 тести
├── apps/
│   ├── web/                 # SvelteKit UI + BFF API (/, /tracker, /sources, /api/*, скелетони й прелоадери)
│   └── scraper-worker/      # Cloudflare Worker (Cron, Queue Consumer, Djinni/DOU/HappyMonday/LinkedIn, /ingest)
├── .github/workflows/       # Опціональний ручний workflow для зовнішньої синхронізації DOU RSS
├── .env.example             # Шаблон змінних середовища
├── pnpm-workspace.yaml
└── vitest.config.ts
```

---

## Локальний запуск

### Вимоги
- **Node.js** `>= 22` (рекомендовано `24` — для вбудованого `node:sqlite` у тестах)
- **pnpm** `>= 10` (`corepack enable pnpm`)

### 1. Встановлення залежностей та локальної БД
```bash
pnpm install
pnpm db:migrate:local
pnpm db:seed:local
```

### 2. Запуск dev-сервера
```bash
pnpm dev
```
Веб-інтерфейс буде доступний на `http://localhost:5173`.

### 3. Локальний парсинг реальних вакансій (опціонально)
```bash
pnpm scrape:local
```

---

## Основні команди

| Команда | Призначення |
| --- | --- |
| `pnpm dev` | Локальний dev-сервер SvelteKit (`@jobfeed/web`) |
| `pnpm dev:worker` | Локальний запуск `@jobfeed/scraper-worker` через Wrangler |
| `pnpm typecheck` | Перевірка типів у всіх 4 пакетах (`tsc` + `svelte-check`) |
| `pnpm test` | Запуск усіх тестів (Vitest: юніт, D1 `node:sqlite` інтеграція, CPU-бюджет) |
| `pnpm build` | Production-білд усіх пакетів |
| `pnpm db:generate` | Генерація нової SQL-міграції Drizzle |
| `pnpm db:migrate:local` | Застосування міграцій на локальну D1 |
| `pnpm db:migrate:remote` | Застосування міграцій на продову Cloudflare D1 |
| `pnpm deploy:worker` | Деплой `jobfeed-scraper-worker` у Cloudflare Workers |
| `pnpm deploy:web` | Білд і деплой `jobfeed-web` у Cloudflare Workers |

---

## Деплой у Cloudflare

1. Авторизуйтесь у Wrangler:
   ```bash
   pnpm --filter @jobfeed/scraper-worker exec wrangler login
   ```
2. Створіть ресурси Cloudflare (**D1** `jobfeed-db`, **KV** `JOBFEED_DEDUP_KV`, **Queue** `jobfeed-scrape-queue`) та пропишіть їхні ідентифікатори у `apps/web/wrangler.toml` та `apps/scraper-worker/wrangler.toml`.
3. Застосуйте міграції на віддалену базу:
   ```bash
   pnpm db:migrate:remote
   ```
4. Встановіть секрети на `jobfeed-scraper-worker`:
   ```bash
   # Захист HTTP-ендпоінтів воркера (/ingest, /trigger, /scrape-now)
   pnpm --filter @jobfeed/scraper-worker exec wrangler secret put INGEST_TOKEN

   # Ключ rss2json.com для стабільного парсингу DOU RSS у Workers
   pnpm --filter @jobfeed/scraper-worker exec wrangler secret put RSS2JSON_API_KEY

   # Ключ JSearch (RapidAPI) для стабільного збору вакансій LinkedIn
   pnpm --filter @jobfeed/scraper-worker exec wrangler secret put JSEARCH_API_KEY
   ```
5. Задеплойте воркер і веб-додаток:
   ```bash
   pnpm deploy:worker
   pnpm deploy:web
   ```

### Безпека
- Секрети (`INGEST_TOKEN`, `RSS2JSON_API_KEY`, `JSEARCH_API_KEY`) зберігаються виключно в **Cloudflare Secrets** (локально — у `.env`, виключеному через `.gitignore`).
- Усі мутуючі HTTP-ендпоінти `jobfeed-scraper-worker` (`/trigger`, `/scrape-now`, `/ingest`) захищені constant-time перевіркою `Authorization: Bearer <INGEST_TOKEN>`.
- Ідентифікатор анонімного простору (`jobfeed_ws`) зберігається у `HttpOnly`, `SameSite=Lax`, `Secure` cookie; на `GET`-запитах нові простори не створюються (захист D1 від бот-спаму).
- Збереження URL джерел у `/sources` перевіряється через серверний allowlist HTTPS-доменів (захист від SSRF), а ручні посилання валідуються на безпечний протокол.

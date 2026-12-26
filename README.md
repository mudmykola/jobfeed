# JobFeed

**Live:** [https://jobfeed.pp.ua](https://jobfeed.pp.ua)

Утилітарний агрегатор, розумна стрічка, керований Шортлист і Bento-дашборд IT-вакансій (**Djinni**, **DOU**, **Happy Monday**, **LinkedIn**) із динамічним скорингом під профіль кандидата, інтерактивною Chart.js-аналітикою, щитами якості, анонімними просторами без реєстрації та автоматичним фоновим парсингом + батчевим Data Retention GC на **Cloudflare Workers**.

---

## Основні можливості

- **Мультиджерельний автозбір 24/7, WebSocket Realtime та нічний Data Retention GC:**
  - Погодинний Cron-тригер (`0 * * * *`) із гнучким інтервалом і захистом від rate-limit (`sync_interval_minutes`, `cooldown_until`) для кожного джерела: **Djinni** (HTML), **DOU** (RSS через `rss2json` або прямий `/ingest`), **Happy Monday** (HTML + дотягування повного опису), **LinkedIn** (через JSearch API + pacing-затримки в черзі).
  - **Realtime WebSocket Push (Cloudflare Durable Objects + Hibernation API):** `FeedRealtimeHub` (`$0/міс` на Free Plan із 0 GB-s у простої) миттєво доставляє оновлення `scrape_run` у браузер через same-origin проксі `wss://jobfeed.pp.ua/api/live` (Service Binding) — картка «Оновлення» показує живий прогрес, має кнопку швидкого запуску `↻` і тихо підтягує нові вакансії (або показує pill `+N нових` без стрибка скролу).
  - Окремий нічний Cron-тригер (`0 3 * * *`) для безпечного батчевого **Data Retention & Garbage Collection** (`runDatabaseGc`):
    - компактування важких `jobs.full_description` (`> 30 днів` для неактивних `new`/`hidden`/`rejected`, не зачіпаючи `saved`/`applied`/`interview`/`offer` і `manual`);
    - помісячна агрегація у `retention_rollups` перед видаленням логів `scrape_runs` (`> 14 днів`) та старих `hidden`-скіпів (`> 90 днів`, 2-фазний soft→hard delete із 7-денним grace period);
    - батчеве прибирання сирітських вакансій (`> 45 днів`) і порожніх закинутих воркспейсів (`> 14 днів`), плюс ручний `POST /maintenance/gc?dryRun=true` (safe-by-default).
- **Багаторівнева дедуплікація та крос-джерельне обʼєднання:**
  - *Рівень 1:* Cloudflare KV (`{source}:{externalId}`, TTL **45 днів** — синхронізовано з D1 retention).
  - *Рівень 2:* `UNIQUE(source, external_id)` у D1 + детермінований `(company, title)` ідентифікатор LinkedIn і write-time семантичний захист від ротації `job_id`.
  - *Рівень 3:* Склеювання однакових вакансій із різних платформ в одну картку (`duplicateSources`) з атомарним скіпом, збереженням і відкатом усіх повʼязаних копій.
- **Розумна стрічка («Inbox Zero»), єдиний пошук та візуальні індикатори:**
  - **Уніфікований розумний пошук у шапці (`⌘K` / `/`):** live-дебаунс (`320ms`), історія останніх запитів (`localStorage`) і швидкий вибір стеків та Remote прямо з поповера.
  - **Інтерактивна панель метрик (`StatsGrid`):** міні-донат **Chart.js** «По джерелах» із 3D WebP-логотипами платформ, двостороннім hover і кліком для фільтрації.
  - **Фірмові іконки стеків (`simple-icons`):** 65+ оптимізованих SVG-іконок технологій у фільтрах, пресетах, картках вакансій, профілі та аналітиці.
  - 3-рівневе ранжування (свіжі активні `≤ 7 днів` → старіші активні → опрацьовані), вотермарка візиту («Тільки нові»), живий SLA-таймер після відгуку та **Smart Feed Shields** (гемблінг/скам, `Lead`/`Junior`, мовні вимоги).
  - **Миттєвий Write-Through Skip + Undo:** клік «Скіп» одразу пише в D1 (`keepalive: true`), показує тост із причинами (pre-apply / post-apply), 1-клік мутом компанії / увімкненням щита й чистим відкатом (`×` / `Скасувати` / `Esc` / `⌘Z`).
- **Керований Шортлист (`Зберегти` → Черга відгуків):**
  - `SaveFeedbackToast` із 1-клік вибором наміру (**Топ-пріоритет**, **Підлаштувати CV**, **Перевірити компанію**, **На вечір**) та Undo (`⌘Z`).
  - Чіп **`🔖 Шортлист (N)`** у стрічці з автосортуванням **Топ → Протухають → Свіжі**, **Aging SLA** бейджами (`У черзі · 3–6д` / `Протухає · ≥7д`), 1-клік кнопкою **«Відгук + Оригінал»** та пакетною очисткою протухлих (`POST /api/jobs/batch-status`).
- **Анонімні простори без авторизації (Zero-Auth Workspaces):**
  - Ізольований простір у D1 (`workspaces` + `user_job_states`, `HttpOnly` cookie `jobfeed_ws`) при першій персональній дії — без паролів і OAuth.
  - **Magic Sync Link & Ключ синхронізації (`JF-XXXX-XXXX-XXXX`):** перенесення профілю, шортлиста, скіпів, відгуків і нотаток між пристроями в 1 клік, плюс локальний парсинг тексту CV у браузері.
- **Одно-екранний Bento-Дашборд і Chart.js-аналітика (`/tracker`):**
  - Компактний `100vh` дашборд із 5 KPI-картками, періодом (`7д` / `30д` / `Усе`) та 4 вкладками: **Огляд**, **Воронка**, **Джерела**, **Канбан**.
  - **6 інтерактивних графіків на Chart.js v4:** активність (перемикач Bar/Area), каскадна воронка, пончик причин відсіву (Топ-4 + розкривний `Інші (+N)` у 2 колонки без вертикального скролу), сигнал vs шум джерел, порівняння ЗП та попит стеків.
  - **Аналітика Шортлиста та радари:** конверсія `Шортлист → Відгук %`, медіанний `Час до відгуку (Time-to-Apply)`, `Відсіяв після збереження %`, Ghosting Radar (`≥10д`), радар протухлих закладок (`≥7д`) і Drag & Drop Канбан із пріоритетною колонкою «Збережені».
- **Алертинг у Slack та Cross-Worker Watchdog (24/7 моніторинг):**
  - **Зовнішній Watchdog (`*/15 * * * *`):** `jobfeed-scraper-worker` кожні 15 хв перевіряє `/`, `/tracker`, `/sources` і SSR-шлях із профільним cookie + щитами (ловить навіть Cloudflare `Error 1102`, коли сам веб-воркер не може викликати `catch`).
  - **Внутрішні алерти:** SvelteKit `handleError` (500-ки через non-blocking `waitUntil`), падіння парсерів / `HTTP 429` cooldown, **тиха поломка селекторів** (3 запуски поспіль із `0` вакансій) та помилки Cron / нічного GC.
  - **KV анти-спам + Recovery:** дедуплікація інцидентів через `JOBFEED_DEDUP_KV` та автоматичне повідомлення **🟢 Resolved** після відновлення, плюс `POST /maintenance/test-alert` і `POST /maintenance/watchdog`.
- **Інтернаціоналізація (`UK / EN`) та типовані плюрали (`Intl.PluralRules`):**
  - Власний zero-dependency модуль `$lib/i18n` із суворою TypeScript-перевіркою паритету ключів між `uk` та `en`, коректною словʼянською плюралізацією (`1 вакансію / 2 вакансії / 5 вакансій`), SSR `<html lang="uk|en">` через cookie `jobfeed_lang` і миттєвим перемикачем **`UK | EN`** у шапці.
- **Технічне SEO, Open Graph та безпечні заголовки:**
  - Домен-агностичні метадані (`SeoHead`, `canonical`, `Open Graph`, `Twitter Card`, брендовий `og-image.jpg 1200×630`, `manifest.webmanifest`, JSON-LD `WebSite` + `WebApplication` із `SearchAction`) — автоматично адаптуються під `WEB_APP_URL` або поточний домен.
  - Динамічні `/robots.txt` та `/sitemap.xml`, `X-Robots-Tag: noindex, nofollow` на приватних і параметризованих маршрутах (`/api/*`, `/tracker`, `/sources`, `?syncKey=*`), `Referrer-Policy: strict-origin-when-cross-origin`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`.
- **Конструктор джерел (`/sources`):**
  - Керування активними платформами, пошуковими URL (із серверним allowlist HTTPS-доменів), інтервалами синхронізації та моніторингом здоровʼя джерел.

---

## Архітектура

```text
[Cloudflare Cron: "0 * * * *" (парсинг)]    [Cloudflare Cron: "0 3 * * *" (нічний GC)]
             │                                           │
             ▼                                           ▼
[Worker: jobfeed-scraper-worker]             [handleMaintenanceGc -> runDatabaseGc]
  ├──► перевіряє інтервали/cooldown у D1       ├──► компактує full_description (>30д)
  └──► публікує батчі в Queue                  ├──► агрегує в retention_rollups + чистить scrape_runs (>14д)
             │                                 ├──► 2-фазний soft->hard delete hidden-скіпів (>90д + 7д)
             ▼                                 └──► батчево видаляє сирітські jobs (>45д) і порожні workspaces (>14д)
[Cloudflare Queue (jobfeed-scrape-queue)]
             │
             ▼
[Queue Consumer] ──► HTML / RSS (rss2json) / JSearch API (із pacing для LinkedIn)
                 ──► парсить (linkedom / JSON), фільтрує релевантність
                 ──► дедуплікація в KV (TTL 45д) + семантичний захист у D1
                 ──► пре-обчислює extracted_skills, work_format, red_flag_meta при записі
             │
             ▼
[Cloudflare D1 (SQLite + Drizzle ORM: jobs, sources, scrape_runs, workspaces, user_job_states, retention_rollups)]
             ▲
             │ (O(1) SSR читання в межах 10ms Free-plan CPU + API фільтри + ручний тригер)
[SvelteKit App: jobfeed-web (Cloudflare Workers Static Assets)]
```

---

## Стек технологій

- **Frontend / BFF:** SvelteKit, Svelte 5 Runes, Tailwind CSS v4, **Chart.js v4** (tree-shaken), **Simple Icons**, Lucide Icons, **Onest + JetBrains Mono**, zero-dep **i18n (`UK / EN` + `Intl.PluralRules`)**, TypeScript (`strict: true`)
- **База даних:** Cloudflare D1 (SQLite), Drizzle ORM + **10 SQL-міграцій (`0000..0009`)** із цільовими та частковими індексами
- **Фонова інфраструктура:** Cloudflare Workers, Cloudflare Queues, Cloudflare KV (TTL 45д + дедуплікація Slack-алертів), Cron Triggers (`*/15 * * * *`, `0 * * * *` та `0 3 * * *`)
- **Парсинг:** `linkedom`, `rss2json` API (DOU RSS), JSearch API (LinkedIn), нативний `fetch`
- **Монорепозиторій і тестування:** `pnpm workspaces`, Vitest (**`34` файли / `114` тестів**, включно з D1-інтеграцією та GC-тестами на реальному `node:sqlite`, i18n/плюралізацією, Slack/Watchdog/SEO тестами та регресійним тестом 10ms CPU-бюджету Workers), `svelte-check`

---

## Структура монорепозиторію

```text
jobfeed/
├── packages/
│   ├── shared/              # Типи, пресети, скоринг, щити/red-flags, savedAging, parseSalaryRange, parseCvText, Bento-аналітика
│   └── db/                  # Drizzle-схема (6 таблиць), міграції D1 (0000..0009), запити, runDatabaseGc, in-memory node:sqlite D1 тести
├── apps/
│   ├── web/                 # SvelteKit UI + BFF API (/, /tracker, /sources, /api/*, Chart.js, TechIcon, Save/Skip тости, скелетони)
│   └── scraper-worker/      # Cloudflare Worker (Cron парсингу + нічний GC, Queue Consumer, Djinni/DOU/HappyMonday/LinkedIn, /ingest, /maintenance/gc)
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
| `pnpm test` | Запуск усіх тестів (Vitest: юніт, D1 `node:sqlite` інтеграція, GC, CPU-бюджет) |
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
4. Встановіть секрети на `jobfeed-scraper-worker` (і `SLACK_WEBHOOK_URL` на `jobfeed-web` для SSR/API 5xx алертів):
   ```bash
   # Захист HTTP-ендпоінтів воркера (/ingest, /trigger, /scrape-now, /maintenance/*)
   pnpm --filter @jobfeed/scraper-worker exec wrangler secret put INGEST_TOKEN

   # Ключ rss2json.com для стабільного парсингу DOU RSS у Workers
   pnpm --filter @jobfeed/scraper-worker exec wrangler secret put RSS2JSON_API_KEY

   # Ключ JSearch (RapidAPI) для стабільного збору вакансій LinkedIn
   pnpm --filter @jobfeed/scraper-worker exec wrangler secret put JSEARCH_API_KEY

   # Slack Incoming Webhook для алертів (5xx, Error 1102 Watchdog, парсери, GC)
   pnpm --filter @jobfeed/scraper-worker exec wrangler secret put SLACK_WEBHOOK_URL
   pnpm --filter @jobfeed/web exec wrangler secret put SLACK_WEBHOOK_URL

   # Amplitude API Key (first-party проксі /api/pulse проти AdBlock)
   pnpm --filter @jobfeed/web exec wrangler secret put AMPLITUDE_API_KEY
   ```
5. Задеплойте воркер і веб-додаток:
   ```bash
   pnpm deploy:worker
   pnpm deploy:web
   ```
6. Ручні перевірки після деплою (`dry-run` GC, Watchdog та тест Slack):
   ```bash
   curl -sS -X POST "https://<your-worker>.workers.dev/maintenance/gc?dryRun=true" \
     -H "Authorization: Bearer $INGEST_TOKEN"

   curl -sS -X POST "https://<your-worker>.workers.dev/maintenance/test-alert" \
     -H "Authorization: Bearer $INGEST_TOKEN"
   ```

### Безпека
- Секрети (`INGEST_TOKEN`, `RSS2JSON_API_KEY`, `JSEARCH_API_KEY`, `SLACK_WEBHOOK_URL`, `AMPLITUDE_API_KEY`) зберігаються виключно в **Cloudflare Secrets** (локально — у `.env`, виключеному через `.gitignore`).
- Усі мутуючі HTTP-ендпоінти `jobfeed-scraper-worker` (`/trigger`, `/scrape-now`, `/ingest`, `/maintenance/gc`, `/maintenance/watchdog`, `/maintenance/test-alert`) захищені constant-time перевіркою `Authorization: Bearer <INGEST_TOKEN>`.
- Ендпоінт `POST /maintenance/gc` працює у безпечному режимі `dryRun=true` за замовчуванням і потребує явного `?dryRun=false` для мутацій; нічний Cron ніколи не видаляє `saved`, `applied`, `interview`, `offer`, `rejected`, `manual` та воркспейси з профілем.
- Ідентифікатор анонімного простору (`jobfeed_ws`) зберігається у `HttpOnly`, `SameSite=Lax`, `Secure` cookie; на `GET`-запитах нові простори не створюються (захист D1 від бот-спаму).
- Збереження URL джерел у `/sources` перевіряється через серверний allowlist HTTPS-доменів (захист від SSRF), а ручні посилання валідуються на безпечний протокол.

---

## Автор

**Микола Мудь (Mykola Mudd)** — Front-End / Full-Stack Engineer (`Open to work`)

- **CV / Портфоліо:** [mykolamud.pp.ua](https://mykolamud.pp.ua/)
- **LinkedIn:** [linkedin.com/in/mud-developer](https://www.linkedin.com/in/mud-developer/)
- **Telegram:** [@mudwebdev](https://t.me/mudwebdev)
- **GitHub:** [github.com/mudmykola](https://github.com/mudmykola)

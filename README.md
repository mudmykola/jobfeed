# JobFeed

Утилітарний агрегатор і трекер IT-вакансій (**Djinni**, **DOU**, **Happy Monday**, **LinkedIn**) із єдиною стрічкою, динамічним скорингом під профіль кандидата, Kanban-трекером, аналітикою та автоматичним фоновим парсингом за розкладом на **Cloudflare Workers**.

---

## Основні можливості

- **Мультиджерельний збір 24/7:** Djinni (HTML), DOU (RSS через `rss2json` або прямий інгест), Happy Monday (HTML + дотягування повного опису), LinkedIn (публічний гостьовий пошук + rate-limit pacing у черзі).
- **Дворівнева дедуплікація та крос-джерельне обʼєднання:**
  - *Рівень 1:* Cloudflare KV (`{source}:{externalId}`, TTL 30 днів).
  - *Рівень 2:* `UNIQUE(source, external_id)` у Cloudflare D1 + злиття однакових вакансій із різних платформ у єдину картку.
- **Розумна стрічка («Inbox Zero»):**
  - 3-рівневе сортування: свіжі активні (`≤ 7 днів`) зверху → старіші активні посередині → вже опрацьовані (`applied`/`interview`/`offer`/`rejected`) внизу.
  - Вотермарка візиту (`sessionStorage` + `localStorage`) із підсвіткою нових вакансій з моменту останнього входу, фільтром «Тільки нові» та позначенням прочитаного.
  - Адаптивний 3-колонковий Master-Detail інтерфейс (`max-w-9xl`) на десктопі + Drawer на менших екранах і клавіатурна навігація (`J`/`K`, `Enter`, `S`, `A`, `H`, `[`/`]`, `/`, `?`).
- **Персональний профіль без авторизації:** налаштування стеку, досвіду, формату, рівня англійської, стоп-слів або локальний парсинг тексту CV у браузері (`jobfeed_profile` cookie) — у нейтральному режимі стрічка працює без персонального зміщення.
- **Трекер і аналітика (`/tracker`):** 4-колонковий оптимістичний Drag & Drop Kanban (`Збережені`, `Відгукнувся`, `Інтервʼю`, `Офер`) + кошик `Відмова`, нотатки та контакти рекрутерів у D1, ручне додавання вакансій, воронка конверсії, контроль follow-up (> 5 днів) і ринковий пульс (медіана зарплат, Skill Gap Radar, блокери).
- **Конструктор джерел (`/sources`):** керування активними платформами та пошуковими URL в 1 клік із серверною валідацією доменів.

---

## Архітектура

```text
[Cloudflare Cron (щогодини)]
             │
             ▼
[Worker: jobfeed-scraper-worker] ──► читає активні sources з D1 -> розбиває на батчі
             │
             ▼
[Cloudflare Queue (jobfeed-scrape-queue)]
             │
             ▼
[Queue Consumer] ──► завантажує сторінки / RSS (із pacing для LinkedIn)
                 ──► парсить HTML/JSON (linkedom) + відсіює не-розробницькі ролі
                 ──► дедуплікація в Cloudflare KV -> дотягування деталей для нових
             │
             ▼
[Cloudflare D1 (SQLite + Drizzle ORM)]
             ▲
             │ (SSR + API фільтри + ручний запуск у чергу)
[SvelteKit App: jobfeed-web (Cloudflare Workers Static Assets)]
```

---

## Стек технологій

- **Frontend / BFF:** SvelteKit, Svelte 5 Runes, Tailwind CSS v4, Lucide Icons, TypeScript (`strict: true`)
- **База даних:** Cloudflare D1 (SQLite), Drizzle ORM + SQL-міграції
- **Фонова інфраструктура:** Cloudflare Workers, Cloudflare Queues, Cloudflare KV, Cron Triggers
- **Парсинг:** `linkedom`, `api.rss2json.com` (для DOU RSS), нативний `fetch`
- **Монорепозиторій і тести:** `pnpm workspaces`, Vitest, `svelte-check`

---

## Структура монорепозиторію

```text
jobfeed/
├── packages/
│   ├── shared/              # Спільні типи, пресети джерел/профілів, parseSalaryRange, scoreJobRelevance, parseCvText
│   └── db/                  # Drizzle-схема, SQL-міграції D1, запити (getJobsList, getTrackerAnalytics, upsertJobs)
├── apps/
│   ├── web/                 # SvelteKit UI + BFF API (стрічка, /tracker, /sources, /api/*)
│   └── scraper-worker/      # Cloudflare Worker (Cron, Queue Consumer, парсери Djinni/DOU/HappyMonday/LinkedIn, /ingest)
├── .github/workflows/       # Опціональний ручний workflow для зовнішньої синхронізації DOU RSS
├── .env.example             # Шаблон змінних середовища
├── pnpm-workspace.yaml
└── vitest.config.ts
```

---

## Локальний запуск

### Вимоги
- **Node.js** `>= 22` (рекомендовано `24`)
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
| `pnpm test` | Запуск усіх юніт-тестів (Vitest) |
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

   # Безкоштовний ключ rss2json.com для стабільного парсингу DOU RSS у Workers
   pnpm --filter @jobfeed/scraper-worker exec wrangler secret put RSS2JSON_API_KEY
   ```
5. Задеплойте воркер і веб-додаток:
   ```bash
   pnpm deploy:worker
   pnpm deploy:web
   ```

### Безпека
- Секрети (`INGEST_TOKEN`, `RSS2JSON_API_KEY`) зберігаються виключно в **Cloudflare Secrets** (локально — у `.env`, який виключено в `.gitignore`).
- Усі мутуючі HTTP-ендпоінти `jobfeed-scraper-worker` (`/trigger`, `/scrape-now`, `/ingest`) захищені constant-time перевіркою `Authorization: Bearer <INGEST_TOKEN>`.
- Збереження URL джерел у `/sources` перевіряється через серверний allowlist HTTPS-доменів (захист від SSRF), а ручні посилання валідуються на безпечний протокол.

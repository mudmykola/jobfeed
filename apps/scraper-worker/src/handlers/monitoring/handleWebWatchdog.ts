import {
  notifySlackWithDedup,
  type SlackAlertResult,
  type SlackKvStore
} from '@jobfeed/shared';

export const WEB_WATCHDOG_CRON = '*/15 * * * *';

const DEFAULT_WEB_APP_URL = 'https://jobfeed-web.sonysmile999.workers.dev';
const PROBE_TIMEOUT_MS = 8000;

// Тестовий профіль зі щитами для перевірки SSR-шляху на відсутність Cloudflare Error 1102 (CPU > 10ms)
const WATCHDOG_PROFILE_COOKIE =
  'jobfeed_profile=' +
  encodeURIComponent(
    JSON.stringify({
      coreSkills: ['Vue', 'TypeScript', 'Shopify', 'Liquid'],
      secondarySkills: ['Node.js', 'Tailwind'],
      experienceYears: 4,
      preferredFormat: 'remote',
      englishLevel: 'b2',
      shields: {
        gamblingScam: 'hide',
        excludeLead: 'hide',
        excludeJunior: 'warn',
        languageMismatch: 'hide'
      },
      stopWords: ['casino']
    })
  );

export interface WatchdogProbeResult {
  name: string;
  path: string;
  ok: boolean;
  status: number | null;
  durationMs: number;
  error?: string;
}

export interface WatchdogReport {
  ok: boolean;
  targetUrl: string;
  probes: WatchdogProbeResult[];
  alert: SlackAlertResult | null;
  checkedAt: string;
}

const PROBE_TARGETS: ReadonlyArray<{ name: string; path: string; withProfileCookie?: boolean }> = [
  { name: 'Стрічка (гість)', path: '/' },
  { name: 'Стрічка (профіль + щити)', path: '/', withProfileCookie: true },
  { name: 'Дашборд (/tracker)', path: '/tracker' },
  { name: 'Джерела (/sources)', path: '/sources' }
];

function detectCloudflareRuntimeError(bodySample: string): string | null {
  if (/Error\s+1102|Worker exceeded resource limits|CPU time limit/i.test(bodySample)) {
    return 'Cloudflare Error 1102 (CPU / Resource Limit Exceeded)';
  }
  if (/Error\s+1101|Worker threw exception/i.test(bodySample)) {
    return 'Cloudflare Error 1101 (Worker Exception)';
  }
  return null;
}

async function runSingleProbe(
  baseUrl: string,
  target: { name: string; path: string; withProfileCookie?: boolean },
  fetchImpl: typeof fetch,
  webService?: Pick<Fetcher, 'fetch'> | null
): Promise<WatchdogProbeResult> {
  const startedAt = Date.now();
  const url = `${baseUrl}${target.path}`;

  try {
    const headers: Record<string, string> = {
      'User-Agent': 'JobFeed-Watchdog/1.0',
      Accept: 'text/html'
    };
    if (target.withProfileCookie) {
      headers.Cookie = WATCHDOG_PROFILE_COOKIE;
    }

    const reqInit: RequestInit = {
      method: 'GET',
      headers,
      redirect: 'follow',
      signal: AbortSignal.timeout(PROBE_TIMEOUT_MS)
    };

    const res = webService
      ? ((await webService.fetch(url, reqInit)) as unknown as Response)
      : await fetchImpl(url, reqInit);

    const durationMs = Math.max(1, Date.now() - startedAt);
    const bodyText = await res.text().catch(() => '');
    const cfError = detectCloudflareRuntimeError(bodyText.slice(0, 1500));

    if (res.status !== 200 || cfError) {
      return {
        name: target.name,
        path: target.path,
        ok: false,
        status: res.status,
        durationMs,
        error: cfError ?? `Unexpected HTTP ${res.status}`
      };
    }

    return {
      name: target.name,
      path: target.path,
      ok: true,
      status: res.status,
      durationMs
    };
  } catch (err) {
    return {
      name: target.name,
      path: target.path,
      ok: false,
      status: null,
      durationMs: Math.max(1, Date.now() - startedAt),
      error: err instanceof Error ? err.message : 'Network or timeout error'
    };
  }
}

/**
 * Cross-Worker Watchdog: перевіряє `jobfeed-web` зовні (включно з профільним cookie + щитами),
 * ловить Error 1102 / 5xx / таймаути та шле 🔴 алерт або 🟢 Resolved у Slack із KV анти-спамом.
 */
export async function handleWebWatchdog(options: {
  webAppUrl?: string | null;
  webService?: Pick<Fetcher, 'fetch'> | null;
  webhookUrl?: string | null;
  kv?: SlackKvStore | null;
  fetchFn?: typeof fetch;
}): Promise<WatchdogReport> {
  const baseUrl = (options.webAppUrl?.trim() || DEFAULT_WEB_APP_URL).replace(/\/+$/, '');
  const fetchImpl = options.fetchFn ?? fetch;

  const probes = await Promise.all(
    PROBE_TARGETS.map((target) =>
      runSingleProbe(baseUrl, target, fetchImpl, options.webService)
    )
  );

  const failed = probes.filter((p) => !p.ok);
  const allOk = failed.length === 0;
  let alert: SlackAlertResult | null = null;

  if (options.webhookUrl) {
    if (!allOk) {
      const summary = failed
        .map((f) => `• ${f.name} (${f.path}): ${f.error ?? `HTTP ${f.status}`} [${f.durationMs}ms]`)
        .join('\n');

      alert = await notifySlackWithDedup({
        webhookUrl: options.webhookUrl,
        kv: options.kv,
        fetchFn: fetchImpl,
        payload: {
          service: 'watchdog',
          severity: 'critical',
          title: `jobfeed-web недоступний (${failed.length}/${probes.length} перевірок впали)`,
          message: summary,
          fingerprint: 'watchdog:web-down',
          cooldownSeconds: 1800,
          fields: [
            { label: 'Хост', value: baseUrl },
            { label: 'Впали маршрути', value: failed.map((f) => f.path).join(', ') }
          ],
          actionUrl: baseUrl,
          actionLabel: 'Відкрити JobFeed'
        }
      });
    } else {
      const avgMs = Math.round(
        probes.reduce((acc, p) => acc + p.durationMs, 0) / Math.max(1, probes.length)
      );
      alert = await notifySlackWithDedup({
        webhookUrl: options.webhookUrl,
        kv: options.kv,
        fetchFn: fetchImpl,
        payload: {
          service: 'watchdog',
          severity: 'resolved',
          title: 'jobfeed-web знову доступний (4/4 HTTP 200)',
          message: `Усі маршрути (/, профіль+щити, /tracker, /sources) відповідають стабільно (середній час ${avgMs}ms).`,
          fingerprint: 'watchdog:web-down',
          actionUrl: baseUrl,
          actionLabel: 'Відкрити JobFeed'
        }
      });
    }
  }

  console.log(
    JSON.stringify({
      event: 'jobfeed_watchdog_completed',
      ok: allOk,
      failedCount: failed.length,
      probes: probes.map((p) => ({
        path: p.path,
        ok: p.ok,
        status: p.status,
        ms: p.durationMs
      }))
    })
  );

  return {
    ok: allOk,
    targetUrl: baseUrl,
    probes,
    alert,
    checkedAt: new Date().toISOString()
  };
}

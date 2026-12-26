import { notifySlackWithDedup } from '@jobfeed/shared';
import type { Handle, HandleServerError } from '@sveltejs/kit';
import { LOCALE_COOKIE_NAME, resolveLocale } from '$lib/i18n';
import {
  THEME_COOKIE_NAME,
  applyThemeToHtmlChunk,
  resolveTheme
} from '$lib/stores/theme';
import { resolveWorkersDevRedirect } from '$lib/utils/seo/buildSeoMeta';

let cachedLocalD1: D1Database | null = null;

function normalizeParam(value: unknown): string | number | bigint | Uint8Array | null {
  if (value === null || value === undefined) return null;
  if (typeof value === 'boolean') return value ? 1 : 0;
  if (value instanceof Date) return value.getTime();
  if (
    typeof value === 'string' ||
    typeof value === 'number' ||
    typeof value === 'bigint' ||
    value instanceof Uint8Array
  ) {
    return value;
  }
  return JSON.stringify(value);
}

async function getDevLocalD1(): Promise<D1Database> {
  if (cachedLocalD1) return cachedLocalD1;

  const sqliteModule = 'node:sqlite';
  const pathModule = 'node:path';
  const { DatabaseSync } = (await import(/* @vite-ignore */ sqliteModule)) as {
    DatabaseSync: new (filename: string) => {
      exec(sql: string): void;
      prepare(sql: string): {
        all(...params: unknown[]): Record<string, unknown>[];
        get(...params: unknown[]): Record<string, unknown> | undefined;
        run(...params: unknown[]): { changes: number | bigint; lastInsertRowid: number | bigint };
        setReturnArrays?: (enabled: boolean) => void;
        columns?: () => Array<{ name: string }>;
      };
    };
  };
  const path = (await import(/* @vite-ignore */ pathModule)) as {
    resolve(...paths: string[]): string;
  };

  const dbPath = path.resolve(process.cwd(), '../../.wrangler/state/local-d1.sqlite');
  const sqlite = new DatabaseSync(dbPath);
  sqlite.exec('PRAGMA foreign_keys = ON;');
  sqlite.exec('PRAGMA busy_timeout = 5000;');

  const createStatement = (sqlText: string, boundParams: unknown[] = []): D1PreparedStatement => {
    const stmtProxy = {
      bind(...values: unknown[]) {
        return createStatement(sqlText, values.map(normalizeParam));
      },
      async first<T = unknown>(colName?: string): Promise<T | null> {
        const stmt = sqlite.prepare(sqlText);
        const row = stmt.get(...boundParams);
        if (!row) return null;
        if (colName) return (row[colName] as T) ?? null;
        return row as T;
      },
      async run<T = Record<string, unknown>>() {
        const stmt = sqlite.prepare(sqlText);
        const info = stmt.run(...boundParams);
        return {
          results: [] as T[],
          success: true,
          meta: {
            duration: 1,
            size_after: 0,
            rows_read: 0,
            rows_written: Number(info.changes ?? 0),
            last_row_id: Number(info.lastInsertRowid ?? 0),
            changed_db: Number(info.changes ?? 0) > 0,
            changes: Number(info.changes ?? 0)
          }
        };
      },
      async all<T = Record<string, unknown>>() {
        const stmt = sqlite.prepare(sqlText);
        const rows = stmt.all(...boundParams);
        return {
          results: rows as T[],
          success: true,
          meta: {
            duration: 1,
            size_after: 0,
            rows_read: rows.length,
            rows_written: 0,
            last_row_id: 0,
            changed_db: false,
            changes: 0
          }
        };
      },
      async raw<T = unknown[]>(options?: { columnNames?: boolean }) {
        const stmt = sqlite.prepare(sqlText);
        if (typeof stmt.setReturnArrays === 'function') {
          stmt.setReturnArrays(true);
          const rows = stmt.all(...boundParams) as unknown as T[];
          if (options?.columnNames && typeof stmt.columns === 'function') {
            const cols = stmt.columns().map((c) => c.name) as unknown as T;
            return [cols, ...rows];
          }
          return rows;
        }
        const rows = stmt.all(...boundParams);
        const mapped = rows.map((row) => Object.values(row)) as unknown as T[];
        if (options?.columnNames && rows[0]) {
          return [Object.keys(rows[0]) as unknown as T, ...mapped];
        }
        return mapped;
      }
    };

    return stmtProxy as unknown as D1PreparedStatement;
  };

  cachedLocalD1 = {
    prepare(query: string) {
      return createStatement(query);
    },
    async batch<T = unknown>(statements: D1PreparedStatement[]) {
      const results = [];
      for (const stmt of statements) {
        results.push(await stmt.all<T>());
      }
      return results;
    },
    async exec(query: string) {
      sqlite.exec(query);
      return { count: 1, duration: 1 };
    },
    async dump() {
      return new ArrayBuffer(0);
    },
    withSession() {
      return cachedLocalD1 as unknown as D1DatabaseSession;
    }
  } as unknown as D1Database;

  return cachedLocalD1;
}

export const handle: Handle = async ({ event, resolve }) => {
  // Same-origin WebSocket proxy -> jobfeed-scraper-worker Durable Object (FeedRealtimeHub)
  if (
    event.request.method === 'GET' &&
    event.url.pathname === '/api/live' &&
    event.request.headers.get('upgrade')?.toLowerCase() === 'websocket'
  ) {
    const originHeader = event.request.headers.get('origin');
    if (originHeader && originHeader !== event.url.origin) {
      return new Response('Forbidden origin', { status: 403 });
    }

    const scraperWorker = event.platform?.env?.SCRAPER_WORKER;
    if (!scraperWorker) {
      return new Response('Realtime WebSocket unavailable', { status: 503 });
    }

    const upstreamReq = new Request('https://scraper-worker.internal/realtime/ws', {
      method: 'GET',
      headers: event.request.headers
    });
    return scraperWorker.fetch(upstreamReq);
  }

  if (event.request.method === 'GET' || event.request.method === 'HEAD') {
    const redirectTarget = resolveWorkersDevRedirect(
      event.url,
      event.platform?.env?.WEB_APP_URL
    );
    if (redirectTarget) {
      return new Response(null, {
        status: 301,
        headers: {
          Location: redirectTarget,
          'X-Robots-Tag': 'noindex, nofollow',
          'Cache-Control': 'public, max-age=3600'
        }
      });
    }
  }

  if (import.meta.env.DEV && !event.platform?.env?.DB) {
    const localDb = await getDevLocalD1();
    event.platform = {
      ...(event.platform ?? ({} as App.Platform)),
      env: {
        ...(event.platform?.env ?? {}),
        DB: localDb
      }
    };
  }

  const locale = resolveLocale(event.cookies.get(LOCALE_COOKIE_NAME));
  const theme = resolveTheme(event.cookies.get(THEME_COOKIE_NAME));
  const response = await resolve(event, {
    transformPageChunk: ({ html }) => {
      let next = locale === 'uk' ? html : html.replace('<html lang="uk"', `<html lang="${locale}"`);
      next = applyThemeToHtmlChunk(next, theme);
      return next;
    }
  });
  const { pathname, searchParams } = event.url;

  // Базові security + SEO заголовки (Referrer-Policy також захищає ?syncKey від витоку у зовнішні лінки)
  if (!response.headers.has('x-content-type-options')) {
    response.headers.set('x-content-type-options', 'nosniff');
  }
  if (!response.headers.has('referrer-policy')) {
    response.headers.set('referrer-policy', 'strict-origin-when-cross-origin');
  }
  if (!response.headers.has('x-frame-options')) {
    response.headers.set('x-frame-options', 'DENY');
  }

  const isNoindexRoute =
    pathname.startsWith('/api/') ||
    pathname.startsWith('/tracker') ||
    pathname.startsWith('/sources') ||
    searchParams.has('syncKey');
  if (isNoindexRoute && !response.headers.has('x-robots-tag')) {
    response.headers.set('x-robots-tag', 'noindex, nofollow');
  }

  if (
    response.headers.get('content-type')?.includes('text/html') &&
    !response.headers.has('cache-control')
  ) {
    response.headers.set('cache-control', 'private, no-store');
  }
  return response;
};

export const handleError: HandleServerError = ({ error, event, status, message }) => {
  const errMsg = error instanceof Error ? error.message : String(error ?? message);
  const stackLine =
    error instanceof Error && error.stack
      ? error.stack.split('\n')[1]?.trim() ?? ''
      : '';

  if (status >= 500) {
    console.error(`[jobfeed-web] HTTP ${status} ${event.request.method} ${event.url.pathname}`, error);
    const webhookUrl = event.platform?.env?.SLACK_WEBHOOK_URL;
    const kv = event.platform?.env?.JOBFEED_DEDUP_KV;

    if (webhookUrl) {
      const pathname = event.url.pathname || '/';
      const baseUrl = event.platform?.env?.WEB_APP_URL?.replace(/\/+$/, '') || event.url.origin;
      const notifyTask = notifySlackWithDedup({
        webhookUrl,
        kv,
        payload: {
          service: 'jobfeed-web',
          severity: 'critical',
          title: `HTTP ${status} на ${event.request.method} ${pathname}`,
          message: errMsg || message || 'Неочікувана серверна помилка',
          fingerprint: `web:${status}:${pathname}`,
          cooldownSeconds: 1800,
          fields: [
            { label: 'Маршрут', value: `${event.request.method} ${pathname}` },
            { label: 'Статус', value: String(status) },
            ...(stackLine ? [{ label: 'Місце', value: stackLine }] : [])
          ],
          actionUrl: `${baseUrl}${pathname}`,
          actionLabel: 'Відкрити сторінку'
        }
      });

      if (event.platform?.ctx?.waitUntil) {
        event.platform.ctx.waitUntil(notifyTask);
      } else {
        void notifyTask;
      }
    }
  }

  return {
    message:
      status >= 500
        ? import.meta.env.DEV
          ? errMsg || message || 'Внутрішня помилка сервера'
          : 'Внутрішня помилка сервера'
        : message
  };
};

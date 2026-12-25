export type SlackAlertSeverity = 'critical' | 'warning' | 'resolved';

export type SlackAlertService = 'jobfeed-web' | 'jobfeed-scraper-worker' | 'watchdog';

export interface SlackAlertField {
  label: string;
  value: string;
}

export interface SlackAlertPayload {
  service: SlackAlertService;
  severity: SlackAlertSeverity;
  title: string;
  message: string;
  fingerprint: string;
  fields?: readonly SlackAlertField[];
  actionUrl?: string;
  actionLabel?: string;
  /** Тривалість анти-спам блокування в секундах (default: 1800s critical, 7200s warning) */
  cooldownSeconds?: number;
  /** Ігнорувати KV-дедуплікацію (для ручного POST /maintenance/test-alert) */
  bypassDedup?: boolean;
}

export interface SlackKvStore {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
  delete(key: string): Promise<void>;
}

export interface SlackAlertResult {
  sent: boolean;
  reason:
    | 'sent'
    | 'no_webhook'
    | 'invalid_webhook_url'
    | 'throttled'
    | 'no_open_incident'
    | 'http_error'
    | 'unexpected_response'
    | 'network_error';
  status?: number;
  /** Безпечна діагностика (хост/перший сегмент шляху або фрагмент відповіді, без секретів) */
  detail?: string;
}

const DEFAULT_COOLDOWN_SECONDS: Record<'critical' | 'warning', number> = {
  critical: 1800, // 30 хв
  warning: 7200 // 2 год
};

const OPEN_INCIDENT_TTL_SECONDS = 60 * 60 * 24; // 24 год
const WEBHOOK_TIMEOUT_MS = 3500;

const SEVERITY_META: Record<
  SlackAlertSeverity,
  { emoji: string; color: string; tag: string }
> = {
  critical: { emoji: '🔴', color: '#ef4444', tag: 'CRITICAL' },
  warning: { emoji: '🟠', color: '#f59e0b', tag: 'WARNING' },
  resolved: { emoji: '🟢', color: '#10b981', tag: 'RESOLVED' }
};

function sanitizeText(value: string, maxLen: number): string {
  const collapsed = value.replace(/\s+/g, ' ').trim();
  if (collapsed.length <= maxLen) return collapsed;
  return `${collapsed.slice(0, maxLen - 1)}…`;
}

export function buildAlertCooldownKey(fingerprint: string): string {
  return `alert:cooldown:${fingerprint}`;
}

export function buildAlertOpenKey(fingerprint: string): string {
  return `alert:open:${fingerprint}`;
}

/**
 * Формує компактне Slack Block Kit повідомлення з кольоровою смугою severity,
 * ключовими полями контексту та опціональною кнопкою швидкої дії.
 */
export function buildSlackAlertBody(payload: SlackAlertPayload, nowIso = new Date().toISOString()) {
  const meta = SEVERITY_META[payload.severity];
  const safeTitle = sanitizeText(payload.title, 140);
  const safeMsg = sanitizeText(payload.message, 500);

  const blocks: Array<Record<string, unknown>> = [
    {
      type: 'section',
      text: {
        type: 'mrkdwn',
        text: `${meta.emoji} *[${meta.tag}] ${safeTitle}*\n${safeMsg}`
      }
    }
  ];

  if (payload.fields && payload.fields.length > 0) {
    blocks.push({
      type: 'section',
      fields: payload.fields.slice(0, 8).map((f) => ({
        type: 'mrkdwn',
        text: `*${sanitizeText(f.label, 40)}:*\n${sanitizeText(f.value, 160)}`
      }))
    });
  }

  if (payload.actionUrl && /^https?:\/\//i.test(payload.actionUrl)) {
    blocks.push({
      type: 'actions',
      elements: [
        {
          type: 'button',
          text: {
            type: 'plain_text',
            text: sanitizeText(payload.actionLabel ?? 'Відкрити JobFeed', 40),
            emoji: true
          },
          url: payload.actionUrl
        }
      ]
    });
  }

  blocks.push({
    type: 'context',
    elements: [
      {
        type: 'mrkdwn',
        text: `Сервіс: \`${payload.service}\` · Ключ: \`${sanitizeText(payload.fingerprint, 64)}\` · ${nowIso}`
      }
    ]
  });

  return {
    text: `${meta.emoji} [${meta.tag}] ${safeTitle} — ${safeMsg}`,
    attachments: [
      {
        color: meta.color,
        blocks
      }
    ]
  };
}

/**
 * Надсилає Slack-алерт через Incoming Webhook із анти-спам дедуплікацією в KV
 * та автоматичним відстеженням відкритих інцидентів для 🟢 Resolved.
 * Ніколи не кидає винятків (безпечно для waitUntil та критичних шляхів).
 */
export function validateSlackWebhookUrl(
  rawUrl: string
): { valid: true } | { valid: false; detail: string } {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return {
      valid: false,
      detail: 'Некоректний URL (очікується https://hooks.slack.com/services/T.../B.../...)'
    };
  }

  const firstSegment = parsed.pathname.split('/').filter(Boolean)[0] ?? '';
  const safeLocation = `${parsed.protocol}//${parsed.host}${firstSegment ? `/${firstSegment}/...` : '/'}`;

  if (parsed.protocol !== 'https:') {
    return { valid: false, detail: `Потрібен HTTPS Incoming Webhook, отримано ${safeLocation}` };
  }

  if (parsed.host !== 'hooks.slack.com' && parsed.host !== 'hooks.slack-gov.com') {
    return {
      valid: false,
      detail: `Невірний хост (${safeLocation}). Потрібен Incoming Webhook вигляду https://hooks.slack.com/services/...`
    };
  }

  if (parsed.pathname.startsWith('/triggers/')) {
    return {
      valid: false,
      detail:
        'Це URL Slack Workflow Builder (/triggers/...). Створіть класичний Incoming Webhook (https://hooks.slack.com/services/...)'
    };
  }

  const segments = parsed.pathname.split('/').filter(Boolean);
  if (segments[0] !== 'services' || segments.length < 4) {
    return {
      valid: false,
      detail: `Неповний шлях Incoming Webhook (${safeLocation}). Очікується /services/T.../B.../...`
    };
  }

  return { valid: true };
}

export async function notifySlackWithDedup(options: {
  webhookUrl?: string | null;
  kv?: SlackKvStore | null;
  payload: SlackAlertPayload;
  fetchFn?: typeof fetch;
}): Promise<SlackAlertResult> {
  const webhookUrl = options.webhookUrl?.trim();
  if (!webhookUrl) {
    return { sent: false, reason: 'no_webhook' };
  }

  const urlCheck = validateSlackWebhookUrl(webhookUrl);
  if (!urlCheck.valid) {
    return { sent: false, reason: 'invalid_webhook_url', detail: urlCheck.detail };
  }

  const { kv, payload } = options;
  const fetchImpl = options.fetchFn ?? fetch;
  const cooldownKey = buildAlertCooldownKey(payload.fingerprint);
  const openKey = buildAlertOpenKey(payload.fingerprint);

  try {
    if (payload.severity === 'resolved') {
      if (!payload.bypassDedup && kv) {
        const isOpen = await kv.get(openKey);
        if (!isOpen) {
          return { sent: false, reason: 'no_open_incident' };
        }
      }
    } else if (!payload.bypassDedup && kv) {
      const throttled = await kv.get(cooldownKey);
      if (throttled !== null) {
        return { sent: false, reason: 'throttled' };
      }
    }

    const body = buildSlackAlertBody(payload);
    const response = await fetchImpl(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(WEBHOOK_TIMEOUT_MS)
    });

    const responseText = (await response.text().catch(() => '')).trim();

    if (!response.ok) {
      return {
        sent: false,
        reason: 'http_error',
        status: response.status,
        detail: sanitizeText(responseText || `HTTP ${response.status}`, 120)
      };
    }

    if (responseText.toLowerCase() !== 'ok') {
      return {
        sent: false,
        reason: 'unexpected_response',
        status: response.status,
        detail: sanitizeText(responseText || '(empty body)', 120)
      };
    }

    if (kv && !payload.bypassDedup) {
      if (payload.severity === 'resolved') {
        await Promise.all([kv.delete(openKey), kv.delete(cooldownKey)]);
      } else {
        const ttl = Math.max(
          60,
          payload.cooldownSeconds ?? DEFAULT_COOLDOWN_SECONDS[payload.severity]
        );
        await Promise.all([
          kv.put(cooldownKey, '1', { expirationTtl: ttl }),
          kv.put(openKey, new Date().toISOString(), { expirationTtl: OPEN_INCIDENT_TTL_SECONDS })
        ]);
      }
    }

    return { sent: true, reason: 'sent', status: response.status, detail: 'ok' };
  } catch (err) {
    return {
      sent: false,
      reason: 'network_error',
      detail: err instanceof Error ? sanitizeText(err.message, 120) : 'Network error'
    };
  }
}

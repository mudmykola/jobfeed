import { describe, expect, it, vi } from 'vitest';
import {
  buildAlertCooldownKey,
  buildAlertOpenKey,
  buildSlackAlertBody,
  notifySlackWithDedup,
  type SlackKvStore
} from './slackAlerts.ts';

function createMemoryKv(): { kv: SlackKvStore; store: Map<string, string> } {
  const store = new Map<string, string>();
  return {
    store,
    kv: {
      async get(key) {
        return store.get(key) ?? null;
      },
      async put(key, value) {
        store.set(key, value);
      },
      async delete(key) {
        store.delete(key);
      }
    }
  };
}

describe('slackAlerts', () => {
  it('builds structured Block Kit payload with severity color, fields, and button', () => {
    const body = buildSlackAlertBody(
      {
        service: 'jobfeed-web',
        severity: 'critical',
        title: 'HTTP 500 on /tracker',
        message: 'Database error',
        fingerprint: 'web:500:/tracker',
        fields: [{ label: 'Route', value: 'GET /tracker' }],
        actionUrl: 'https://jobfeed-web.sonysmile999.workers.dev/tracker',
        actionLabel: 'Відкрити'
      },
      '2026-12-25T19:00:00.000Z'
    );

    expect(body.text).toContain('🔴 [CRITICAL] HTTP 500 on /tracker');
    expect(body.attachments[0]?.color).toBe('#ef4444');
    expect(body.attachments[0]?.blocks).toHaveLength(4);
  });

  it('skips cleanly when webhookUrl is missing', async () => {
    const fetchMock = vi.fn();
    const res = await notifySlackWithDedup({
      webhookUrl: '',
      payload: {
        service: 'jobfeed-web',
        severity: 'critical',
        title: 'Test',
        message: 'Test',
        fingerprint: 'test'
      },
      fetchFn: fetchMock as unknown as typeof fetch
    });

    expect(res).toEqual({ sent: false, reason: 'no_webhook' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('throttles duplicate alerts via KV cooldown and sends resolved only when incident is open', async () => {
    const { kv, store } = createMemoryKv();
    const fetchMock = vi.fn(async () => new Response('ok', { status: 200 }));
    const webhookUrl = 'https://hooks.slack.com/services/T00/B00/XXX';

    // Resolved with no open incident -> skipped
    const noOpen = await notifySlackWithDedup({
      webhookUrl,
      kv,
      fetchFn: fetchMock as unknown as typeof fetch,
      payload: {
        service: 'watchdog',
        severity: 'resolved',
        title: 'Up',
        message: 'OK',
        fingerprint: 'watchdog:web-down'
      }
    });
    expect(noOpen).toEqual({ sent: false, reason: 'no_open_incident' });
    expect(fetchMock).toHaveBeenCalledTimes(0);

    // First critical alert -> sent, sets cooldown + open keys
    const first = await notifySlackWithDedup({
      webhookUrl,
      kv,
      fetchFn: fetchMock as unknown as typeof fetch,
      payload: {
        service: 'watchdog',
        severity: 'critical',
        title: 'Down',
        message: 'Error 1102',
        fingerprint: 'watchdog:web-down'
      }
    });
    expect(first.sent).toBe(true);
    expect(store.has(buildAlertCooldownKey('watchdog:web-down'))).toBe(true);
    expect(store.has(buildAlertOpenKey('watchdog:web-down'))).toBe(true);

    // Second identical critical alert -> throttled
    const second = await notifySlackWithDedup({
      webhookUrl,
      kv,
      fetchFn: fetchMock as unknown as typeof fetch,
      payload: {
        service: 'watchdog',
        severity: 'critical',
        title: 'Down again',
        message: 'Error 1102',
        fingerprint: 'watchdog:web-down'
      }
    });
    expect(second).toEqual({ sent: false, reason: 'throttled' });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // Resolved while incident is open -> sent and clears keys
    const resolved = await notifySlackWithDedup({
      webhookUrl,
      kv,
      fetchFn: fetchMock as unknown as typeof fetch,
      payload: {
        service: 'watchdog',
        severity: 'resolved',
        title: 'Recovered',
        message: 'All 200',
        fingerprint: 'watchdog:web-down'
      }
    });
    expect(resolved.sent).toBe(true);
    expect(store.has(buildAlertCooldownKey('watchdog:web-down'))).toBe(false);
    expect(store.has(buildAlertOpenKey('watchdog:web-down'))).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

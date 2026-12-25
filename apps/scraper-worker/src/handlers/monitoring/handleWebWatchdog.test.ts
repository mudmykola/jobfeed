import type { SlackKvStore } from '@jobfeed/shared';
import { describe, expect, it, vi } from 'vitest';
import { handleWebWatchdog } from './handleWebWatchdog.ts';

function createKv(): SlackKvStore {
  const map = new Map<string, string>();
  return {
    async get(key) {
      return map.get(key) ?? null;
    },
    async put(key, val) {
      map.set(key, val);
    },
    async delete(key) {
      map.delete(key);
    }
  };
}

describe('handleWebWatchdog', () => {
  it('alerts on Error 1102 or non-200 response and resolves once all 4 probes return 200', async () => {
    const kv = createKv();
    const slackCalls: Array<{ text: string }> = [];
    const webhookUrl = 'https://hooks.slack.com/services/T00/B00/TEST';

    let simulate1102 = true;
    const mockFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url === webhookUrl) {
        slackCalls.push(JSON.parse(String(init?.body)) as { text: string });
        return new Response('ok', { status: 200 });
      }
      const headers = (init?.headers ?? {}) as Record<string, string>;
      if (simulate1102 && headers.Cookie?.includes('jobfeed_profile')) {
        return new Response('Error 1102: Worker exceeded resource limits', { status: 530 });
      }
      return new Response('<html>OK</html>', { status: 200 });
    });

    // Run 1: profile-cookie probe hits Error 1102 -> sends critical alert
    const downReport = await handleWebWatchdog({
      webAppUrl: 'https://jobfeed-web.example.workers.dev',
      webhookUrl,
      kv,
      fetchFn: mockFetch as unknown as typeof fetch
    });
    expect(downReport.ok).toBe(false);
    expect(downReport.probes).toHaveLength(4);
    expect(downReport.alert?.sent).toBe(true);
    expect(slackCalls[0]?.text).toContain('CRITICAL');
    expect(slackCalls[0]?.text).toContain('1102');

    // Run 2: fixed -> all 4 probes 200 -> sends RESOLVED
    simulate1102 = false;
    const upReport = await handleWebWatchdog({
      webAppUrl: 'https://jobfeed-web.example.workers.dev',
      webhookUrl,
      kv,
      fetchFn: mockFetch as unknown as typeof fetch
    });
    expect(upReport.ok).toBe(true);
    expect(upReport.alert?.sent).toBe(true);
    expect(slackCalls[1]?.text).toContain('RESOLVED');

    // Run 3: still healthy -> no duplicate resolved spam
    const quietReport = await handleWebWatchdog({
      webAppUrl: 'https://jobfeed-web.example.workers.dev',
      webhookUrl,
      kv,
      fetchFn: mockFetch as unknown as typeof fetch
    });
    expect(quietReport.ok).toBe(true);
    expect(quietReport.alert).toEqual({ sent: false, reason: 'no_open_incident' });
    expect(slackCalls).toHaveLength(2);
  });

  it('uses Cloudflare Service Binding (webService) for probes when provided', async () => {
    const kv = createKv();
    const serviceFetch = vi.fn(async () => new Response('<html>OK</html>', { status: 200 }));
    const publicFetch = vi.fn(async () => new Response('Should not be called', { status: 404 }));

    const report = await handleWebWatchdog({
      webAppUrl: 'https://jobfeed-web.example.workers.dev',
      webService: { fetch: serviceFetch as unknown as Fetcher['fetch'] },
      webhookUrl: null,
      kv,
      fetchFn: publicFetch as unknown as typeof fetch
    });

    expect(report.ok).toBe(true);
    expect(serviceFetch).toHaveBeenCalledTimes(4);
    expect(publicFetch).not.toHaveBeenCalled();
  });
});

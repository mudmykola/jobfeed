import { describe, expect, it, vi } from 'vitest';
import { FeedRealtimeHub } from './FeedRealtimeHub.ts';

function createMockDurableState() {
  const storageMap = new Map<string, unknown>();
  const sockets: Array<{ send: ReturnType<typeof vi.fn>; close: ReturnType<typeof vi.fn> }> = [];

  const state = {
    storage: {
      get: vi.fn(async (key: string) => storageMap.get(key)),
      put: vi.fn(async (key: string, value: unknown) => {
        storageMap.set(key, value);
      })
    },
    getWebSockets: vi.fn(() => sockets as unknown as WebSocket[]),
    acceptWebSocket: vi.fn((ws: unknown) => {
      sockets.push(ws as { send: ReturnType<typeof vi.fn>; close: ReturnType<typeof vi.fn> });
    }),
    setWebSocketAutoResponse: vi.fn()
  } as unknown as DurableObjectState;

  return { state, sockets, storageMap };
}

describe('FeedRealtimeHub', () => {
  it('persists last scrape_run event and broadcasts to all active sockets', async () => {
    const { state, sockets } = createMockDurableState();
    const s1 = { send: vi.fn(), close: vi.fn() };
    const s2 = {
      send: vi.fn(() => {
        throw new Error('broken pipe');
      }),
      close: vi.fn()
    };
    sockets.push(s1, s2);

    const hub = new FeedRealtimeHub(state);
    const event = {
      type: 'scrape_run' as const,
      source: 'djinni' as const,
      status: 'success' as const,
      jobsFound: 18,
      jobsCreated: 4,
      durationMs: 950,
      finishedAt: 1798301000000
    };

    const res = await hub.fetch(
      new Request('https://realtime-hub.internal/broadcast', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(event)
      })
    );

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, delivered: 1 });
    expect(s1.send).toHaveBeenCalledWith(JSON.stringify(event));
    expect(s2.close).toHaveBeenCalled();

    const statusRes = await hub.fetch(new Request('https://realtime-hub.internal/status'));
    expect(await statusRes.json()).toEqual({
      ok: true,
      connectedClients: 2,
      lastEvent: event
    });
  });

  it('rejects malformed broadcast payloads with 400 and replies pong to ping messages', async () => {
    const { state } = createMockDurableState();
    const hub = new FeedRealtimeHub(state);

    const badRes = await hub.fetch(
      new Request('https://realtime-hub.internal/broadcast', {
        method: 'POST',
        body: JSON.stringify({ type: 'invalid' })
      })
    );
    expect(badRes.status).toBe(400);

    const ws = { send: vi.fn(), close: vi.fn() } as unknown as WebSocket;
    hub.webSocketMessage(ws, 'ping');
    expect((ws as unknown as { send: ReturnType<typeof vi.fn> }).send).toHaveBeenCalledWith('pong');
  });
});

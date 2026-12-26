import {
  parseRealtimeServerMessage,
  type RealtimeConnectedEvent,
  type RealtimeScrapeRunEvent
} from '@jobfeed/shared';

const MAX_CONNECTED_CLIENTS = 500;
const LAST_EVENT_STORAGE_KEY = 'last_scrape_run_event';

/**
 * Cloudflare Durable Object (SQLite-backed + WebSocket Hibernation API).
 * Тримає підключені браузери без витрат compute duration під час сну
 * та розсилає push-події `scrape_run` одразу після запису нових вакансій у D1.
 */
export class FeedRealtimeHub {
  private readonly state: DurableObjectState;

  constructor(state: DurableObjectState) {
    this.state = state;
    // Автоматична відповідь на keepalive "ping" без пробудження Durable Object із hibernation
    if (
      typeof this.state.setWebSocketAutoResponse === 'function' &&
      typeof WebSocketRequestResponsePair !== 'undefined'
    ) {
      this.state.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    }
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);

    if (request.method === 'POST' && url.pathname === '/broadcast') {
      const raw = await request.text();
      const parsed = parseRealtimeServerMessage(raw);
      if (!parsed || parsed.type !== 'scrape_run') {
        return Response.json({ ok: false, error: 'Invalid scrape_run event' }, { status: 400 });
      }

      await this.state.storage.put(LAST_EVENT_STORAGE_KEY, parsed);
      const delivered = this.broadcastToClients(parsed);
      return Response.json({ ok: true, delivered });
    }

    if (request.method === 'GET' && url.pathname === '/status') {
      const lastEvent = (await this.state.storage.get<RealtimeScrapeRunEvent>(LAST_EVENT_STORAGE_KEY)) ?? null;
      return Response.json({
        ok: true,
        connectedClients: this.state.getWebSockets().length,
        lastEvent
      });
    }

    if (request.headers.get('upgrade')?.toLowerCase() === 'websocket') {
      const activeSockets = this.state.getWebSockets();
      if (activeSockets.length >= MAX_CONNECTED_CLIENTS) {
        return new Response('Realtime hub capacity reached', { status: 503 });
      }

      const pair = new WebSocketPair();
      const client = pair[0];
      const server = pair[1];

      this.state.acceptWebSocket(server);

      const lastEvent = (await this.state.storage.get<RealtimeScrapeRunEvent>(LAST_EVENT_STORAGE_KEY)) ?? null;
      const welcome: RealtimeConnectedEvent = {
        type: 'connected',
        connectedClients: activeSockets.length + 1,
        lastEvent,
        serverTime: Date.now()
      };

      try {
        server.send(JSON.stringify(welcome));
      } catch {
        // Клієнт міг закрити сокет під час handshake
      }

      return new Response(null, { status: 101, webSocket: client });
    }

    return Response.json({ error: 'Not Found' }, { status: 404 });
  }

  webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): void {
    if (typeof message === 'string' && message === 'ping') {
      try {
        ws.send('pong');
      } catch {
        this.safeClose(ws);
      }
    }
  }

  webSocketClose(ws: WebSocket): void {
    this.safeClose(ws);
  }

  webSocketError(ws: WebSocket): void {
    this.safeClose(ws);
  }

  private broadcastToClients(event: RealtimeScrapeRunEvent): number {
    const serialized = JSON.stringify(event);
    let delivered = 0;

    for (const socket of this.state.getWebSockets()) {
      try {
        socket.send(serialized);
        delivered += 1;
      } catch {
        this.safeClose(socket);
      }
    }

    return delivered;
  }

  private safeClose(ws: WebSocket): void {
    try {
      ws.close(1000, 'Closed');
    } catch {
      // Ігноруємо вже закритий сокет
    }
  }
}

export const GLOBAL_REALTIME_HUB_NAME = 'global-feed';

export async function broadcastScrapeRunEvent(
  hubNamespace: DurableObjectNamespace | undefined,
  event: RealtimeScrapeRunEvent
): Promise<void> {
  if (!hubNamespace) return;

  try {
    const id = hubNamespace.idFromName(GLOBAL_REALTIME_HUB_NAME);
    const stub = hubNamespace.get(id);
    await stub.fetch('https://realtime-hub.internal/broadcast', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(event)
    });
  } catch {
    // Realtime push ніколи не має ламати основний пайплайн парсингу
  }
}

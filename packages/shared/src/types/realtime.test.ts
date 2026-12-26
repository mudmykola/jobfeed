import { describe, expect, it } from 'vitest';
import { parseRealtimeServerMessage } from './realtime.ts';

describe('parseRealtimeServerMessage', () => {
  it('parses valid scrape_run push events', () => {
    const msg = parseRealtimeServerMessage(
      JSON.stringify({
        type: 'scrape_run',
        source: 'djinni',
        status: 'success',
        jobsFound: 24,
        jobsCreated: 3,
        durationMs: 1420,
        finishedAt: 1798300000000
      })
    );

    expect(msg).toEqual({
      type: 'scrape_run',
      source: 'djinni',
      status: 'success',
      jobsFound: 24,
      jobsCreated: 3,
      durationMs: 1420,
      finishedAt: 1798300000000
    });
  });

  it('parses connected handshake with optional lastEvent', () => {
    const msg = parseRealtimeServerMessage(
      JSON.stringify({
        type: 'connected',
        connectedClients: 2,
        lastEvent: null,
        serverTime: 1798300000000
      })
    );

    expect(msg).toEqual({
      type: 'connected',
      connectedClients: 2,
      lastEvent: null,
      serverTime: 1798300000000
    });
  });

  it('rejects invalid JSON, unknown sources, or malformed payloads', () => {
    expect(parseRealtimeServerMessage('pong')).toBeNull();
    expect(parseRealtimeServerMessage('{bad')).toBeNull();
    expect(
      parseRealtimeServerMessage(
        JSON.stringify({
          type: 'scrape_run',
          source: 'unknown_board',
          status: 'success',
          jobsFound: 1,
          jobsCreated: 1,
          durationMs: 100,
          finishedAt: 1798300000000
        })
      )
    ).toBeNull();
  });
});

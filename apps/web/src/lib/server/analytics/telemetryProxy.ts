export const MAX_TELEMETRY_BODY_BYTES = 65_536;
export const MAX_TELEMETRY_EVENTS_PER_BATCH = 50;

const AMPLITUDE_EU_HTTP_API = 'https://api.eu.amplitude.com/2/httpapi';
const AMPLITUDE_US_HTTP_API = 'https://api2.amplitude.com/2/httpapi';
const SYNC_KEY_PATTERN = /([?&]syncKey=)[^&\s#]+/gi;

export function resolveAmplitudeEndpoint(zone?: string | null): string {
  const normalized = (zone ?? 'EU').trim().toUpperCase();
  return normalized === 'US' ? AMPLITUDE_US_HTTP_API : AMPLITUDE_EU_HTTP_API;
}

export function isAllowedTelemetryOrigin(request: Request, url: URL): boolean {
  const origin = request.headers.get('origin');
  if (origin) {
    return origin === url.origin;
  }

  const referer = request.headers.get('referer');
  if (referer) {
    try {
      return new URL(referer).origin === url.origin;
    } catch {
      return false;
    }
  }

  // Запити без Origin/Referer блокуємо, щоб зовнішні скрипти не зловживали проксі
  return false;
}

function redactSyncKeyValue(value: unknown): unknown {
  if (typeof value === 'string') {
    return value.replace(SYNC_KEY_PATTERN, '$1[redacted]');
  }
  if (Array.isArray(value)) {
    return value.map(redactSyncKeyValue);
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      if (k.toLowerCase() === 'synckey') continue;
      out[k] = redactSyncKeyValue(v);
    }
    return out;
  }
  return value;
}

export type PreparePayloadResult =
  | { ok: true; body: string; eventCount: number }
  | { ok: false; status: number; error: string };

export function prepareAmplitudePayload(
  rawBody: string,
  apiKey: string
): PreparePayloadResult {
  if (!rawBody || rawBody.length > MAX_TELEMETRY_BODY_BYTES) {
    return { ok: false, status: 413, error: 'Payload too large or empty' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawBody);
  } catch {
    return { ok: false, status: 400, error: 'Invalid JSON payload' };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, status: 400, error: 'Payload must be a JSON object' };
  }

  const record = parsed as Record<string, unknown>;
  if (!Array.isArray(record.events) || record.events.length === 0) {
    return { ok: false, status: 400, error: 'Missing events array' };
  }

  if (record.events.length > MAX_TELEMETRY_EVENTS_PER_BATCH) {
    return { ok: false, status: 400, error: 'Too many events in batch' };
  }

  const sanitizedEvents = record.events.map((ev) => {
    if (!ev || typeof ev !== 'object' || Array.isArray(ev)) return ev;
    const eventObj = ev as Record<string, unknown>;
    return {
      ...eventObj,
      ...(eventObj.event_properties
        ? { event_properties: redactSyncKeyValue(eventObj.event_properties) }
        : {}),
      ...(eventObj.user_properties
        ? { user_properties: redactSyncKeyValue(eventObj.user_properties) }
        : {})
    };
  });

  const forwarded: Record<string, unknown> = {
    ...record,
    api_key: apiKey,
    events: sanitizedEvents
  };

  return {
    ok: true,
    body: JSON.stringify(forwarded),
    eventCount: sanitizedEvents.length
  };
}

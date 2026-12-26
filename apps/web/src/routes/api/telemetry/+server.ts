import type { RequestHandler } from './$types';
import {
  MAX_TELEMETRY_BODY_BYTES,
  isAllowedTelemetryOrigin,
  prepareAmplitudePayload,
  resolveAmplitudeEndpoint
} from '$lib/server/analytics/telemetryProxy';

export const POST: RequestHandler = async ({ request, url, platform }) => {
  const apiKey = platform?.env?.AMPLITUDE_API_KEY?.trim();
  if (!apiKey) {
    return new Response(null, { status: 204 });
  }

  if (!isAllowedTelemetryOrigin(request, url)) {
    return new Response(JSON.stringify({ error: 'Forbidden origin' }), {
      status: 403,
      headers: { 'content-type': 'application/json' }
    });
  }

  const contentLength = Number(request.headers.get('content-length') ?? 0);
  if (Number.isFinite(contentLength) && contentLength > MAX_TELEMETRY_BODY_BYTES) {
    return new Response(JSON.stringify({ error: 'Payload too large' }), {
      status: 413,
      headers: { 'content-type': 'application/json' }
    });
  }

  const rawBody = await request.text();
  const prepared = prepareAmplitudePayload(rawBody, apiKey);
  if (!prepared.ok) {
    return new Response(JSON.stringify({ error: prepared.error }), {
      status: prepared.status,
      headers: { 'content-type': 'application/json' }
    });
  }

  const endpoint = resolveAmplitudeEndpoint(platform?.env?.AMPLITUDE_SERVER_ZONE);

  try {
    const upstream = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        accept: '*/*'
      },
      body: prepared.body
    });

    const responseText = await upstream.text();
    return new Response(responseText, {
      status: upstream.status,
      headers: {
        'content-type': upstream.headers.get('content-type') ?? 'application/json',
        'cache-control': 'no-store'
      }
    });
  } catch {
    return new Response(JSON.stringify({ error: 'Upstream telemetry error' }), {
      status: 502,
      headers: { 'content-type': 'application/json', 'cache-control': 'no-store' }
    });
  }
};

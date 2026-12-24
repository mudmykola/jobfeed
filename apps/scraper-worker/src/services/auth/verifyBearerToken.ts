function timingSafeEqualString(a: string, b: string): boolean {
  const encoder = new TextEncoder();
  const aBytes = encoder.encode(a);
  const bBytes = encoder.encode(b);
  if (aBytes.length !== bBytes.length) return false;
  let diff = 0;
  for (let i = 0; i < aBytes.length; i += 1) {
    diff |= (aBytes[i] ?? 0) ^ (bBytes[i] ?? 0);
  }
  return diff === 0;
}

/**
 * Перевіряє Authorization: Bearer <token> у constant-time режимі.
 * Повертає Response з 503/401 при помилці або null, якщо доступ дозволено.
 */
export function requireBearerToken(
  request: Request,
  expectedTokenRaw: string | undefined
): Response | null {
  const expectedToken = expectedTokenRaw?.trim();
  if (!expectedToken) {
    return Response.json(
      { ok: false, error: 'INGEST_TOKEN secret is not configured on worker' },
      { status: 503 }
    );
  }

  const authHeader = request.headers.get('authorization') ?? '';
  const bearerMatch = authHeader.match(/^Bearer\s+(.+)$/i);
  const providedToken = bearerMatch?.[1]?.trim() ?? '';

  if (!providedToken || !timingSafeEqualString(providedToken, expectedToken)) {
    return Response.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
  }

  return null;
}

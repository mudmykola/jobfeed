import { describe, expect, it } from 'vitest';
import { HttpFetchError, isRetryableError } from './fetchHtml.ts';

describe('HttpFetchError & retry classification', () => {
  it('marks 401/403/404 as non-retryable to avoid queue retry storms', () => {
    expect(isRetryableError(new HttpFetchError(403, 'https://jobs.dou.ua/vacancies/feeds/'))).toBe(false);
    expect(isRetryableError(new HttpFetchError(404, 'https://example.com/missing'))).toBe(false);
    expect(isRetryableError(new HttpFetchError(401, 'https://example.com/private'))).toBe(false);
  });

  it('marks 429, 5xx and generic network errors as retryable', () => {
    expect(isRetryableError(new HttpFetchError(429, 'https://djinni.co/jobs/'))).toBe(true);
    expect(isRetryableError(new HttpFetchError(502, 'https://djinni.co/jobs/'))).toBe(true);
    expect(isRetryableError(new HttpFetchError(503, 'https://djinni.co/jobs/'))).toBe(true);
    expect(isRetryableError(new Error('network timeout'))).toBe(true);
  });
});

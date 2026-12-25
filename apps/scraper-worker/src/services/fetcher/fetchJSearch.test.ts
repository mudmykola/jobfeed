import { describe, expect, it, vi } from 'vitest';
import { buildJSearchRequestParams, fetchLinkedInViaJSearch } from './fetchJSearch.ts';

describe('fetchJSearch', () => {
  it('maps LinkedIn search URL parameters to JSearch query params accurately', () => {
    const uaParams = buildJSearchRequestParams(
      'https://www.linkedin.com/jobs/search/?keywords=Shopify%20Liquid&location=Ukraine&f_WT=2&f_TPR=r604800'
    );
    expect(uaParams).toEqual({
      query: 'Shopify Liquid in Ukraine',
      page: '1',
      num_pages: '1',
      date_posted: 'week',
      remote_jobs_only: 'true',
      country: 'ua'
    });

    const euParams = buildJSearchRequestParams(
      'https://www.linkedin.com/jobs/search/?keywords=Shopify%20Developer&location=European%20Union&f_WT=2&f_TPR=r86400'
    );
    expect(euParams).toEqual({
      query: 'Shopify Developer in European Union',
      page: '1',
      num_pages: '1',
      date_posted: 'today',
      remote_jobs_only: 'true'
    });
    expect(euParams.country).toBeUndefined();
  });

  it('sends RapidAPI headers and returns raw JSON payload on HTTP 200', async () => {
    const payload = JSON.stringify({ status: 'OK', data: [{ job_id: 'abc', job_title: 'Vue Dev' }] });
    const mockFetch = vi.fn().mockResolvedValue(
      new Response(payload, {
        status: 200,
        headers: { 'content-type': 'application/json' }
      })
    );

    const res = await fetchLinkedInViaJSearch(
      'https://www.linkedin.com/jobs/search/?keywords=Vue%20Nuxt&location=Ukraine&f_WT=2&f_TPR=r604800',
      {
        apiKey: 'test-rapidapi-key',
        fetchFn: mockFetch
      }
    );

    expect(res).toBe(payload);
    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [calledUrl, init] = mockFetch.mock.calls[0]!;
    expect(String(calledUrl)).toContain('https://jsearch.p.rapidapi.com/search?');
    expect(String(calledUrl)).toContain('query=Vue+Nuxt+in+Ukraine');
    expect(String(calledUrl)).toContain('remote_jobs_only=true');
    expect(String(calledUrl)).toContain('country=ua');
    expect((init?.headers as Record<string, string>)['x-rapidapi-key']).toBe('test-rapidapi-key');
  });

  it('throws HttpFetchError(429) with Retry-After when RapidAPI quota is exceeded', async () => {
    const mockFetch = vi.fn().mockResolvedValue(
      new Response('Too Many Requests', {
        status: 429,
        headers: { 'retry-after': '3600' }
      })
    );

    await expect(
      fetchLinkedInViaJSearch('https://www.linkedin.com/jobs/search/?keywords=Shopify', {
        apiKey: 'test-key',
        fetchFn: mockFetch
      })
    ).rejects.toMatchObject({
      status: 429,
      retryAfterSeconds: 3600
    });
  });
});

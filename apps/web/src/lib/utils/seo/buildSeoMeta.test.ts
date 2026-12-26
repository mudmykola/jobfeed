import { describe, expect, it } from 'vitest';
import {
  buildCanonicalUrl,
  buildHomeJsonLd,
  buildSeoMeta,
  hasNonCanonicalQuery,
  normalizeSiteOrigin,
  resolveWorkersDevRedirect,
  serializeJsonLd
} from './buildSeoMeta.ts';

describe('buildSeoMeta', () => {
  it('builds clean canonical, indexable robots, OG, Twitter, and JSON-LD for canonical home page', () => {
    const jsonLd = buildHomeJsonLd('https://jobfeed.dev/', 140);
    const meta = buildSeoMeta({
      origin: 'https://jobfeed.dev/',
      pathname: '/',
      searchParams: new URLSearchParams(),
      title: 'JobFeed — Розумний агрегатор IT-вакансій',
      description: 'Опис стрічки',
      jsonLd
    });

    expect(meta.canonical).toBe('https://jobfeed.dev/');
    expect(meta.robots).toBe('index, follow');
    expect(meta.ogUrl).toBe('https://jobfeed.dev/');
    expect(meta.ogImage).toBe('https://jobfeed.dev/og-image.jpg');
    expect(meta.twitterCard).toBe('summary_large_image');
    expect(meta.jsonLdScript).toContain('Person');
    expect(meta.jsonLdScript).toContain('Mykola Mudd');
    expect(meta.jsonLdScript).toContain('https://mykolamud.pp.ua/');
    expect(meta.jsonLdScript).toContain('https://jobfeed.dev/author-avatar.jpg');
    expect(meta.jsonLdScript).toContain('https://www.linkedin.com/in/mud-developer/');
    expect(meta.jsonLdScript).toContain('https://t.me/mudwebdev');
    expect(meta.jsonLdScript).toContain('WebSite');
    expect(meta.jsonLdScript).toContain('WebApplication');
    expect(meta.jsonLdScript).toContain('140+');
  });

  it('marks filtered or syncKey URLs as noindex and strips query params from canonical', () => {
    expect(hasNonCanonicalQuery(new URLSearchParams('page=1'))).toBe(false);
    expect(hasNonCanonicalQuery(new URLSearchParams('page=2'))).toBe(true);
    expect(hasNonCanonicalQuery(new URLSearchParams('syncKey=JF-1111-2222-3333'))).toBe(true);
    expect(hasNonCanonicalQuery(new URLSearchParams('q=shopify&workFormat=remote'))).toBe(true);

    const meta = buildSeoMeta({
      origin: 'https://jobfeed.dev',
      pathname: '/',
      searchParams: new URLSearchParams('q=vue&page=2'),
      title: 'JobFeed',
      description: 'Опис',
      jsonLd: buildHomeJsonLd('https://jobfeed.dev', 50)
    });

    expect(meta.canonical).toBe('https://jobfeed.dev/');
    expect(meta.robots).toBe('noindex, nofollow');
    expect(meta.jsonLdScript).toBeNull();
  });

  it('normalizes trailing slashes and escapes < in serialized JSON-LD against script injection', () => {
    expect(buildCanonicalUrl('https://jobfeed.dev///', '/tracker/')).toBe(
      'https://jobfeed.dev/tracker'
    );
    const serialized = serializeJsonLd({ text: '</script><script>alert(1)</script>' });
    expect(serialized).not.toContain('</script>');
    expect(serialized).toContain('\\u003c/script>');
  });

  it('redirects legacy *.workers.dev requests to canonical custom domain preserving path and query', () => {
    expect(normalizeSiteOrigin('')).toBe('https://jobfeed.pp.ua');
    expect(
      resolveWorkersDevRedirect(
        new URL('https://jobfeed-web.sonysmile999.workers.dev/tracker?tab=board'),
        'https://jobfeed.pp.ua'
      )
    ).toBe('https://jobfeed.pp.ua/tracker?tab=board');
    expect(
      resolveWorkersDevRedirect(new URL('https://jobfeed.pp.ua/tracker'), 'https://jobfeed.pp.ua')
    ).toBeNull();
    expect(
      resolveWorkersDevRedirect(new URL('http://localhost:5173/'), 'https://jobfeed.pp.ua')
    ).toBeNull();
  });
});

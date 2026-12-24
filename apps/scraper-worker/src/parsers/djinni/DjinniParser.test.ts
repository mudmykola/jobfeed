import { describe, expect, it } from 'vitest';
import { DjinniParser } from './DjinniParser.ts';

const SAMPLE_DJINNI_HTML = `
<div id="job-item-862168" class="job-item py-2 border-bottom">
  <div class="card-link fs-5 rounded-2 p-2 d-flex flex-column gap-2">
    <a href="/jobs/862168-senior-svelte-developer/" class="job_item__header-link">
      <header class="row gx-2 align-items-start">
        <div class="col">
          <div class="d-flex">
            <h2 class="job-item__position fs-4 m-0">Senior Svelte / TypeScript Developer</h2>
            <span class="text-success fw-medium">$4000 – $5500</span>
          </div>
          <div>
            <span class="fs-5 text-secondary fw-medium">NovaEdge</span>
          </div>
        </div>
      </header>
    </a>
    <div class="fw-medium text-gray-800">
      <span>Тільки віддалено</span>
      <span class="location-text">Весь світ</span>
      <span>4 роки досвіду</span>
    </div>
    <div class="job-item__tags">
      <span class="badge badge-job-tag">Продуктова компанія</span>
    </div>
    <div id="job-description-862168">
      <span class="js-truncated-text">Робота над SvelteKit SaaS-платформою &amp; API...</span>
      <span class="js-original-text d-none"><p>Робота над <strong>SvelteKit</strong> SaaS-платформою &amp; Cloudflare API.</p></span>
    </div>
    <div>
      <span data-bs-toggle="tooltip" title="19:24 23.12.2026">оновлено 7 год. тому</span>
    </div>
  </div>
</div>
`;

describe('DjinniParser', () => {
  it('extracts normalized jobs from current Djinni HTML structure', () => {
    const parser = new DjinniParser();
    const jobs = parser.parse(SAMPLE_DJINNI_HTML, 'https://djinni.co/jobs/');

    expect(jobs).toHaveLength(1);
    const job = jobs[0]!;
    expect(job.source).toBe('djinni');
    expect(job.externalId).toBe('djinni-862168');
    expect(job.title).toBe('Senior Svelte / TypeScript Developer');
    expect(job.company).toBe('NovaEdge');
    expect(job.salaryMin).toBe(4000);
    expect(job.salaryMax).toBe(5500);
    expect(job.currency).toBe('USD');
    expect(job.location).toBe('Віддалено • Весь світ');
    expect(job.experienceYears).toBe(4);
    expect(job.tags).toEqual(
      expect.arrayContaining(['Продуктова компанія', 'Svelte', 'Cloudflare', 'TypeScript', 'Remote'])
    );
    expect(job.url).toBe('https://djinni.co/jobs/862168-senior-svelte-developer/');
    expect(job.descriptionSnippet).toContain('SvelteKit SaaS-платформою & API');
    expect(job.publishedAt.getFullYear()).toBe(2026);
    expect(job.publishedAt.getMonth()).toBe(11);
    expect(job.publishedAt.getDate()).toBe(23);
  });

  it('filters out non-developer manager/growth roles while keeping Shopify developers', () => {
    const parser = new DjinniParser();
    const html = `
      <div id="job-item-1" class="job-item">
        <a href="/jobs/1-shopify-pm/" class="job_item__header-link">
          <h2 class="job-item__position">Shopify Project Manager</h2>
        </a>
      </div>
      <div id="job-item-2" class="job-item">
        <a href="/jobs/2-growth-mgr/" class="job_item__header-link">
          <h2 class="job-item__position">D2C Growth Manager (Shopify / Meta Ads)</h2>
        </a>
      </div>
      <div id="job-item-3" class="job-item">
        <a href="/jobs/3-shopify-dev/" class="job_item__header-link">
          <h2 class="job-item__position">E-commerce Developer (Shopify / Liquid)</h2>
        </a>
      </div>
    `;

    const jobs = parser.parse(html, 'https://djinni.co/jobs/');
    expect(jobs).toHaveLength(1);
    expect(jobs[0]!.externalId).toBe('djinni-3');
    expect(jobs[0]!.title).toBe('E-commerce Developer (Shopify / Liquid)');
  });
});

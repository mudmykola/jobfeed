import { describe, expect, it } from 'vitest';
import { HappyMondayParser } from './HappyMondayParser.ts';

const SAMPLE_HAPPYMONDAY_HTML = `
<div class="job_card" data-post-id="2147722">
  <div class="job_card_top vacancies__search-item__top">
    <div class="vacancies__search-item__titles">
      <div class="job_card__title">
        <a target="_blank" href="/jobs/2147722">Senior Frontend Engineer at ClickUp</a>
      </div>
      <span>ClickUp</span>
      <div class="mgtp10">
        <span class="job_plate _jobsalary hm_blue">$5000–7000 / monthly</span>
      </div>
    </div>
  </div>
  <div class="job_card_inner">
    <div class="job_plate_row">
      <span class="job_plate _jobremote">Remote</span>
      <span class="job_plate _joblevel">senior</span>
    </div>
  </div>
  <div class="job_card_inner vacancies__search-item__text"></div>
  <div class="job_card_footer">
    <div class="job_plate job_timing hm_tooltip_label">
      <div class="hm_tooltip_box"><span>Last updated</span></div>
      3 days ago
    </div>
  </div>
</div>

<div class="job_card" data-post-id="2147999">
  <div class="vacancies__search-item__titles">
    <div class="job_card__title">
      <a href="/jobs/2147999">Marketing Manager</a>
    </div>
    <a class="job_card_company"><span>SomeBrand</span></a>
  </div>
</div>
`;

const SAMPLE_DETAIL_HTML = `
<div class="single-vacancy__text main-text js__main-text" itemprop="description">
  <p>We are building a headless e-commerce platform with <strong>Vue 3</strong>, Nuxt and TypeScript.</p>
  <ul>
    <li>4+ years of frontend experience</li>
    <li>Experience with Shopify Storefront API and Tailwind CSS</li>
  </ul>
</div>
`;

describe('HappyMondayParser', () => {
  it('parses Happy Monday job cards and skips non-dev roles', () => {
    const parser = new HappyMondayParser();
    const jobs = parser.parse(
      SAMPLE_HAPPYMONDAY_HTML,
      'https://happymonday.jobs/jobs-search/frontend-developer'
    );

    expect(jobs).toHaveLength(1);
    const job = jobs[0]!;
    expect(job.source).toBe('happymonday');
    expect(job.externalId).toBe('happymonday-2147722');
    expect(job.title).toBe('Senior Frontend Engineer');
    expect(job.company).toBe('ClickUp');
    expect(job.salaryMin).toBe(5000);
    expect(job.salaryMax).toBe(7000);
    expect(job.currency).toBe('USD');
    expect(job.location).toBe('Віддалено');
    expect(job.experienceYears).toBe(5);
    expect(job.url).toBe('https://happymonday.jobs/jobs/2147722');
    expect(job.tags).toContain('Remote');
  });

  it('enriches job description, stack tags, and experience from detail HTML', () => {
    const parser = new HappyMondayParser();
    const [baseJob] = parser.parse(
      SAMPLE_HAPPYMONDAY_HTML,
      'https://happymonday.jobs/jobs-search/frontend-developer'
    );

    const enriched = parser.enrichJobFromDetailHtml(baseJob!, SAMPLE_DETAIL_HTML);
    expect(enriched.fullDescription).toContain('Vue 3, Nuxt and TypeScript');
    expect(enriched.experienceYears).toBe(4);
    expect(enriched.tags).toEqual(
      expect.arrayContaining(['Vue', 'Nuxt', 'TypeScript', 'Shopify', 'Tailwind', 'Remote'])
    );
  });
});

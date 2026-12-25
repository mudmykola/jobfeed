import { describe, expect, it } from 'vitest';
import {
  LinkedInParser,
  normalizeLinkedInSearchUrl,
  toPublicLinkedInSearchUrl
} from './LinkedInParser.ts';

const SAMPLE_LINKEDIN_HTML = `
<li>
  <div class="base-card base-search-card job-search-card" data-entity-urn="urn:li:jobPosting:4503446377">
    <a class="base-card__full-link" href="https://www.linkedin.com/jobs/view/shopify-theme-developer-4503446377?position=1&refId=abc">
      <span class="sr-only">Shopify Theme Developer</span>
    </a>
    <div class="base-search-card__info">
      <h3 class="base-search-card__title">Shopify Theme Developer</h3>
      <h4 class="base-search-card__subtitle">
        <a href="https://www.linkedin.com/company/nordic-commerce">Nordic Commerce</a>
      </h4>
      <div class="base-search-card__metadata">
        <span class="job-search-card__location">European Union</span>
        <span class="job-search-card__salary-info">$4,000 - $5,500</span>
        <time class="job-search-card__listdate" datetime="2026-12-22">2 days ago</time>
      </div>
    </div>
  </div>
</li>
<li>
  <div class="base-card base-search-card job-search-card" data-entity-urn="urn:li:jobPosting:4503449999">
    <a class="base-card__full-link" href="https://www.linkedin.com/jobs/view/growth-manager-4503449999"></a>
    <div class="base-search-card__info">
      <h3 class="base-search-card__title">D2C Growth Manager</h3>
      <h4 class="base-search-card__subtitle">BrandX</h4>
    </div>
  </div>
</li>
`;

const SAMPLE_DETAIL_HTML = `
<div class="show-more-less-html__markup">
  <p>We are hiring a <strong>Shopify</strong> developer with 3+ years of experience in Liquid, Vue 3, TypeScript and Tailwind CSS.</p>
</div>
`;

describe('LinkedInParser', () => {
  it('normalizes standard LinkedIn search URLs to public guest API URLs and back', () => {
    const normalized = normalizeLinkedInSearchUrl(
      'https://www.linkedin.com/jobs/search/?keywords=Shopify&location=Ukraine&f_WT=2'
    );
    expect(normalized).toBe(
      'https://www.linkedin.com/jobs-guest/jobs/api/seeMoreJobPostings/search?keywords=Shopify&location=Ukraine&f_WT=2&start=0'
    );
    expect(toPublicLinkedInSearchUrl(normalized)).toBe(
      'https://www.linkedin.com/jobs/search/?keywords=Shopify&location=Ukraine&f_WT=2'
    );
  });

  it('parses LinkedIn guest cards, strips tracking links, and filters non-dev roles', () => {
    const parser = new LinkedInParser();
    const jobs = parser.parse(
      SAMPLE_LINKEDIN_HTML,
      'https://www.linkedin.com/jobs-guest/jobs/api/seeMoreJobPostings/search?keywords=Shopify&f_WT=2&start=0'
    );

    expect(jobs).toHaveLength(1);
    const job = jobs[0]!;
    expect(job.source).toBe('linkedin');
    expect(job.externalId).toBe('linkedin-4503446377');
    expect(job.title).toBe('Shopify Theme Developer');
    expect(job.company).toBe('Nordic Commerce');
    expect(job.location).toBe('Віддалено • European Union');
    expect(job.salaryMin).toBe(4000);
    expect(job.salaryMax).toBe(5500);
    expect(job.url).toBe('https://www.linkedin.com/jobs/view/4503446377/');
    expect(parser.getDetailFetchUrl(job)).toBe(
      'https://www.linkedin.com/jobs-guest/jobs/api/jobPosting/4503446377'
    );
  });

  it('enriches LinkedIn job description and tags from guest detail endpoint', () => {
    const parser = new LinkedInParser();
    const [job] = parser.parse(
      SAMPLE_LINKEDIN_HTML,
      'https://www.linkedin.com/jobs-guest/jobs/api/seeMoreJobPostings/search?keywords=Shopify&f_WT=2&start=0'
    );

    const enriched = parser.enrichJobFromDetailHtml(job!, SAMPLE_DETAIL_HTML);
    expect(enriched.fullDescription).toContain('Liquid, Vue 3, TypeScript');
    expect(enriched.experienceYears).toBe(3);
    expect(enriched.tags).toEqual(
      expect.arrayContaining(['Shopify', 'Liquid', 'Vue', 'TypeScript', 'Tailwind', 'Remote'])
    );
  });

  it('parses JSearch /search-v2 JSON payload (data.jobs), prefers LinkedIn canonical URL, and converts annual salary to monthly', () => {
    const parser = new LinkedInParser();
    const jsearchJson = JSON.stringify({
      status: 'OK',
      data: {
        jobs: [
          {
            job_id: 'abc123XYZ',
            job_title: 'Senior Shopify & Vue Developer',
            employer_name: 'Nordic Shop',
            job_publisher: 'Indeed',
            job_apply_link: 'https://indeed.com/viewjob?jk=999',
            apply_options: [
              {
                publisher: 'LinkedIn',
                apply_link: 'https://www.linkedin.com/jobs/view/senior-shopify-4503999111?utm_campaign=google'
              }
            ],
            job_description:
              'Looking for a developer with 4+ years of experience in Shopify Liquid, Vue 3, Nuxt and TypeScript.',
            job_is_remote: true,
            job_posted_at_timestamp: 1798150000,
            job_location: 'Ukraine',
            job_min_salary: 48000,
            job_max_salary: 66000,
            job_salary_period: 'YEAR',
            job_salary_currency: 'USD'
          },
          {
            job_id: 'non-dev-1',
            job_title: 'Performance Marketing Manager',
            employer_name: 'AdCorp',
            job_apply_link: 'https://www.linkedin.com/jobs/view/4503999222/'
          }
        ]
      }
    });

    const jobs = parser.parse(
      jsearchJson,
      'https://www.linkedin.com/jobs/search/?keywords=Shopify&location=Ukraine&f_WT=2'
    );

    expect(jobs).toHaveLength(1);
    const job = jobs[0]!;
    expect(job.externalId).toBe('linkedin-4503999111');
    expect(job.url).toBe('https://www.linkedin.com/jobs/view/4503999111/');
    expect(job.company).toBe('Nordic Shop');
    expect(job.location).toBe('Віддалено • Ukraine');
    expect(job.salaryMin).toBe(4000);
    expect(job.salaryMax).toBe(5500);
    expect(job.currency).toBe('USD');
    expect(job.experienceYears).toBe(4);
    expect(job.fullDescription).toContain('Shopify Liquid, Vue 3, Nuxt');
    expect(job.tags).toEqual(
      expect.arrayContaining(['Shopify', 'Liquid', 'Vue', 'Nuxt', 'TypeScript', 'Remote'])
    );
  });

  it('produces identical deterministic externalId for non-LinkedIn JSearch jobs even when job_id rotates', () => {
    const parser = new LinkedInParser();
    const buildPayload = (rotatingJobId: string, applyLink: string) =>
      JSON.stringify({
        status: 'OK',
        data: {
          jobs: [
            {
              job_id: rotatingJobId,
              job_title: 'Remote Shopify Plus Developer — AI-Driven & High-Impact',
              employer_name: 'BlueStout.com - Ecommerce Experts',
              job_apply_link: applyLink,
              job_is_remote: true,
              job_description: 'Shopify Plus Liquid and JavaScript storefront engineering.'
            }
          ]
        }
      });

    const first = parser.parse(
      buildPayload('opaque-token-run-1', 'https://www.jobleads.com/us/job/bluestout?utm=run1'),
      'https://www.linkedin.com/jobs/search/?keywords=Shopify&f_WT=2'
    );
    const second = parser.parse(
      buildPayload('completely-different-token-run-2', 'https://www.glassdoor.com/job/bluestout?utm=run2'),
      'https://www.linkedin.com/jobs/search/?keywords=Shopify&f_WT=2'
    );

    expect(first).toHaveLength(1);
    expect(second).toHaveLength(1);
    expect(first[0]?.externalId).toMatch(/^jsearch-[0-9a-f]{16}$/);
    expect(first[0]?.externalId).toBe(second[0]?.externalId);
  });
});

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
});

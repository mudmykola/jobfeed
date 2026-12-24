import { describe, expect, it } from 'vitest';
import { DouParser } from './DouParser.ts';

const SAMPLE_DOU_HTML = `
<ul>
  <li class="l-vacancy">
    <div class="date">23 грудня 2026</div>
    <div class="title">
      <a class="vt" href="https://jobs.dou.ua/companies/krono/vacancies/190444/">
        Middle Front-End Engineer (TypeScript)
      </a>
      <strong>в <a class="company">Krono Studio</a></strong>
      <span class="salary">від $2800</span>
      <span class="cities">Київ, віддалено</span>
    </div>
    <div class="sh-info">
      Шукаємо інженера з досвідом 2 роки у React або Svelte та Tailwind.
    </div>
  </li>
</ul>
`;

const SAMPLE_DOU_RSS = `<?xml version="1.0" encoding="utf-8"?>
<rss version="2.0">
  <channel>
    <item>
      <title>Senior Front-End Developer (Svelte) в NovaTech, Київ, віддалено</title>
      <link>https://jobs.dou.ua/companies/novatech/vacancies/383648/?utm_source=jobsrss</link>
      <description>&lt;p&gt;Шукаємо інженера з досвідом 3 роки у TypeScript та Tailwind.&lt;/p&gt;</description>
      <pubDate>Wed, 23 Dec 2026 19:28:08 +0200</pubDate>
    </item>
  </channel>
</rss>`;

describe('DouParser', () => {
  it('extracts normalized jobs and Ukrainian date from DOU HTML', () => {
    const parser = new DouParser();
    const jobs = parser.parse(SAMPLE_DOU_HTML, 'https://jobs.dou.ua/vacancies/');

    expect(jobs).toHaveLength(1);
    const job = jobs[0]!;
    expect(job.source).toBe('dou');
    expect(job.externalId).toBe('dou-190444');
    expect(job.title).toBe('Middle Front-End Engineer (TypeScript)');
    expect(job.company).toBe('Krono Studio');
    expect(job.salaryMin).toBe(2800);
    expect(job.salaryMax).toBeNull();
    expect(job.currency).toBe('USD');
    expect(job.location).toBe('Київ, віддалено');
    expect(job.experienceYears).toBe(2);
    expect(job.tags).toEqual(expect.arrayContaining(['TypeScript', 'React', 'Svelte', 'Tailwind', 'Remote']));
    expect(job.publishedAt.getFullYear()).toBe(2026);
    expect(job.publishedAt.getMonth()).toBe(11);
    expect(job.publishedAt.getDate()).toBe(23);
  });

  it('extracts normalized jobs from official DOU RSS feed', () => {
    const parser = new DouParser();
    const jobs = parser.parse(SAMPLE_DOU_RSS, 'https://jobs.dou.ua/vacancies/feeds/');

    expect(jobs).toHaveLength(1);
    const job = jobs[0]!;
    expect(job.source).toBe('dou');
    expect(job.externalId).toBe('dou-383648');
    expect(job.title).toBe('Senior Front-End Developer (Svelte)');
    expect(job.company).toBe('NovaTech');
    expect(job.location).toBe('Київ, віддалено');
    expect(job.experienceYears).toBe(3);
    expect(job.url).toBe('https://jobs.dou.ua/companies/novatech/vacancies/383648/');
    expect(job.tags).toEqual(expect.arrayContaining(['Svelte', 'TypeScript', 'Tailwind', 'Remote']));
  });

  it('separates salary and company suffixes from location in DOU RSS titles', () => {
    const parser = new DouParser();
    const rss = `<?xml version="1.0" encoding="utf-8"?>
      <rss version="2.0"><channel>
        <item>
          <title>PARTTIME Shopify Developer в EXB SOFT, від $3000, Київ, Харків, віддалено</title>
          <link>https://jobs.dou.ua/companies/exb/vacancies/401001/</link>
          <description>&lt;p&gt;Shopify Liquid + SCSS&lt;/p&gt;</description>
          <pubDate>Wed, 23 Dec 2026 12:00:00 +0200</pubDate>
        </item>
        <item>
          <title>Senior Front-End Engineer в Svitla Systems, Inc., $4000–5000, Львів, віддалено</title>
          <link>https://jobs.dou.ua/companies/svitla/vacancies/401002/</link>
          <description>&lt;p&gt;Vue 3, TypeScript&lt;/p&gt;</description>
          <pubDate>Wed, 23 Dec 2026 11:00:00 +0200</pubDate>
        </item>
      </channel></rss>`;

    const jobs = parser.parse(rss, 'https://jobs.dou.ua/vacancies/feeds/');
    expect(jobs).toHaveLength(2);

    expect(jobs[0]!.company).toBe('EXB SOFT');
    expect(jobs[0]!.salaryMin).toBe(3000);
    expect(jobs[0]!.location).toBe('Київ, Харків, віддалено');

    expect(jobs[1]!.company).toBe('Svitla Systems, Inc.');
    expect(jobs[1]!.salaryMin).toBe(4000);
    expect(jobs[1]!.salaryMax).toBe(5000);
    expect(jobs[1]!.location).toBe('Львів, віддалено');
  });

  it('extracts normalized jobs from api.rss2json.com JSON payload', () => {
    const parser = new DouParser();
    const json = JSON.stringify({
      status: 'ok',
      items: [
        {
          title: 'Full Stack Developer (Laravel/Vue.js) в Hill Ceramic, від&amp;nbsp;$2000, Львів',
          link: 'https://jobs.dou.ua/companies/hill-ceramic/vacancies/402001/?utm_source=jobsrss',
          pubDate: '2026-12-23 14:30:00',
          description: '<p>Комерційний досвід 3 роки з Vue 3, Nuxt та TypeScript.</p>'
        }
      ]
    });

    const jobs = parser.parse(json, 'https://jobs.dou.ua/vacancies/feeds/?search=Vue');
    expect(jobs).toHaveLength(1);
    const job = jobs[0]!;
    expect(job.externalId).toBe('dou-402001');
    expect(job.company).toBe('Hill Ceramic');
    expect(job.salaryMin).toBe(2000);
    expect(job.currency).toBe('USD');
    expect(job.location).toBe('Львів');
    expect(job.experienceYears).toBe(3);
    expect(job.url).toBe('https://jobs.dou.ua/companies/hill-ceramic/vacancies/402001/');
    expect(job.publishedAt.toISOString()).toBe('2026-12-23T14:30:00.000Z');
  });
});

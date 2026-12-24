import type { NormalizedJob } from '@jobfeed/shared';
import { cleanHtmlText, parseSalaryRange } from '@jobfeed/shared';
import { parseHTML } from 'linkedom';
import { BaseParser } from '../core/BaseParser.ts';
import { linkedInSelectors } from './linkedInSelectors.ts';

export function normalizeLinkedInSearchUrl(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    if (!parsed.hostname.includes('linkedin.com')) return rawUrl;

    if (parsed.pathname.startsWith('/jobs/search')) {
      const guest = new URL('https://www.linkedin.com/jobs-guest/jobs/api/seeMoreJobPostings/search');
      for (const [key, value] of parsed.searchParams.entries()) {
        guest.searchParams.set(key, value);
      }
      if (!guest.searchParams.has('start')) {
        guest.searchParams.set('start', '0');
      }
      return guest.toString();
    }
    return rawUrl;
  } catch {
    return rawUrl;
  }
}

export function toPublicLinkedInSearchUrl(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    if (!parsed.hostname.includes('linkedin.com')) return rawUrl;

    if (parsed.pathname.startsWith('/jobs-guest/jobs/api/seeMoreJobPostings/search')) {
      const pub = new URL('https://www.linkedin.com/jobs/search/');
      for (const [key, value] of parsed.searchParams.entries()) {
        if (key === 'start' && value === '0') continue;
        pub.searchParams.set(key, value);
      }
      return pub.toString();
    }
    return rawUrl;
  } catch {
    return rawUrl;
  }
}

export class LinkedInParser extends BaseParser {
  readonly source = 'linkedin' as const;

  parse(html: string, baseUrl: string): NormalizedJob[] {
    const { document } = parseHTML(html);
    const cards = Array.from(document.querySelectorAll(linkedInSelectors.card));
    const results: NormalizedJob[] = [];
    const isRemoteQuery = this.isRemoteSearchUrl(baseUrl);

    for (const card of cards) {
      const title = cleanHtmlText(card.querySelector(linkedInSelectors.title)?.textContent);
      if (!title || this.isNonDevRole(title)) continue;

      const rawHref = card.querySelector(linkedInSelectors.link)?.getAttribute('href');
      const numericId = this.extractNumericId(card.getAttribute('data-entity-urn'), rawHref);
      if (!numericId) continue;

      const externalId = `linkedin-${numericId}`;
      const url = `https://www.linkedin.com/jobs/view/${numericId}/`;

      const company =
        cleanHtmlText(card.querySelector(linkedInSelectors.company)?.textContent) ||
        'Компанія LinkedIn';

      const salaryText = cleanHtmlText(card.querySelector(linkedInSelectors.salary)?.textContent);
      const salary = parseSalaryRange(salaryText);

      const rawLocation = cleanHtmlText(card.querySelector(linkedInSelectors.location)?.textContent);
      const location = this.formatLocation(rawLocation, isRemoteQuery);

      const dateEl = card.querySelector(linkedInSelectors.date);
      const publishedAt = this.parseLinkedInDate(
        dateEl?.getAttribute('datetime'),
        cleanHtmlText(dateEl?.textContent)
      );

      const fallbackSnippet = [title, company, location].filter(Boolean).join(' • ');
      const descriptionSnippet = this.buildSnippet(fallbackSnippet);
      const tags = this.extractTagsFromText(`${title} ${location ?? ''}`);
      const experienceYears = this.extractExperienceYears(title);

      results.push({
        source: this.source,
        externalId,
        title,
        company,
        salaryMin: salary?.min ?? null,
        salaryMax: salary?.max ?? null,
        currency: salary?.currency ?? null,
        location,
        experienceYears,
        tags,
        descriptionSnippet,
        fullDescription: null,
        url,
        publishedAt
      });
    }

    return results;
  }

  override getDetailFetchUrl(job: NormalizedJob): string {
    const numericId = job.externalId.replace(/^linkedin-/, '');
    if (/^\d+$/.test(numericId)) {
      return `https://www.linkedin.com/jobs-guest/jobs/api/jobPosting/${numericId}`;
    }
    return job.url;
  }

  override enrichJobFromDetailHtml(job: NormalizedJob, detailHtml: string): NormalizedJob {
    const { document } = parseHTML(detailHtml);
    const descEl = document.querySelector(linkedInSelectors.detailDescription);
    const fullDescription = this.formatReadableDescription(descEl?.innerHTML ?? '');
    if (!fullDescription) return job;

    const descriptionSnippet = this.buildSnippet(fullDescription);
    const tags = this.extractTagsFromText(
      `${job.title} ${fullDescription} ${job.location ?? ''}`,
      job.tags
    );
    const experienceYears =
      this.extractExperienceYears(`${job.title} ${fullDescription}`) ?? job.experienceYears;

    return {
      ...job,
      fullDescription,
      descriptionSnippet,
      tags,
      experienceYears
    };
  }

  private extractNumericId(urn: string | null, href: string | null | undefined): string | null {
    const urnMatch = urn?.match(/jobPosting:(\d+)/);
    if (urnMatch?.[1]) return urnMatch[1];

    const hrefMatch = href?.match(/(\d{7,})/);
    if (hrefMatch?.[1]) return hrefMatch[1];
    return null;
  }

  private isRemoteSearchUrl(url: string): boolean {
    try {
      const parsed = new URL(url);
      const wt = parsed.searchParams.get('f_WT') ?? '';
      return wt.split(',').includes('2');
    } catch {
      return false;
    }
  }

  private formatLocation(rawLocation: string, isRemoteQuery: boolean): string | null {
    if (!rawLocation) return isRemoteQuery ? 'Віддалено' : null;
    if (/remote|віддалено/i.test(rawLocation)) return rawLocation;
    if (isRemoteQuery) return `Віддалено • ${rawLocation}`;
    return rawLocation;
  }

  private parseLinkedInDate(isoAttr: string | null | undefined, text: string): Date {
    if (isoAttr?.trim()) {
      const parsed = new Date(`${isoAttr.trim()}T12:00:00Z`);
      if (!Number.isNaN(parsed.getTime())) return parsed;
    }
    return this.parsePublishedDate(text);
  }
}

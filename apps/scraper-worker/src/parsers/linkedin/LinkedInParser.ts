import type { Currency, NormalizedJob } from '@jobfeed/shared';
import { cleanHtmlText, parseSalaryRange } from '@jobfeed/shared';
import { parseHTML } from 'linkedom';
import { BaseParser } from '../core/BaseParser.ts';
import { linkedInSelectors } from './linkedInSelectors.ts';

interface JSearchApplyOption {
  publisher?: string | null;
  apply_link?: string | null;
}

interface JSearchJobItem {
  job_id?: string;
  job_title?: string;
  employer_name?: string;
  job_publisher?: string | null;
  job_apply_link?: string | null;
  job_google_link?: string | null;
  apply_options?: JSearchApplyOption[] | null;
  job_description?: string | null;
  job_is_remote?: boolean | null;
  job_posted_at_timestamp?: number | null;
  job_posted_at_datetime_utc?: string | null;
  job_location?: string | null;
  job_city?: string | null;
  job_country?: string | null;
  job_salary_string?: string | null;
  job_min_salary?: number | null;
  job_max_salary?: number | null;
  job_salary_period?: string | null;
  job_salary_currency?: string | null;
}

interface JSearchResponse {
  status?: string;
  data?: JSearchJobItem[] | { jobs?: JSearchJobItem[]; cursor?: string | null };
}

function hashStableId(input: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < input.length; i += 1) {
    const ch = input.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

function normalizeIdentityToken(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9а-яіїєґ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripUrlQuery(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    return `${parsed.origin}${parsed.pathname}`.toLowerCase();
  } catch {
    return rawUrl.trim().toLowerCase();
  }
}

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

  parse(input: string, baseUrl: string): NormalizedJob[] {
    const trimmed = input.trimStart();
    if (trimmed.startsWith('{')) {
      return this.parseJSearchJson(trimmed, baseUrl);
    }
    return this.parseHtml(input, baseUrl);
  }

  private parseHtml(html: string, baseUrl: string): NormalizedJob[] {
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

  private parseJSearchJson(jsonText: string, baseUrl: string): NormalizedJob[] {
    let payload: JSearchResponse;
    try {
      payload = JSON.parse(jsonText) as JSearchResponse;
    } catch {
      return [];
    }

    const rawItems = Array.isArray(payload.data)
      ? payload.data
      : Array.isArray(payload.data?.jobs)
        ? payload.data.jobs
        : [];
    if (rawItems.length === 0) return [];

    const isRemoteQuery = this.isRemoteSearchUrl(baseUrl);
    const results: NormalizedJob[] = [];

    for (const item of rawItems) {
      const title = cleanHtmlText(item.job_title);
      if (!title || this.isNonDevRole(title)) continue;

      const preferredUrl = this.resolveJSearchApplyUrl(item);
      if (!preferredUrl) continue;

      const company = cleanHtmlText(item.employer_name) || 'Компанія LinkedIn';
      const linkedInId = this.extractLinkedInIdFromUrl(preferredUrl);
      const rawJobId = (item.job_id ?? '').trim();

      // JSearch /search-v2 ротує opaque `job_id` на кожен запит, тому для не-LinkedIn URL
      // будуємо стабільний детермінований ключ за (company + title), а не за `item.job_id`.
      const normCompany = normalizeIdentityToken(company);
      const normTitle = normalizeIdentityToken(title);
      const jsearchStableKey =
        normCompany && normTitle.length >= 4
          ? `${normCompany}::${normTitle}`
          : stripUrlQuery(preferredUrl) || rawJobId;
      if (!linkedInId && !jsearchStableKey) continue;

      const externalId = linkedInId
        ? `linkedin-${linkedInId}`
        : `jsearch-${hashStableId(jsearchStableKey)}`;
      const url = linkedInId ? `https://www.linkedin.com/jobs/view/${linkedInId}/` : preferredUrl;

      const rawLocation =
        cleanHtmlText(item.job_location) ||
        [cleanHtmlText(item.job_city), cleanHtmlText(item.job_country)].filter(Boolean).join(', ');
      const isRemote = Boolean(item.job_is_remote) || isRemoteQuery;
      const location = this.formatLocation(rawLocation, isRemote);

      const fullDescription = this.normalizePlainDescription(item.job_description);
      const fallbackSnippet = [title, company, location].filter(Boolean).join(' • ');
      const descriptionSnippet = this.buildSnippet(fullDescription || fallbackSnippet);

      const salary = this.resolveJSearchSalary(item, fullDescription);

      const publishedAt = this.resolveJSearchDate(item);
      const tags = this.extractTagsFromText(
        `${title} ${fullDescription ?? ''} ${location ?? ''} ${isRemote ? 'remote' : ''}`
      );
      const experienceYears = this.extractExperienceYears(`${title} ${fullDescription ?? ''}`);

      results.push({
        source: this.source,
        externalId,
        title,
        company,
        salaryMin: salary.min,
        salaryMax: salary.max,
        currency: salary.currency,
        location,
        experienceYears,
        tags,
        descriptionSnippet,
        fullDescription,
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

  private resolveJSearchApplyUrl(item: JSearchJobItem): string | null {
    if (Array.isArray(item.apply_options)) {
      const linkedInOpt = item.apply_options.find(
        (opt) =>
          typeof opt?.apply_link === 'string' &&
          (opt.publisher?.toLowerCase().includes('linkedin') ||
            opt.apply_link.toLowerCase().includes('linkedin.com'))
      );
      if (linkedInOpt?.apply_link?.trim()) {
        return linkedInOpt.apply_link.trim();
      }
    }

    if (item.job_apply_link?.trim()) return item.job_apply_link.trim();
    if (item.job_google_link?.trim()) return item.job_google_link.trim();
    return null;
  }

  private extractLinkedInIdFromUrl(url: string): string | null {
    if (!url.toLowerCase().includes('linkedin.com')) return null;
    const match = url.match(/(\d{7,})/);
    return match?.[1] ?? null;
  }

  private normalizePlainDescription(raw: string | null | undefined): string | null {
    if (!raw?.trim()) return null;
    const normalized = raw
      .replace(/\r\n/g, '\n')
      .replace(/[ \t]+\n/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
    return normalized.length >= 20 ? normalized : null;
  }

  private resolveJSearchSalary(
    item: JSearchJobItem,
    fullDescription: string | null
  ): { min: number | null; max: number | null; currency: Currency | null } {
    const rawCurrency = (item.job_salary_currency ?? '').trim().toUpperCase();
    const mappedCurrency: Currency | null =
      rawCurrency === 'USD' || rawCurrency === 'EUR' || rawCurrency === 'UAH'
        ? rawCurrency
        : null;

    const minRaw = typeof item.job_min_salary === 'number' && item.job_min_salary > 0 ? item.job_min_salary : null;
    const maxRaw = typeof item.job_max_salary === 'number' && item.job_max_salary > 0 ? item.job_max_salary : null;

    if ((minRaw !== null || maxRaw !== null) && mappedCurrency) {
      const period = (item.job_salary_period ?? 'MONTH').trim().toUpperCase();
      const toMonthly = (value: number | null): number | null => {
        if (value === null) return null;
        if (period === 'YEAR') return Math.round(value / 12 / 50) * 50;
        if (period === 'HOUR') return Math.round((value * 160) / 50) * 50;
        return Math.round(value);
      };

      return {
        min: toMonthly(minRaw),
        max: toMonthly(maxRaw),
        currency: mappedCurrency
      };
    }

    const fallback = parseSalaryRange(item.job_salary_string || fullDescription || '');
    return {
      min: fallback?.min ?? null,
      max: fallback?.max ?? null,
      currency: fallback?.currency ?? null
    };
  }

  private resolveJSearchDate(item: JSearchJobItem): Date {
    if (typeof item.job_posted_at_timestamp === 'number' && item.job_posted_at_timestamp > 0) {
      return new Date(item.job_posted_at_timestamp * 1000);
    }
    if (item.job_posted_at_datetime_utc) {
      const parsed = Date.parse(item.job_posted_at_datetime_utc);
      if (!Number.isNaN(parsed)) return new Date(parsed);
    }
    return new Date();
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

import type { NormalizedJob } from '@jobfeed/shared';
import { cleanHtmlText, parseSalaryRange } from '@jobfeed/shared';
import { parseHTML } from 'linkedom';
import { BaseParser } from '../core/BaseParser.ts';
import { douSelectors } from './douSelectors.ts';

interface Rss2JsonItem {
  title?: string;
  link?: string;
  description?: string;
  content?: string;
  pubDate?: string;
}

interface Rss2JsonResponse {
  status?: string;
  items?: Rss2JsonItem[];
}

export class DouParser extends BaseParser {
  readonly source = 'dou' as const;

  parse(input: string, baseUrl: string): NormalizedJob[] {
    const trimmed = input.trimStart();
    if (trimmed.startsWith('{')) {
      return this.parseRss2Json(trimmed, baseUrl);
    }
    if (/<rss[\s>]|<item>/i.test(trimmed)) {
      return this.parseRss(trimmed, baseUrl);
    }
    return this.parseHtml(input, baseUrl);
  }

  private parseRss2Json(jsonText: string, baseUrl: string): NormalizedJob[] {
    let payload: Rss2JsonResponse;
    try {
      payload = JSON.parse(jsonText) as Rss2JsonResponse;
    } catch {
      return [];
    }

    if (!Array.isArray(payload.items)) return [];

    const results: NormalizedJob[] = [];
    for (const item of payload.items) {
      const normalized = this.buildJobFromFeedItem({
        rawTitle: item.title ?? null,
        rawLink: item.link ?? null,
        rawDescription: item.content || item.description || null,
        rawPubDate: item.pubDate ?? null,
        baseUrl
      });
      if (normalized) results.push(normalized);
    }
    return results;
  }

  private parseRss(xml: string, baseUrl: string): NormalizedJob[] {
    const items = xml.match(/<item>[\s\S]*?<\/item>/gi) ?? [];
    const results: NormalizedJob[] = [];

    for (const block of items) {
      const normalized = this.buildJobFromFeedItem({
        rawTitle: this.extractXmlTag(block, 'title'),
        rawLink: this.extractXmlTag(block, 'link'),
        rawDescription: this.extractXmlTag(block, 'description'),
        rawPubDate: this.extractXmlTag(block, 'pubDate'),
        baseUrl
      });
      if (normalized) results.push(normalized);
    }

    return results;
  }

  private buildJobFromFeedItem(input: {
    rawTitle: string | null;
    rawLink: string | null;
    rawDescription: string | null;
    rawPubDate: string | null;
    baseUrl: string;
  }): NormalizedJob | null {
    if (!input.rawTitle || !input.rawLink) return null;

    const cleanUrl = this.stripUtmParams(this.resolveUrl(input.rawLink, input.baseUrl));
    const externalId = this.extractExternalId(null, cleanUrl);
    if (!externalId) return null;

    const decodedTitle = cleanHtmlText(this.decodeXmlEntities(input.rawTitle));
    const { title, company, location, salaryText } = this.splitRssTitle(decodedTitle);
    if (this.isNonDevRole(title)) return null;
    const unescapedDesc = this.decodeXmlEntities(input.rawDescription ?? '');
    const fullDescription = this.formatReadableDescription(unescapedDesc);
    const descriptionSnippet = this.buildSnippet(fullDescription ?? `${title} у ${company}`);

    const salary =
      parseSalaryRange(salaryText ?? decodedTitle) ??
      parseSalaryRange(fullDescription?.slice(0, 400));

    const publishedAt = this.parseRssDate(input.rawPubDate);
    const tags = this.extractTagsFromText(`${title} ${fullDescription ?? ''} ${location ?? ''}`);
    const experienceYears = this.extractExperienceYears(`${title} ${fullDescription ?? ''}`);

    return {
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
      fullDescription,
      url: cleanUrl,
      publishedAt
    };
  }

  private parseHtml(html: string, baseUrl: string): NormalizedJob[] {
    const { document } = parseHTML(html);
    const cards = Array.from(document.querySelectorAll(douSelectors.card));
    const results: NormalizedJob[] = [];

    for (const card of cards) {
      const titleLink = card.querySelector(douSelectors.titleLink);
      const title = cleanHtmlText(titleLink?.textContent);
      if (!title || this.isNonDevRole(title)) continue;

      const href = titleLink?.getAttribute('href');
      const url = this.resolveUrl(href, baseUrl);
      const externalId = this.extractExternalId(card.getAttribute('data-id'), url);
      if (!externalId) continue;

      const company =
        cleanHtmlText(card.querySelector(douSelectors.company)?.textContent) || 'Компанія DOU';
      const salaryText = cleanHtmlText(card.querySelector(douSelectors.salary)?.textContent);
      const salary = parseSalaryRange(salaryText);

      const location = cleanHtmlText(card.querySelector(douSelectors.cities)?.textContent) || null;
      const dateText = cleanHtmlText(card.querySelector(douSelectors.date)?.textContent);
      const publishedAt = this.parsePublishedDate(dateText);

      const rawDescription = card.querySelector(douSelectors.description)?.innerHTML ?? '';
      const fullDescription = this.formatReadableDescription(rawDescription);
      const descriptionSnippet = this.buildSnippet(fullDescription ?? `${title} у ${company}`);
      const tags = this.extractTagsFromText(`${title} ${fullDescription ?? ''} ${location ?? ''}`);
      const experienceYears = this.extractExperienceYears(`${title} ${fullDescription ?? ''}`);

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
        fullDescription,
        url,
        publishedAt
      });
    }

    return results;
  }

  private extractXmlTag(block: string, tag: string): string | null {
    const match = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, 'i'));
    if (!match?.[1]) return null;
    return match[1].replace(/^<!\[CDATA\[([\s\S]*?)\]\]>$/, '$1').trim();
  }

  private decodeXmlEntities(text: string): string {
    return text
      .replace(/&amp;nbsp;/gi, ' ')
      .replace(/&nbsp;|&#160;/gi, ' ')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&amp;/g, '&')
      .replace(/&quot;/g, '"')
      .replace(/&#39;|&apos;/g, "'");
  }

  private splitRssTitle(rawTitle: string): {
    title: string;
    company: string;
    location: string | null;
    salaryText: string | null;
  } {
    // Формат DOU RSS: "PARTTIME Shopify Developer в EXB SOFT, від $3000, Київ, Харків, віддалено"
    const match = rawTitle.match(/^(.+?)\s+(?:в|у)\s+(.+)$/);
    if (!match?.[1] || !match[2]) {
      return { title: rawTitle, company: 'Компанія DOU', location: null, salaryText: null };
    }

    const title = match[1].trim();
    const restParts = match[2]
      .split(',')
      .map((part) => part.trim())
      .filter(Boolean);

    let company = restParts[0] ?? 'Компанія DOU';
    let startIdx = 1;

    // Склеюємо корпоративні суфікси на кшталт "Svitla Systems, Inc."
    if (
      restParts[1] &&
      /^(?:inc\.?|llc\.?|ltd\.?|gmbh|corp\.?|co\.?)$/i.test(restParts[1])
    ) {
      company = `${company}, ${restParts[1]}`;
      startIdx = 2;
    }

    const locationParts: string[] = [];
    const salaryParts: string[] = [];

    for (const part of restParts.slice(startIdx)) {
      if (/(?:[$€₴]|\b(?:usd|eur|uah|грн)\b)/i.test(part) && /\d/.test(part)) {
        salaryParts.push(part);
      } else {
        locationParts.push(part);
      }
    }

    const location = locationParts.length > 0 ? locationParts.join(', ') : null;
    const salaryText = salaryParts.length > 0 ? salaryParts.join(' ') : null;

    return { title, company, location, salaryText };
  }

  private parseRssDate(raw: string | null): Date {
    if (!raw) return new Date();
    const normalized = /^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}:\d{2}$/.test(raw.trim())
      ? `${raw.trim().replace(' ', 'T')}Z`
      : raw;
    const parsed = new Date(normalized);
    return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
  }

  private stripUtmParams(url: string): string {
    try {
      const parsed = new URL(url);
      parsed.searchParams.delete('utm_source');
      return parsed.toString();
    } catch {
      return url;
    }
  }

  private extractExternalId(dataId: string | null, url: string): string | null {
    if (dataId?.trim()) return `dou-${dataId.trim()}`;
    const match = url.match(/\/vacancies\/(\d+)/);
    if (match?.[1]) return `dou-${match[1]}`;
    return null;
  }
}

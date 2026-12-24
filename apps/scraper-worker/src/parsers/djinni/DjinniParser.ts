import type { NormalizedJob } from '@jobfeed/shared';
import { cleanHtmlText, parseSalaryRange } from '@jobfeed/shared';
import { parseHTML } from 'linkedom';
import { BaseParser } from '../core/BaseParser.ts';
import { djinniSelectors } from './djinniSelectors.ts';

export class DjinniParser extends BaseParser {
  readonly source = 'djinni' as const;

  parse(html: string, baseUrl: string): NormalizedJob[] {
    const { document } = parseHTML(html);
    const cards = Array.from(document.querySelectorAll(djinniSelectors.card));
    const results: NormalizedJob[] = [];

    for (const card of cards) {
      const headerLink = card.querySelector(djinniSelectors.headerLink);
      const titleNode = card.querySelector(djinniSelectors.title) ?? headerLink;
      const title = cleanHtmlText(titleNode?.textContent);
      if (!title || this.isNonDevRole(title)) continue;

      const href = headerLink?.getAttribute('href');
      const url = this.resolveUrl(href, baseUrl);
      const externalId = this.extractExternalId(
        card.getAttribute('data-job-id'),
        card.getAttribute('id'),
        url
      );
      if (!externalId) continue;

      const company =
        cleanHtmlText(card.querySelector(djinniSelectors.company)?.textContent) ||
        'Анонімна компанія';

      const salaryText = cleanHtmlText(card.querySelector(djinniSelectors.salary)?.textContent);
      const salary = parseSalaryRange(salaryText);

      const metaText = cleanHtmlText(card.querySelector(djinniSelectors.meta)?.textContent);
      const rawLocation = cleanHtmlText(card.querySelector(djinniSelectors.location)?.textContent);
      const locationText = this.buildLocation(rawLocation, metaText);

      const rawFullHtml = card.querySelector(djinniSelectors.fullDescription)?.innerHTML ?? '';
      const rawSnippetHtml = card.querySelector(djinniSelectors.snippet)?.innerHTML ?? rawFullHtml;
      const fullDescription = this.formatReadableDescription(rawFullHtml);
      const descriptionSnippet = this.buildSnippet(
        rawSnippetHtml || fullDescription || `${title} — ${company}`
      );

      const explicitTags = Array.from(card.querySelectorAll(djinniSelectors.tags))
        .map((node) => cleanHtmlText(node.textContent))
        .filter((tag) => tag.length > 0 && tag.length <= 28);

      const tags = this.extractTagsFromText(
        `${title} ${fullDescription ?? ''} ${metaText}`,
        explicitTags
      );
      const experienceYears = this.extractExperienceYears(`${metaText} ${title}`);

      const dateTitle =
        card.querySelector(djinniSelectors.dateTooltip)?.getAttribute('title') ?? null;
      const publishedAt = this.parsePublishedDate(dateTitle);

      results.push({
        source: this.source,
        externalId,
        title,
        company,
        salaryMin: salary?.min ?? null,
        salaryMax: salary?.max ?? null,
        currency: salary?.currency ?? null,
        location: locationText || null,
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

  private extractExternalId(
    dataJobId: string | null,
    elementId: string | null,
    url: string
  ): string | null {
    if (dataJobId?.trim()) return `djinni-${dataJobId.trim()}`;
    const idMatch = elementId?.match(/(\d+)/);
    if (idMatch?.[1]) return `djinni-${idMatch[1]}`;

    const urlMatch = url.match(/\/jobs\/(\d+)/);
    if (urlMatch?.[1]) return `djinni-${urlMatch[1]}`;

    return null;
  }

  private buildLocation(rawLocation: string, metaText: string): string {
    const lowerMeta = metaText.toLowerCase();
    let format = '';
    if (lowerMeta.includes('віддалено') || lowerMeta.includes('remote')) {
      format = 'Віддалено';
    } else if (lowerMeta.includes('гібрид') || lowerMeta.includes('hybrid')) {
      format = 'Гібрид';
    } else if (lowerMeta.includes('офіс') || lowerMeta.includes('office')) {
      format = 'Офіс';
    }

    if (format && rawLocation) {
      if (rawLocation.toLowerCase().includes(format.toLowerCase())) {
        return rawLocation;
      }
      return `${format} • ${rawLocation}`;
    }

    return rawLocation || format;
  }
}

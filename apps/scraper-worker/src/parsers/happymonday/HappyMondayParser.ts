import type { NormalizedJob } from '@jobfeed/shared';
import { cleanHtmlText, parseSalaryRange } from '@jobfeed/shared';
import { parseHTML } from 'linkedom';
import { BaseParser } from '../core/BaseParser.ts';
import { happyMondaySelectors } from './happyMondaySelectors.ts';

export class HappyMondayParser extends BaseParser {
  readonly source = 'happymonday' as const;

  parse(html: string, baseUrl: string): NormalizedJob[] {
    const { document } = parseHTML(html);
    const cards = Array.from(document.querySelectorAll(happyMondaySelectors.card));
    const results: NormalizedJob[] = [];

    for (const card of cards) {
      const titleLink = card.querySelector(happyMondaySelectors.titleLink);
      const rawTitle = cleanHtmlText(titleLink?.textContent);
      if (!rawTitle || this.isNonDevRole(rawTitle)) continue;

      const href = titleLink?.getAttribute('href');
      const url = this.resolveUrl(href, baseUrl);
      const externalId = this.extractExternalId(card.getAttribute('data-post-id'), url);
      if (!externalId) continue;

      const company = this.extractCompany(card);
      const title = this.stripTrailingCompany(rawTitle, company);

      const salaryText = cleanHtmlText(card.querySelector(happyMondaySelectors.salary)?.textContent);
      const salary = parseSalaryRange(salaryText);

      const remoteText = cleanHtmlText(card.querySelector(happyMondaySelectors.remote)?.textContent);
      const cityText = cleanHtmlText(card.querySelector(happyMondaySelectors.location)?.textContent);
      const location = this.buildLocation(remoteText, cityText);

      const levelText = cleanHtmlText(card.querySelector(happyMondaySelectors.level)?.textContent);
      const timingText = this.extractTimingText(card);
      const publishedAt = this.parseRelativeEnglishDate(timingText);

      const rawSnippetHtml = card.querySelector(happyMondaySelectors.snippet)?.innerHTML ?? '';
      const fullDescription = this.formatReadableDescription(rawSnippetHtml);
      const fallbackSnippet = [title, company, levelText, location].filter(Boolean).join(' • ');
      const descriptionSnippet = this.buildSnippet(fullDescription ?? fallbackSnippet);

      const tags = this.extractTagsFromText(
        `${title} ${fullDescription ?? ''} ${location ?? ''} ${remoteText}`
      );
      const experienceYears =
        this.extractExperienceYears(`${title} ${fullDescription ?? ''}`) ??
        this.inferExperienceFromLevel(levelText);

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

  override enrichJobFromDetailHtml(job: NormalizedJob, detailHtml: string): NormalizedJob {
    const { document } = parseHTML(detailHtml);
    const descEl = document.querySelector(happyMondaySelectors.detailDescription);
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

  private extractCompany(card: Element): string {
    const linkCompany = cleanHtmlText(
      card.querySelector(happyMondaySelectors.companyLink)?.textContent
    );
    if (linkCompany) return linkCompany;

    const titleContainer = card.querySelector(happyMondaySelectors.titleContainer);
    if (titleContainer) {
      for (const child of Array.from(titleContainer.children)) {
        if (child.tagName === 'SPAN') {
          const text = cleanHtmlText(child.textContent);
          if (text) return text;
        }
      }
    }

    return 'Компанія Happy Monday';
  }

  private stripTrailingCompany(title: string, company: string): string {
    if (!company || company === 'Компанія Happy Monday') return title;
    const escaped = company.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const stripped = title.replace(new RegExp(`\\s+at\\s+${escaped}$`, 'i'), '').trim();
    return stripped || title;
  }

  private buildLocation(remoteText: string, cityText: string): string | null {
    const parts: string[] = [];
    if (remoteText) {
      parts.push(/remote|віддалено/i.test(remoteText) ? 'Віддалено' : remoteText);
    }
    const cleanCity = cityText.replace(/^[,;•\-\s]+/, '').replace(/\s+,/g, ',').trim();
    if (cleanCity && !parts.some((p) => p.toLowerCase() === cleanCity.toLowerCase())) {
      parts.push(cleanCity);
    }
    return parts.length > 0 ? parts.join(' • ') : null;
  }

  private extractTimingText(card: Element): string {
    const el = card.querySelector(happyMondaySelectors.timing);
    if (!el) return '';
    // Прибираємо текст тултіпа "Last updated"
    const clone = el.cloneNode(true) as Element;
    for (const tip of Array.from(clone.querySelectorAll('.hm_tooltip_box'))) {
      tip.remove();
    }
    return cleanHtmlText(clone.textContent);
  }

  private parseRelativeEnglishDate(raw: string): Date {
    const now = new Date();
    if (!raw) return now;
    const lower = raw.toLowerCase();

    if (lower.includes('just now') || lower.includes('today') || lower.includes('сьогодні')) {
      return now;
    }
    if (lower.includes('yesterday') || lower.includes('вчора')) {
      return new Date(now.getTime() - 24 * 60 * 60 * 1000);
    }

    const match = lower.match(/(\d+)\s+(minute|hour|day|week|month|хвилин|годин|дн|тижн|місяц)/i);
    if (match?.[1] && match[2]) {
      const amount = Number.parseInt(match[1], 10);
      const unit = match[2];
      let ms = 0;
      if (unit.startsWith('minute') || unit.startsWith('хвилин')) ms = amount * 60_000;
      else if (unit.startsWith('hour') || unit.startsWith('годин')) ms = amount * 3_600_000;
      else if (unit.startsWith('day') || unit.startsWith('дн')) ms = amount * 86_400_000;
      else if (unit.startsWith('week') || unit.startsWith('тижн')) ms = amount * 7 * 86_400_000;
      else if (unit.startsWith('month') || unit.startsWith('місяц')) ms = amount * 30 * 86_400_000;
      if (ms > 0) return new Date(now.getTime() - ms);
    }

    return this.parsePublishedDate(raw);
  }

  private inferExperienceFromLevel(levelText: string): number | null {
    const lower = levelText.toLowerCase();
    if (!lower) return null;
    if (lower.includes('intern') || lower.includes('trainee') || lower.includes('entry')) return 0;
    if (lower.includes('junior')) return 1;
    if (lower.includes('middle')) return 3;
    if (lower.includes('senior') || lower.includes('lead') || lower.includes('staff')) return 5;
    return null;
  }

  private extractExternalId(postId: string | null, url: string): string | null {
    if (postId?.trim()) return `happymonday-${postId.trim()}`;
    const match = url.match(/\/jobs\/(\d+)/);
    if (match?.[1]) return `happymonday-${match[1]}`;
    return null;
  }
}

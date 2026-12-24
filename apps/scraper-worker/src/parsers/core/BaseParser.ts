import type { NormalizedJob, SourceSlug } from '@jobfeed/shared';
import { cleanHtmlText } from '@jobfeed/shared';

const UKRAINIAN_MONTHS: Record<string, number> = {
  січня: 0,
  лютого: 1,
  березня: 2,
  квітня: 3,
  травня: 4,
  червня: 5,
  липня: 6,
  серпня: 7,
  вересня: 8,
  жовтня: 9,
  листопада: 10,
  грудня: 11
};

export abstract class BaseParser {
  abstract readonly source: SourceSlug;

  abstract parse(html: string, baseUrl: string): NormalizedJob[];

  getDetailFetchUrl?(job: NormalizedJob): string;

  enrichJobFromDetailHtml?(job: NormalizedJob, detailHtml: string): NormalizedJob;

  protected isNonDevRole(title: string): boolean {
    const isDev =
      /\b(?:developer|engineer|architect|programmer|coder|webmaster)\b|розробник|верстальник/i.test(
        title
      );
    if (isDev) return false;

    return /\b(?:project\s+manager|product\s+manager|e-?commerce\s+manager|store\s+manager|content\s+manager|growth(?:\s+and\s+\w+)?\s+manager|growth\s+lead|performance\s+manager|marketing|media\s+buyer|traffic\s+manager|customer\s+support|success\s+manager|sales\s+manager|account\s+manager|recruiter|hr\b)\b/i.test(
      title
    );
  }

  protected resolveUrl(href: string | null | undefined, baseUrl: string): string {
    if (!href) return baseUrl;
    try {
      return new URL(href, baseUrl).toString();
    } catch {
      return baseUrl;
    }
  }

  protected buildSnippet(text: string | null | undefined, maxLength = 220): string {
    const cleaned = cleanHtmlText(text);
    if (cleaned.length <= maxLength) return cleaned;
    return `${cleaned.slice(0, maxLength - 1).trimEnd()}…`;
  }

  protected formatReadableDescription(rawHtml: string | null | undefined): string | null {
    if (!rawHtml) return null;
    const withBreaks = rawHtml
      .replace(/<script[\s\S]*?<\/script>/gi, '')
      .replace(/<style[\s\S]*?<\/style>/gi, '')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/p>/gi, '\n\n')
      .replace(/<\/div>/gi, '\n')
      .replace(/<li[^>]*>/gi, '• ')
      .replace(/<\/li>/gi, '\n')
      .replace(/<[^>]+>/g, '');

    const decoded = withBreaks
      .replace(/&nbsp;|&#160;/gi, ' ')
      .replace(/&amp;/gi, '&')
      .replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>')
      .replace(/&quot;/gi, '"')
      .replace(/&#39;|&apos;/gi, "'")
      .replace(/&ndash;/gi, '–')
      .replace(/&mdash;/gi, '—');

    const normalized = decoded
      .split('\n')
      .map((line) => line.replace(/[ \t]+/g, ' ').trim())
      .join('\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();

    return normalized || null;
  }

  protected parsePublishedDate(raw: string | null | undefined): Date {
    if (!raw) return new Date();
    const text = raw.replace(/\u00A0/g, ' ').trim();
    if (!text) return new Date();

    // Формат Djinni: "19:24 23.12.2026"
    const djinniMatch = text.match(/(\d{1,2}):(\d{2})\s+(\d{1,2})\.(\d{1,2})\.(\d{4})/);
    if (djinniMatch) {
      const [, hh, mm, dd, mo, yyyy] = djinniMatch;
      const parsed = new Date(
        Number(yyyy),
        Number(mo) - 1,
        Number(dd),
        Number(hh),
        Number(mm)
      );
      if (!Number.isNaN(parsed.getTime())) return parsed;
    }

    const lower = text.toLowerCase();
    const now = new Date();
    if (lower.includes('сьогодні') || lower.includes('today')) {
      return now;
    }
    if (lower.includes('вчора') || lower.includes('yesterday')) {
      return new Date(now.getTime() - 24 * 60 * 60 * 1000);
    }

    // Формат DOU: "23 грудня" або "23 грудня 2026"
    const douMatch = lower.match(/(\d{1,2})\s+([а-яіїєґ]+)(?:\s+(\d{4}))?/i);
    if (douMatch?.[1] && douMatch[2]) {
      const monthIndex = UKRAINIAN_MONTHS[douMatch[2]];
      if (monthIndex !== undefined) {
        const day = Number(douMatch[1]);
        let year = douMatch[3] ? Number(douMatch[3]) : now.getFullYear();
        const candidate = new Date(year, monthIndex, day, 12, 0, 0);
        if (!douMatch[3] && candidate.getTime() > now.getTime() + 2 * 24 * 60 * 60 * 1000) {
          year -= 1;
          return new Date(year, monthIndex, day, 12, 0, 0);
        }
        return candidate;
      }
    }

    return now;
  }

  protected extractExperienceYears(text: string | null | undefined): number | null {
    if (!text) return null;
    const normalized = text.toLowerCase();
    if (/без досвіду|no experience|trainee|intern/.test(normalized)) {
      return 0;
    }
    const match = normalized.match(/(\d+)\s*\+?\s*(?:рок|рік|лет|год|year|yr)/i);
    if (!match?.[1]) return null;
    const parsed = Number.parseInt(match[1], 10);
    return Number.isFinite(parsed) ? parsed : null;
  }

  protected extractTagsFromText(text: string, existing: string[] = []): string[] {
    const known: Array<{ label: string; pattern: RegExp }> = [
      { label: 'Vue', pattern: /\bvue(?:\.?js|\s*[23])?\b/i },
      { label: 'Nuxt', pattern: /\bnuxt(?:\.?js|\s*[234])?\b/i },
      { label: 'Shopify', pattern: /\bshopify(?:\s+plus)?\b/i },
      { label: 'Liquid', pattern: /\bliquid\b/i },
      { label: 'Pinia', pattern: /\bpinia\b/i },
      { label: 'Vuex', pattern: /\bvuex\b/i },
      { label: 'TypeScript', pattern: /\btypescript\b/i },
      { label: 'JavaScript', pattern: /\bjavascript\b|\bes6\+?\b/i },
      { label: 'Tailwind', pattern: /\btailwind(?:\s*css)?\b/i },
      { label: 'SCSS', pattern: /\bscss\b|\bsass\b/i },
      { label: 'GraphQL', pattern: /\bgraphql\b|storefront\s+api/i },
      { label: 'Cloudflare', pattern: /\bcloudflare\b/i },
      { label: 'E-commerce', pattern: /\be-?commerce\b|\bheadless\b|\bstorefront\b|\bdtc\b/i },
      { label: 'Amplitude', pattern: /\bamplitude\b/i },
      { label: 'GA4', pattern: /\bga4\b|google\s+analytics/i },
      { label: 'Vite', pattern: /\bvite\b/i },
      { label: 'WebSockets', pattern: /\bwebsockets?\b/i },
      { label: 'Svelte', pattern: /\bsvelte(?:kit)?\b/i },
      { label: 'React', pattern: /\breact(?:\.?js)?\b/i },
      { label: 'Next.js', pattern: /\bnext\.?js\b/i },
      { label: 'Angular', pattern: /\bangular\b/i },
      { label: 'Node.js', pattern: /\bnode(?:\.js)?\b/i },
      { label: 'Python', pattern: /\bpython\b/i },
      { label: 'Remote', pattern: /віддалено|\bremote\b/i }
    ];

    const set = new Set<string>(existing.map((tag) => tag.trim()).filter(Boolean));

    for (const skill of known) {
      if (skill.pattern.test(text)) {
        set.add(skill.label);
      }
    }

    return Array.from(set).slice(0, 8);
  }
}

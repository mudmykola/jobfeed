import type { SourceSlug } from '../../types/source.ts';

function titleCaseSlug(slug: string): string {
  return slug
    .replace(/[-_+]+/g, ' ')
    .trim()
    .split(/\s+/)
    .map((word) => (word.length > 0 ? word[0]!.toUpperCase() + word.slice(1) : ''))
    .join(' ');
}

export function parseSourceUrlLabel(slug: SourceSlug, rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl.trim());
    const params = parsed.searchParams;

    if (slug === 'djinni') {
      const kw = params.get('all_keywords') || params.get('keywords') || params.get('primary_keyword');
      const emp = params.get('employment');
      const parts: string[] = [];
      if (kw) parts.push(kw.trim());
      if (emp === 'remote') parts.push('Remote');
      if (parts.length > 0) return parts.join(' · ');
    }

    if (slug === 'dou') {
      const search = params.get('search');
      const category = params.get('category');
      const isRemote = params.has('remote');
      const parts: string[] = [];
      if (search) parts.push(search.trim());
      else if (category) parts.push(category.trim());
      if (isRemote) parts.push('Remote');
      if (parts.length > 0) return parts.join(' · ');
    }

    if (slug === 'happymonday') {
      const search = params.get('search');
      if (search) return search.trim();
      const segs = parsed.pathname.split('/').filter(Boolean);
      const last = segs[segs.length - 1];
      if (last && last !== 'jobs-search') {
        return titleCaseSlug(decodeURIComponent(last));
      }
    }

    if (slug === 'linkedin') {
      const kw = params.get('keywords')?.trim();
      const locRaw = (params.get('location') ?? '').toLowerCase();
      const tpr = params.get('f_TPR');
      const parts: string[] = [];
      if (kw) parts.push(kw);
      if (locRaw.includes('european')) parts.push('EU');
      else if (locRaw.includes('ukraine')) parts.push('UA');
      else if (locRaw.includes('worldwide')) parts.push('Global');
      else if (locRaw) parts.push(params.get('location')!.trim());
      if (tpr === 'r86400') parts.push('24г');
      else if (tpr === 'r604800') parts.push('7д');
      if (parts.length > 0) return parts.join(' · ');
    }

    const fallbackPath = parsed.pathname.replace(/^\/+|\/+$/g, '');
    return fallbackPath ? `${parsed.hostname}/${fallbackPath}`.slice(0, 42) : parsed.hostname;
  } catch {
    return rawUrl.slice(0, 40);
  }
}

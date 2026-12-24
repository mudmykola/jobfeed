const HTML_ENTITIES: Record<string, string> = {
  '&nbsp;': ' ',
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&apos;': "'",
  '&ndash;': '–',
  '&mdash;': '—',
  '&bull;': '•'
};

/**
 * Очищує HTML-рядок від тегів, декодує базові сутності та нормалізує пробіли.
 */
export function cleanHtmlText(input: string | null | undefined, maxLength?: number): string {
  if (!input) return '';

  const withoutScripts = input
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<\/(p|div|li|h[1-6])>/gi, ' ');

  const withoutTags = withoutScripts.replace(/<[^>]+>/g, ' ');

  const decoded = withoutTags
    .replace(/&(nbsp|amp|lt|gt|quot|#39|apos|ndash|mdash|bull);/gi, (entity) => {
      return HTML_ENTITIES[entity.toLowerCase()] ?? entity;
    })
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCharCode(Number(code)));

  const collapsed = decoded.replace(/\s+/g, ' ').trim();

  if (maxLength && collapsed.length > maxLength) {
    return `${collapsed.slice(0, Math.max(0, maxLength - 1)).trimEnd()}…`;
  }

  return collapsed;
}

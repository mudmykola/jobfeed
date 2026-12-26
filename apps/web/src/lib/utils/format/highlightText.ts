export interface TextSegment {
  text: string;
  match: boolean;
}

/**
 * Безпечно розбиває текст на сегменти для підсвітки пошукового запиту (без innerHTML та ICU RegExp).
 * Ігнорує занадто короткі токени (< 2 символів), щоб не засмічувати картки.
 */
export function splitHighlightSegments(source: string, query: string): TextSegment[] {
  const trimmed = query.trim();
  if (!source || trimmed.length < 2) {
    return [{ text: source, match: false }];
  }

  const tokens = Array.from(
    new Set(
      trimmed
        .toLowerCase()
        .split(/\s+/)
        .filter((token) => token.length >= 2)
    )
  ).slice(0, 6);

  if (tokens.length === 0) {
    return [{ text: source, match: false }];
  }

  const lower = source.toLowerCase();
  const ranges: Array<[number, number]> = [];

  for (const token of tokens) {
    let startIdx = 0;
    while (startIdx < lower.length) {
      const idx = lower.indexOf(token, startIdx);
      if (idx === -1) break;
      ranges.push([idx, idx + token.length]);
      startIdx = idx + token.length;
    }
  }

  if (ranges.length === 0) {
    return [{ text: source, match: false }];
  }

  ranges.sort((a, b) => a[0] - b[0] || b[1] - a[1]);

  const merged: Array<[number, number]> = [];
  for (const [start, end] of ranges) {
    const prev = merged[merged.length - 1];
    if (!prev || start > prev[1]) {
      merged.push([start, end]);
    } else if (end > prev[1]) {
      prev[1] = end;
    }
  }

  const segments: TextSegment[] = [];
  let cursor = 0;

  for (const [start, end] of merged) {
    if (start > cursor) {
      segments.push({ text: source.slice(cursor, start), match: false });
    }
    segments.push({ text: source.slice(start, end), match: true });
    cursor = end;
  }

  if (cursor < source.length) {
    segments.push({ text: source.slice(cursor), match: false });
  }

  return segments;
}

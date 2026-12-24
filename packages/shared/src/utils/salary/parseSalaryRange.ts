import type { Currency, SalaryRange } from '../../types/job.ts';

function detectCurrency(raw: string): Currency | null {
  const lower = raw.toLowerCase();
  if (raw.includes('$') || /\busd\b/.test(lower)) return 'USD';
  if (raw.includes('€') || /\beur\b/.test(lower)) return 'EUR';
  if (
    raw.includes('₴') ||
    /\buah\b/.test(lower) ||
    lower.includes('грн')
  ) {
    return 'UAH';
  }
  return null;
}

function parseNumericToken(token: string): number | null {
  const cleaned = token
    .trim()
    .replace(/[\s\u00A0\u202F,]/g, '')
    .toLowerCase();

  if (!cleaned) return null;

  const kMatch = cleaned.match(/^(\d+(?:\.\d+)?)k$/);
  if (kMatch && kMatch[1]) {
    return Math.round(parseFloat(kMatch[1]) * 1000);
  }

  const num = Number(cleaned);
  if (!Number.isFinite(num) || num <= 0) return null;
  return Math.round(num);
}

/**
 * Нормалізує текстові представлення зарплатних вилок у структурований діапазон.
 * Підтримує формати Djinni, DOU, Work.ua та LinkedIn:
 * "$2500 - $4000", "від $3000", "до $5000", "40 000 – 65 000 грн", "€3k-4.5k", "3500 USD".
 */
export function parseSalaryRange(raw: string | null | undefined): SalaryRange | null {
  if (!raw) return null;
  const normalized = raw.replace(/\u00A0|\u202F/g, ' ').trim();
  if (!normalized) return null;

  const currency = detectCurrency(normalized);
  if (!currency) return null;

  const lower = normalized.toLowerCase();
  const isFromOnly = /(?:^|\s)(?:від|from|от)(?=\s|$)|\+/.test(lower);
  const isToOnly = /(?:^|\s)(?:до|up to|to)(?=\s|$)/.test(lower);

  const numberPattern = /\d{1,3}(?:[\s,]\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?[kK]?/g;
  const matches = normalized.match(numberPattern);
  if (!matches || matches.length === 0) return null;

  const numbers = matches
    .map(parseNumericToken)
    .filter((value): value is number => value !== null);

  if (numbers.length === 0) return null;

  if (numbers.length >= 2) {
    const first = numbers[0]!;
    const second = numbers[1]!;
    const min = Math.min(first, second);
    const max = Math.max(first, second);
    return { min, max, currency };
  }

  const single = numbers[0]!;
  if (isToOnly && !isFromOnly) {
    return { min: null, max: single, currency };
  }
  if (isFromOnly && !isToOnly) {
    return { min: single, max: null, currency };
  }

  return { min: single, max: single, currency };
}

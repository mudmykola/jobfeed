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
 * Нормалізує текстові представлення зарплатних вилок у структурований місячний діапазон.
 * Підтримує формати Djinni, DOU, Happy Monday та LinkedIn:
 * "$2500 - $4000", "від $3000", "до $5000", "40 000 – 65 000 грн", "€3k-4.5k", "$80k/yr", "$25/hr".
 */
export function parseSalaryRange(raw: string | null | undefined): SalaryRange | null {
  if (!raw) return null;
  const normalized = raw.replace(/\u00A0|\u202F/g, ' ').trim();
  if (!normalized) return null;

  const currency = detectCurrency(normalized);
  if (!currency) return null;

  // Відсікаємо бонусні дописки на кшталт "+ $500 bonus", щоб не ламати основну вилку
  const withoutBonus = normalized
    .replace(/(?:\+|plus)\s*[^,\n]*?(?:bonus|бонус|sign-on)[^,\n]*/gi, '')
    .trim();

  const lower = withoutBonus.toLowerCase();
  const isHourly = /(?:\/|\bper\s+)(?:hr|hour|h)\b|\bhourly\b/.test(lower);
  const isAnnual = !isHourly && /(?:\/|\bper\s+)(?:yr|year|annum|y)\b|\b(?:annually|yearly|p\.a\.)\b/.test(lower);

  const normalizePeriod = (val: number): number => {
    if (isHourly) return Math.round(val * 160);
    if (isAnnual) return Math.round(val / 12);
    return val;
  };

  const isFromOnly = /(?:^|\s)(?:від|from|от)(?=\s|$)|\+\s*$/.test(lower);
  const isToOnly = /(?:^|\s)(?:до|up to|to)(?=\s|$)/.test(lower);

  const numberPattern = /\d{1,3}(?:[\s,]\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?[kK]?/g;
  const matches = withoutBonus.match(numberPattern);
  if (!matches || matches.length === 0) return null;

  const numbers = matches
    .map(parseNumericToken)
    .filter((value): value is number => value !== null);

  if (numbers.length === 0) return null;

  if (numbers.length >= 2) {
    const first = normalizePeriod(numbers[0]!);
    const second = normalizePeriod(numbers[1]!);
    // Захист від "3000 + 500" (коли друге число — надто мала доплата)
    if (withoutBonus.includes('+') && second < first * 0.35) {
      return { min: first, max: null, currency };
    }
    const min = Math.min(first, second);
    const max = Math.max(first, second);
    return { min, max, currency };
  }

  const single = normalizePeriod(numbers[0]!);
  if (isToOnly && !isFromOnly) {
    return { min: null, max: single, currency };
  }
  if (isFromOnly && !isToOnly) {
    return { min: single, max: null, currency };
  }

  return { min: single, max: single, currency };
}

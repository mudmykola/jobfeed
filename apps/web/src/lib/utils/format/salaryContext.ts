import type { Currency } from '@jobfeed/shared';

export interface SalaryMarketContext {
  pctAbove: number;
  medianUsd: number;
  medianLabel: string;
}

const ABOVE_MARKET_THRESHOLD = 1.15;

export function formatCompactUsd(amount: number): string {
  if (amount >= 1000) {
    const k = amount / 1000;
    const formatted = Number.isInteger(k) ? String(k) : k.toFixed(1);
    return `$${formatted}k`;
  }
  return `$${Math.round(amount)}`;
}

function toUsdMidpoint(
  min: number | null,
  max: number | null,
  currency: Currency | null
): number | null {
  let raw: number | null = null;
  if (min !== null && max !== null) {
    raw = (min + max) / 2;
  } else if (max !== null) {
    raw = max;
  } else if (min !== null) {
    raw = min;
  }

  if (raw === null || raw <= 0) return null;

  const curr = currency ?? 'USD';
  if (curr === 'UAH') return raw / 41;
  if (curr === 'EUR') return raw * 1.08;
  return raw;
}

/**
 * Повертає контекст «вище ринку», якщо зарплата вакансії принаймні на 15% перевищує
 * медіану поточної стрічки (в USD-еквіваленті).
 */
export function computeAboveMarketSalary(
  min: number | null,
  max: number | null,
  currency: Currency | null,
  medianUsd: number | null | undefined
): SalaryMarketContext | null {
  if (!medianUsd || medianUsd < 300) return null;

  const usdValue = toUsdMidpoint(min, max, currency);
  if (usdValue === null || usdValue < medianUsd * ABOVE_MARKET_THRESHOLD) {
    return null;
  }

  const pctAbove = Math.round(((usdValue - medianUsd) / medianUsd) * 100);
  if (pctAbove < 15) return null;

  return {
    pctAbove,
    medianUsd,
    medianLabel: formatCompactUsd(medianUsd)
  };
}

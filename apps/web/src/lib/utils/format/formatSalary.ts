import type { Currency } from '@jobfeed/shared';

function formatNumber(value: number): string {
  return new Intl.NumberFormat('uk-UA', {
    maximumFractionDigits: 0
  }).format(value);
}

export function formatSalary(
  min: number | null,
  max: number | null,
  currency: Currency | null
): string | null {
  if (min === null && max === null) return null;
  const curr = currency ?? 'USD';

  const formatAmount = (amount: number): string => {
    if (curr === 'USD') return `$${formatNumber(amount)}`;
    if (curr === 'EUR') return `€${formatNumber(amount)}`;
    return `${formatNumber(amount)} ₴`;
  };

  if (min !== null && max !== null) {
    if (min === max) return formatAmount(min);
    if (curr === 'UAH') {
      return `${formatNumber(min)} – ${formatNumber(max)} ₴`;
    }
    const prefix = curr === 'USD' ? '$' : '€';
    return `${prefix}${formatNumber(min)} – ${prefix}${formatNumber(max)}`;
  }

  if (min !== null) return `від ${formatAmount(min)}`;
  if (max !== null) return `до ${formatAmount(max)}`;
  return null;
}

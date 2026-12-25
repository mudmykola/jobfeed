import { describe, expect, it } from 'vitest';
import { formatSalary } from './formatSalary.ts';

describe('formatSalary', () => {
  it('formats USD, EUR, and UAH ranges and single bounds cleanly', () => {
    expect(formatSalary(null, null, null)).toBeNull();
    expect(formatSalary(3000, 4500, 'USD')).toMatch(/^\$3[\s\u00A0]?000 – \$4[\s\u00A0]?500$/);
    expect(formatSalary(3500, 3500, 'EUR')).toMatch(/^€3[\s\u00A0]?500$/);
    expect(formatSalary(80000, 120000, 'UAH')).toMatch(/^80[\s\u00A0]?000 – 120[\s\u00A0]?000 ₴$/);
    expect(formatSalary(2500, null, 'USD')).toMatch(/^від \$2[\s\u00A0]?500$/);
    expect(formatSalary(null, 5000, 'EUR')).toMatch(/^до €5[\s\u00A0]?000$/);
  });
});

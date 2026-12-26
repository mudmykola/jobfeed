import { describe, expect, it } from 'vitest';
import { isValidClarityProjectId } from './clarity';

describe('clarity helpers', () => {
  it('accepts valid alphanumeric Clarity project IDs and rejects unsafe or empty values', () => {
    expect(isValidClarityProjectId('zz3qr93u0n')).toBe(true);
    expect(isValidClarityProjectId('  Ab12Cd34Ef  ')).toBe(true);
    expect(isValidClarityProjectId('')).toBe(false);
    expect(isValidClarityProjectId(null)).toBe(false);
    expect(isValidClarityProjectId(undefined)).toBe(false);
    expect(isValidClarityProjectId('zz3qr93u0n?evil=1')).toBe(false);
    expect(isValidClarityProjectId('../evil')).toBe(false);
  });
});

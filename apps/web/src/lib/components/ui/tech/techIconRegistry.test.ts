import { AVAILABLE_SKILLS, POPULAR_TAGS } from '@jobfeed/shared';
import { describe, expect, it } from 'vitest';
import { resolveTechIcon } from './techIconRegistry';

describe('resolveTechIcon', () => {
  it('resolves icons for every POPULAR_TAGS and AVAILABLE_SKILLS entry', () => {
    for (const tag of [...POPULAR_TAGS, ...AVAILABLE_SKILLS]) {
      const icon = resolveTechIcon(tag);
      expect(icon, `Missing icon for "${tag}"`).not.toBeNull();
      expect(icon?.path.length).toBeGreaterThan(10);
      expect(icon?.color).toMatch(/^#[0-9A-Fa-f]{6}$/);
    }
  });

  it('normalizes aliases, hash prefixes, and case cleanly', () => {
    expect(resolveTechIcon('Vue 3')?.title).toBe('Vue.js');
    expect(resolveTechIcon('#TypeScript')?.title).toBe('TypeScript');
    expect(resolveTechIcon('TS')?.title).toBe('TypeScript');
    expect(resolveTechIcon('Node')?.title).toBe('Node.js');
    expect(resolveTechIcon('Tailwind CSS')?.title).toBe('Tailwind CSS');
    expect(resolveTechIcon('Postgres')?.title).toBe('PostgreSQL');
    expect(resolveTechIcon('Shopify Plus')?.title).toBe('Shopify');
    expect(resolveTechIcon('Liquid')?.title).toBe('Liquid');
    expect(resolveTechIcon('Remote')?.title).toBe('Remote');
  });

  it('lifts dark brand icons to dark-UI safe colors (never pure black)', () => {
    for (const darkBrand of ['Next.js', 'Angular', 'Express', 'Rust', 'Symfony', 'Vercel']) {
      const icon = resolveTechIcon(darkBrand);
      expect(icon).not.toBeNull();
      expect(icon?.color.toLowerCase()).not.toBe('#000000');
      expect(icon?.color.toLowerCase()).not.toBe('#0f0f11');
    }
  });

  it('returns null cleanly for unknown or empty tags', () => {
    expect(resolveTechIcon('')).toBeNull();
    expect(resolveTechIcon('SomeRandomCompanyTag123')).toBeNull();
  });
});

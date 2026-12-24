import { describe, expect, it } from 'vitest';
import { STACK_PRESETS } from '../../constants/sources.ts';
import {
  applyPresetToFilters,
  hasAnyActiveFilter,
  isPresetActive,
  type PresetFilterSnapshot
} from './presets.ts';

function emptyState(overrides: Partial<PresetFilterSnapshot> = {}): PresetFilterSnapshot {
  return {
    q: '',
    sources: [],
    tags: [],
    tagMode: 'any',
    experienceMax: null,
    workFormat: 'all',
    salaryMin: 0,
    status: 'all',
    minScore: null,
    since: null,
    ...overrides
  };
}

describe('STACK_PRESETS logic (isPresetActive & applyPresetToFilters)', () => {
  const allPreset = STACK_PRESETS.find((p) => p.id === 'all')!;
  const vuePreset = STACK_PRESETS.find((p) => p.id === 'vue-nuxt')!;
  const shopifyPreset = STACK_PRESETS.find((p) => p.id === 'shopify')!;
  const remotePreset = STACK_PRESETS.find((p) => p.id === 'remote')!;
  const topMatchPreset = STACK_PRESETS.find((p) => p.id === 'top-match')!;

  it('marks "Усі" inactive when sidebar filters (sources, salary, search, since) are active and resets ALL on click', () => {
    const withSource = emptyState({ sources: ['djinni'], salaryMin: 3000, q: 'Senior' });
    expect(hasAnyActiveFilter(withSource)).toBe(true);
    expect(isPresetActive(allPreset, withSource)).toBe(false);

    const reset = applyPresetToFilters(allPreset, withSource);
    expect(hasAnyActiveFilter(reset)).toBe(false);
    expect(isPresetActive(allPreset, reset)).toBe(true);
  });

  it('combines stack presets with modifiers (Remote + Top Match) without clobbering each other', () => {
    let state = emptyState();

    // Select Vue / Nuxt -> sets ['Vue', 'Nuxt'] with tagMode='any'
    state = applyPresetToFilters(vuePreset, state);
    expect(state.tags).toEqual(['Vue', 'Nuxt']);
    expect(state.tagMode).toBe('any');
    expect(isPresetActive(vuePreset, state)).toBe(true);

    // Toggle Remote ON -> preserves Vue / Nuxt!
    state = applyPresetToFilters(remotePreset, state);
    expect(state.tags).toEqual(['Vue', 'Nuxt']);
    expect(state.workFormat).toBe('remote');
    expect(isPresetActive(vuePreset, state)).toBe(true);
    expect(isPresetActive(remotePreset, state)).toBe(true);

    // Switch stack to Shopify -> replaces stack tags, keeps Remote ON!
    state = applyPresetToFilters(shopifyPreset, state);
    expect(state.tags).toEqual(['Shopify', 'Liquid']);
    expect(state.workFormat).toBe('remote');
    expect(isPresetActive(shopifyPreset, state)).toBe(true);
    expect(isPresetActive(remotePreset, state)).toBe(true);

    // Toggle Top Match ON -> keeps Shopify + Remote!
    state = applyPresetToFilters(topMatchPreset, state);
    expect(state.minScore).toBe(50);
    expect(isPresetActive(topMatchPreset, state)).toBe(true);

    // Click Shopify again -> toggles stack OFF, keeps Remote + Top Match!
    state = applyPresetToFilters(shopifyPreset, state);
    expect(state.tags).toEqual([]);
    expect(state.workFormat).toBe('remote');
    expect(state.minScore).toBe(50);
  });

  it('matches tags case-insensitively and resets tagMode=all to any when applying multi-tag preset', () => {
    const lowerUrl = emptyState({ tags: ['vue', 'nuxt'], tagMode: 'any' });
    expect(isPresetActive(vuePreset, lowerUrl)).toBe(true);

    const andMode = emptyState({ tags: ['React'], tagMode: 'all' });
    const next = applyPresetToFilters(vuePreset, andMode);
    expect(next.tags).toEqual(['Vue', 'Nuxt']);
    expect(next.tagMode).toBe('any');
  });
});

import type { StackPreset } from '../../constants/sources.ts';
import type { JobStatus, TagMatchMode, WorkFormat } from '../../types/job.ts';
import type { SourceSlug } from '../../types/source.ts';

export interface PresetFilterSnapshot {
  q: string;
  sources: SourceSlug[];
  tags: string[];
  tagMode: TagMatchMode;
  experienceMax: number | null;
  workFormat: WorkFormat;
  salaryMin: number;
  status: JobStatus | 'all';
  minScore: number | null;
  since: number | null;
  day?: string | null;
}

export function hasAnyActiveFilter(state: PresetFilterSnapshot): boolean {
  return (
    state.q.trim().length > 0 ||
    state.sources.length > 0 ||
    state.tags.length > 0 ||
    state.experienceMax !== null ||
    state.workFormat !== 'all' ||
    state.salaryMin > 0 ||
    state.status !== 'all' ||
    (state.minScore !== null && state.minScore > 0) ||
    (state.since !== null && state.since > 0) ||
    Boolean(state.day)
  );
}

function sameTagSetCaseInsensitive(a: readonly string[], b: readonly string[]): boolean {
  if (a.length !== b.length) return false;
  const setA = new Set(a.map((t) => t.trim().toLowerCase()));
  if (setA.size !== b.length) return false;
  return b.every((t) => setA.has(t.trim().toLowerCase()));
}

export function isPresetActive(preset: StackPreset, state: PresetFilterSnapshot): boolean {
  if (preset.kind === 'reset') {
    return !hasAnyActiveFilter(state);
  }

  if (preset.kind === 'stack') {
    const presetTags = preset.tags ?? [];
    if (presetTags.length === 0) return false;
    const matchesTags = sameTagSetCaseInsensitive(presetTags, state.tags);
    const compatibleMode = presetTags.length <= 1 || state.tagMode === 'any';
    return matchesTags && compatibleMode;
  }

  // kind === 'modifier'
  if (preset.workFormat && preset.workFormat !== 'all') {
    return state.workFormat === preset.workFormat;
  }
  if (preset.minScore !== undefined && preset.minScore !== null) {
    return state.minScore !== null && state.minScore >= preset.minScore;
  }
  return false;
}

export function applyPresetToFilters(
  preset: StackPreset,
  state: PresetFilterSnapshot
): PresetFilterSnapshot {
  if (preset.kind === 'reset') {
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
      day: null
    };
  }

  if (preset.kind === 'stack') {
    const alreadyActive = isPresetActive(preset, state);
    return {
      ...state,
      tags: alreadyActive ? [] : [...(preset.tags ?? [])],
      tagMode: 'any'
    };
  }

  // kind === 'modifier': toggle independently without clobbering stack/sidebar filters
  if (preset.workFormat && preset.workFormat !== 'all') {
    return {
      ...state,
      workFormat: state.workFormat === preset.workFormat ? 'all' : preset.workFormat
    };
  }

  if (preset.minScore !== undefined && preset.minScore !== null) {
    const alreadyActive = state.minScore !== null && state.minScore >= preset.minScore;
    return {
      ...state,
      minScore: alreadyActive ? null : preset.minScore
    };
  }

  return { ...state };
}

<script lang="ts">
  import {
    getSourceConfig,
    hasAnyActiveFilter,
    isPresetActive,
    STACK_PRESETS,
    type PresetFilterSnapshot,
    type SourceSlug,
    type StackPreset
  } from '@jobfeed/shared';
  import { Bookmark, Globe2, Loader2, RotateCcw, Search, Sparkles, X } from 'lucide-svelte';
  import SourceLogo from '$lib/components/ui/source/SourceLogo.svelte';
  import TechIcon from '$lib/components/ui/tech/TechIcon.svelte';
  import { useI18n } from '$lib/i18n';

  export type FilterChipRemoveAction =
    | { kind: 'q' }
    | { kind: 'source'; value: SourceSlug }
    | { kind: 'tag'; value: string }
    | { kind: 'experienceMax' }
    | { kind: 'workFormat' }
    | { kind: 'salaryMin' }
    | { kind: 'status' }
    | { kind: 'minScore' }
    | { kind: 'since' }
    | { kind: 'day' };

  interface Props {
    filterState: PresetFilterSnapshot;
    hasProfile: boolean;
    pendingPresetId?: string | null;
    isLast24hActive?: boolean;
    savedCount?: number;
    onToggleShortlist?: () => void;
    onPresetSelect: (preset: StackPreset) => void;
    onRemoveChip: (action: FilterChipRemoveAction) => void;
    onResetAll: () => void;
  }

  let {
    filterState,
    hasProfile,
    pendingPresetId = null,
    isLast24hActive = false,
    savedCount = 0,
    onToggleShortlist,
    onPresetSelect,
    onRemoveChip,
    onResetAll
  }: Props = $props();

  const i18n = useI18n();

  function formatPresetLabel(preset: StackPreset): string {
    return i18n.m.presets.labels[preset.id] ?? preset.label;
  }

  const primaryPresets = $derived(
    STACK_PRESETS.filter((p) => p.kind === 'reset' || p.kind === 'stack')
  );

  const modifierPresets = $derived(
    STACK_PRESETS.filter(
      (p) => p.kind === 'modifier' && (!p.requiresProfile || hasProfile)
    )
  );

  const anyActive = $derived(hasAnyActiveFilter(filterState));

  // Show active chips bar whenever any non-trivial filter (especially sidebar filters) is active
  const activeChips = $derived.by(() => {
    const chips: Array<{
      key: string;
      label: string;
      source?: SourceSlug;
      tone?: 'default' | 'emerald' | 'sky' | 'accent';
      action: FilterChipRemoveAction;
    }> = [];

    if (filterState.q.trim()) {
      chips.push({
        key: 'q',
        label: `«${filterState.q.trim()}»`,
        tone: 'accent',
        action: { kind: 'q' }
      });
    }

    for (const slug of filterState.sources) {
      chips.push({
        key: `src-${slug}`,
        label: getSourceConfig(slug).name,
        source: slug,
        action: { kind: 'source', value: slug }
      });
    }

    for (const tag of filterState.tags) {
      chips.push({
        key: `tag-${tag.toLowerCase()}`,
        label: tag,
        tone: 'accent',
        action: { kind: 'tag', value: tag }
      });
    }

    if (filterState.workFormat !== 'all') {
      chips.push({
        key: `fmt-${filterState.workFormat}`,
        label: i18n.m.workFormats[filterState.workFormat] ?? filterState.workFormat,
        tone: 'emerald',
        action: { kind: 'workFormat' }
      });
    }

    if (filterState.salaryMin > 0) {
      chips.push({
        key: 'salary',
        label: i18n.fmt(i18n.m.presets.chipFromSalary, {
          amount: filterState.salaryMin.toLocaleString(i18n.locale === 'en' ? 'en-US' : 'uk-UA')
        }),
        tone: 'emerald',
        action: { kind: 'salaryMin' }
      });
    }

    if (filterState.experienceMax !== null) {
      chips.push({
        key: 'exp',
        label: i18n.fmt(i18n.m.presets.chipUpToExp, { years: filterState.experienceMax }),
        action: { kind: 'experienceMax' }
      });
    }

    if (filterState.status !== 'all') {
      chips.push({
        key: `status-${filterState.status}`,
        label: i18n.m.statuses[filterState.status],
        action: { kind: 'status' }
      });
    }

    if (filterState.minScore !== null && filterState.minScore > 0) {
      chips.push({
        key: 'score',
        label: i18n.fmt(i18n.m.presets.chipMatchScore, { score: filterState.minScore }),
        tone: 'sky',
        action: { kind: 'minScore' }
      });
    }

    if (filterState.since !== null && filterState.since > 0) {
      chips.push({
        key: 'since',
        label: isLast24hActive ? i18n.m.presets.chipLast24h : i18n.m.presets.chipOnlyNew,
        tone: 'emerald',
        action: { kind: 'since' }
      });
    }

    if (filterState.day) {
      chips.push({
        key: `day-${filterState.day}`,
        label: filterState.day,
        tone: 'accent',
        action: { kind: 'day' }
      });
    }

    return chips;
  });

  function getChipToneClass(tone?: 'default' | 'emerald' | 'sky' | 'accent'): string {
    if (tone === 'emerald') {
      return 'border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 hover:border-emerald-500/60';
    }
    if (tone === 'sky') {
      return 'border-sky-500/35 bg-sky-500/10 text-sky-700 dark:text-sky-300 hover:border-sky-500/60';
    }
    if (tone === 'accent') {
      return 'border-accent/40 bg-accent-soft text-accent hover:border-accent/70';
    }
    return 'border-border-subtle bg-surface text-secondary hover:border-border-strong hover:text-primary';
  }
</script>

<div class="jobs-presets space-y-2">
  <!-- Row 1: Two-zone Preset Bar (Reset + Stack Presets | Independent Modifiers) -->
  <div
    class="jobs-list__presets flex flex-wrap items-center gap-1.5"
    role="group"
    aria-label={i18n.m.presets.groupAria}
  >
    {#each primaryPresets as preset (preset.id)}
      <button
        type="button"
        aria-pressed={isPresetActive(preset, filterState)}
        onclick={() => onPresetSelect(preset)}
        class="jobs-list__preset jobs-list__preset--{preset.kind} inline-flex items-center gap-1.5 rounded-control border px-2.5 py-1 text-xs font-medium transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 {isPresetActive(
          preset,
          filterState
        )
          ? 'jobs-list__preset--active border-accent bg-accent-soft text-accent shadow-[0_0_14px_-8px_rgba(59,130,246,0.9)]'
          : 'border-border-subtle bg-surface text-secondary hover:border-border-strong hover:text-primary'}"
      >
        {#if pendingPresetId === preset.id}
          <Loader2 class="h-3 w-3 animate-spin" aria-hidden="true" />
        {:else if preset.tags && preset.tags.length > 0}
          <TechIcon tag={preset.tags[0]} size="xs" />
        {/if}
        <span>{formatPresetLabel(preset)}</span>
      </button>
    {/each}

    <span
      class="jobs-list__presets-divider mx-0.5 hidden h-4 w-px bg-border-subtle sm:inline-block"
      aria-hidden="true"
    ></span>

    {#each modifierPresets as preset (preset.id)}
      <button
        type="button"
        aria-pressed={isPresetActive(preset, filterState)}
        onclick={() => onPresetSelect(preset)}
        class="jobs-list__preset jobs-list__preset--modifier inline-flex items-center gap-1.5 rounded-control border px-2.5 py-1 text-xs font-medium transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/60 {isPresetActive(
          preset,
          filterState
        )
          ? 'jobs-list__preset--active border-emerald-500/50 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 shadow-[0_0_14px_-8px_rgba(16,185,129,0.85)]'
          : 'border-border-subtle bg-surface text-secondary hover:border-border-strong hover:text-primary'}"
      >
        {#if pendingPresetId === preset.id}
          <Loader2 class="h-3 w-3 animate-spin" aria-hidden="true" />
        {:else if preset.workFormat === 'remote'}
          <Globe2 class="h-3 w-3 opacity-80" aria-hidden="true" />
        {:else}
          <Sparkles class="h-3 w-3 opacity-80" aria-hidden="true" />
        {/if}
        <span>{formatPresetLabel(preset)}</span>
      </button>
    {/each}

    {#if onToggleShortlist && (savedCount > 0 || filterState.status === 'saved')}
      <span
        class="jobs-list__presets-divider mx-0.5 hidden h-4 w-px bg-border-subtle sm:inline-block"
        aria-hidden="true"
      ></span>
      <button
        type="button"
        aria-pressed={filterState.status === 'saved'}
        onclick={onToggleShortlist}
        title={i18n.m.shortlist.chipTitle}
        class="jobs-list__preset jobs-list__preset--shortlist inline-flex items-center gap-1.5 rounded-control border px-2.5 py-1 text-xs font-medium transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500/60 {filterState.status === 'saved'
          ? 'jobs-list__preset--active border-sky-500/60 bg-sky-500/18 text-sky-800 dark:text-sky-200 shadow-[0_0_14px_-8px_rgba(56,189,248,0.85)]'
          : 'border-sky-500/30 bg-sky-500/8 text-sky-700 dark:text-sky-300 hover:border-sky-400/60 hover:bg-sky-500/14'}"
      >
        {#if pendingPresetId === 'shortlist'}
          <Loader2 class="h-3 w-3 animate-spin" aria-hidden="true" />
        {:else}
          <Bookmark class="h-3 w-3 opacity-90" aria-hidden="true" />
        {/if}
        <span>{i18n.m.shortlist.chipLabel}</span>
        <span
          class="rounded px-1 font-mono tabular-nums text-[10px] {filterState.status === 'saved'
            ? 'bg-sky-500/20 text-sky-900 dark:bg-sky-400/25 dark:text-sky-100'
            : 'bg-sky-500/15 text-sky-700 dark:text-sky-300'}"
        >
          {savedCount}
        </span>
      </button>
    {/if}
  </div>

  <!-- Row 2 (Варіант B): Active Filter Chips with 1-click removal -->
  {#if anyActive && activeChips.length > 0}
    <div
      class="jobs-list__active-chips flex flex-wrap items-center gap-1.5"
      aria-label={i18n.m.presets.activeAria}
    >
      <span class="text-[11px] font-medium text-text-muted">{i18n.m.presets.activeLabel}</span>

      {#each activeChips as chip (chip.key)}
        <button
          type="button"
          onclick={() => onRemoveChip(chip.action)}
          title={i18n.fmt(i18n.m.presets.removeFilterTitle, { label: chip.label })}
          class="jobs-list__active-chip inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 {getChipToneClass(
            chip.tone
          )}"
        >
          {#if chip.source}
            <SourceLogo source={chip.source} size="xs" />
          {:else if chip.action.kind === 'tag'}
            <TechIcon tag={chip.action.value} size="xs" />
          {:else if chip.action.kind === 'q'}
            <Search class="h-2.5 w-2.5 opacity-80" aria-hidden="true" />
          {/if}
          <span>{chip.label}</span>
          <X class="h-3 w-3 opacity-75" aria-hidden="true" />
        </button>
      {/each}

      {#if filterState.tags.length > 1 && filterState.tagMode === 'all'}
        <span class="rounded border border-border-subtle bg-canvas px-1.5 py-0.5 font-mono text-[10px] text-text-muted">
          {i18n.m.presets.modeAnd}
        </span>
      {/if}

      <button
        type="button"
        onclick={onResetAll}
        class="jobs-list__clear-all inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium text-text-muted transition-colors hover:bg-surface-hover hover:text-primary cursor-pointer"
      >
        <RotateCcw class="h-3 w-3" aria-hidden="true" />
        <span>{i18n.m.common.resetAll}</span>
      </button>
    </div>
  {/if}
</div>

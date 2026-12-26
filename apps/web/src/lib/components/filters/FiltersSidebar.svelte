<script lang="ts">
  import {
    type JobStatus,
    type SourceSlug,
    type TagMatchMode,
    type WorkFormat
  } from '@jobfeed/shared';
  import { ChevronDown, RotateCcw, SlidersHorizontal } from 'lucide-svelte';
  import Button from '$lib/components/ui/button/Button.svelte';
  import Card from '$lib/components/ui/card/Card.svelte';
  import Select from '$lib/components/ui/select/Select.svelte';
  import { useI18n } from '$lib/i18n';
  import FilterSalaryRange from './FilterSalaryRange.svelte';
  import FilterSourceSelect from './FilterSourceSelect.svelte';
  import FilterTagsSelect from './FilterTagsSelect.svelte';

  interface Props {
    sources: SourceSlug[];
    tags: string[];
    tagMode: TagMatchMode;
    experienceMax: number | null;
    workFormat: WorkFormat;
    salaryMin: number;
    status: JobStatus | 'all';
    minScore: number | null;
    hasProfile: boolean;
    profileCoreSkills?: string[];
    sourceCounts?: Record<SourceSlug, number>;
    tagCounts?: Record<string, number>;
    activeCount: number;
    onApply: () => void;
    onReset: () => void;
  }

  let {
    sources = $bindable([]),
    tags = $bindable([]),
    tagMode = $bindable('any'),
    experienceMax = $bindable(null),
    workFormat = $bindable('all'),
    salaryMin = $bindable(0),
    status = $bindable('all'),
    minScore = $bindable(null),
    hasProfile,
    profileCoreSkills = [],
    sourceCounts,
    tagCounts,
    activeCount,
    onApply,
    onReset
  }: Props = $props();

  const i18n = useI18n();

  let advancedOpen = $state(false);
  let expSelectValue = $derived(experienceMax === null ? '' : String(experienceMax));
  let minScoreSelectValue = $derived(minScore === null ? '' : String(minScore));

  const advancedSummary = $derived.by(() => {
    const labels: string[] = [];
    if (experienceMax !== null) {
      labels.push(i18n.fmt(i18n.m.presets.chipUpToExp, { years: experienceMax }));
    }
    if (workFormat !== 'all') {
      labels.push(i18n.m.workFormats[workFormat]);
    }
    if (salaryMin > 0) {
      const k = salaryMin >= 1000 ? `${Math.round((salaryMin / 1000) * 10) / 10}k` : String(salaryMin);
      labels.push(`$${k}+`);
    }
    if (hasProfile && minScore !== null && minScore > 0) {
      labels.push(`≥${minScore}%`);
    }
    if (status !== 'all') {
      labels.push(i18n.m.statuses[status]);
    }
    return {
      count: labels.length,
      preview: labels.join(' · ')
    };
  });

  function handleMinScoreChange(event: Event) {
    const raw = (event.currentTarget as HTMLSelectElement).value;
    minScore = raw === '' ? null : Number(raw);
    onApply();
  }

  function handleExpChange(event: Event) {
    const raw = (event.currentTarget as HTMLSelectElement).value;
    experienceMax = raw === '' ? null : Number(raw);
    onApply();
  }

  const statuses = $derived<Array<{ value: JobStatus | 'all'; label: string }>>([
    { value: 'all', label: i18n.m.filters.statusAllActive },
    { value: 'new', label: i18n.m.statuses.new },
    { value: 'saved', label: i18n.m.statuses.saved },
    { value: 'applied', label: i18n.m.statuses.applied },
    { value: 'interview', label: i18n.m.statuses.interview },
    { value: 'offer', label: i18n.m.statuses.offer },
    { value: 'rejected', label: i18n.m.statuses.rejected },
    { value: 'hidden', label: i18n.m.statuses.hidden }
  ]);
</script>

<aside
  class="filters-sidebar w-full shrink-0 lg:sticky lg:top-[68px] lg:self-start lg:w-[270px] xl:w-[256px] 2xl:w-[276px] lg:max-h-[calc(100vh-84px)] lg:overflow-y-auto"
  aria-label={i18n.m.filters.sidebarAria}
>
  <Card padding="sm" class="filters-sidebar__card space-y-3">
    <div class="filters-sidebar__header flex items-center justify-between border-b border-border-subtle pb-2.5">
      <div class="filters-sidebar__title-group flex items-center gap-2">
        <h2 class="filters-sidebar__title text-sm font-semibold text-primary">{i18n.m.filters.title}</h2>
        {#if activeCount > 0}
          <span class="filters-sidebar__badge rounded-md bg-accent-soft px-1.5 py-0.5 font-mono tabular-nums text-[11px] font-medium text-accent">
            {activeCount}
          </span>
        {/if}
      </div>
      {#if activeCount > 0}
        <Button variant="ghost" size="sm" onclick={onReset} class="filters-sidebar__reset h-7 px-2 text-xs">
          <RotateCcw class="filters-sidebar__reset-icon h-3 w-3" />
          {i18n.m.filters.reset}
        </Button>
      {/if}
    </div>

    <FilterSourceSelect
      selected={sources}
      counts={sourceCounts}
      onChange={(next) => {
        sources = next;
        onApply();
      }}
    />

    <FilterTagsSelect
      selected={tags}
      {tagMode}
      {tagCounts}
      {profileCoreSkills}
      onChangeTags={(next) => {
        tags = next;
        onApply();
      }}
      onChangeMode={(next) => {
        tagMode = next;
        if (tags.length > 0) onApply();
      }}
    />

    <div class="filters-sidebar__advanced border-t border-border-subtle/80 pt-2.5">
      <button
        type="button"
        onclick={() => (advancedOpen = !advancedOpen)}
        aria-expanded={advancedOpen}
        aria-controls="filters-advanced-panel"
        class="filters-sidebar__advanced-toggle flex w-full items-center justify-between gap-2 rounded-control border px-2.5 py-2 text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 {advancedOpen || advancedSummary.count > 0
          ? 'border-border-strong bg-surface-hover/70 text-primary'
          : 'border-border-subtle/80 bg-canvas/55 text-secondary hover:border-border-strong hover:bg-surface-hover/60 hover:text-primary'}"
      >
        <div class="min-w-0 flex-1 space-y-0.5">
          <div class="flex items-center gap-1.5">
            <SlidersHorizontal class="h-3.5 w-3.5 shrink-0 {advancedSummary.count > 0 ? 'text-accent' : 'text-text-muted'}" />
            <span class="truncate text-xs font-medium text-primary">
              {i18n.m.filters.advancedTitle}
            </span>
            {#if advancedSummary.count > 0}
              <span class="rounded bg-accent-soft px-1.5 py-0.2 font-mono tabular-nums text-[10px] font-semibold text-accent">
                {advancedSummary.count}
              </span>
            {/if}
          </div>
          {#if !advancedOpen}
            <p class="truncate text-[10.5px] {advancedSummary.count > 0 ? 'text-accent/90 font-medium' : 'text-text-muted'}">
              {advancedSummary.count > 0 ? advancedSummary.preview : i18n.m.filters.advancedHint}
            </p>
          {/if}
        </div>

        <ChevronDown
          class="h-3.5 w-3.5 shrink-0 text-text-muted transition-transform duration-200 {advancedOpen ? 'rotate-180 text-primary' : ''}"
        />
      </button>

      <div
        id="filters-advanced-panel"
        inert={!advancedOpen || undefined}
        class="grid transition-[grid-template-rows,opacity] duration-200 ease-out {advancedOpen
          ? 'grid-rows-[1fr] opacity-100'
          : 'grid-rows-[0fr] opacity-0 pointer-events-none'}"
      >
        <div class="min-h-0 overflow-hidden">
          <div class="space-y-3 pt-3">
            <div class="filters-sidebar__row grid grid-cols-2 gap-2.5">
              <div class="filters-sidebar__group filters-sidebar__group--experience space-y-1.5">
                <label for="filter-exp" class="filters-sidebar__label block text-xs font-medium text-secondary">
                  {i18n.m.filters.expLabel}
                </label>
                <Select id="filter-exp" value={expSelectValue} onchange={handleExpChange} class="filters-sidebar__select h-8 text-xs">
                  <option value="">{i18n.m.filters.expAny}</option>
                  <option value="1">{i18n.m.filters.expUpTo1}</option>
                  <option value="2">{i18n.m.filters.expUpTo2}</option>
                  <option value="3">{i18n.m.filters.expUpTo3}</option>
                  <option value="5">{i18n.m.filters.expUpTo5}</option>
                </Select>
              </div>

              <div class="filters-sidebar__group filters-sidebar__group--format space-y-1.5">
                <label for="filter-format" class="filters-sidebar__label block text-xs font-medium text-secondary">
                  {i18n.m.filters.formatLabel}
                </label>
                <Select
                  id="filter-format"
                  bind:value={workFormat}
                  onchange={() => onApply()}
                  class="filters-sidebar__select h-8 text-xs"
                >
                  <option value="all">{i18n.m.workFormats.all}</option>
                  <option value="remote">{i18n.m.workFormats.remote}</option>
                  <option value="hybrid">{i18n.m.workFormats.hybrid}</option>
                  <option value="office">{i18n.m.workFormats.office}</option>
                </Select>
              </div>
            </div>

            <FilterSalaryRange
              bind:value={salaryMin}
              onChange={() => onApply()}
            />

            {#if hasProfile}
              <div class="filters-sidebar__group filters-sidebar__group--relevance space-y-1.5">
                <label for="filter-min-score" class="filters-sidebar__label block text-xs font-medium text-secondary">
                  {i18n.m.filters.relevanceLabel}
                </label>
                <Select
                  id="filter-min-score"
                  value={minScoreSelectValue}
                  onchange={handleMinScoreChange}
                  class="filters-sidebar__select h-8 text-xs"
                >
                  <option value="">{i18n.m.filters.relevanceAll}</option>
                  <option value="35">{i18n.m.filters.relevance35}</option>
                  <option value="50">{i18n.m.filters.relevance50}</option>
                  <option value="70">{i18n.m.filters.relevance70}</option>
                </Select>
              </div>
            {/if}

            <div class="filters-sidebar__group filters-sidebar__group--status space-y-1.5">
              <label for="filter-status" class="filters-sidebar__label block text-xs font-medium text-secondary">
                {i18n.m.filters.statusLabel}
              </label>
              <Select
                id="filter-status"
                bind:value={status}
                onchange={() => onApply()}
                class="filters-sidebar__select h-8 text-xs"
              >
                {#each statuses as item}
                  <option value={item.value}>{item.label}</option>
                {/each}
              </Select>
            </div>
          </div>
        </div>
      </div>
    </div>
  </Card>
</aside>

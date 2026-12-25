<script lang="ts">
  import {
    type JobStatus,
    type SourceSlug,
    type TagMatchMode,
    type WorkFormat
  } from '@jobfeed/shared';
  import { RotateCcw } from 'lucide-svelte';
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

  let expSelectValue = $derived(experienceMax === null ? '' : String(experienceMax));
  let minScoreSelectValue = $derived(minScore === null ? '' : String(minScore));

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
  </Card>
</aside>

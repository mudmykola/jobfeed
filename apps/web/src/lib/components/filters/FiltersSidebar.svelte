<script lang="ts">
  import {
    JOB_STATUS_LABELS,
    type JobStatus,
    type SourceSlug,
    type TagMatchMode,
    type WorkFormat
  } from '@jobfeed/shared';
  import { RotateCcw } from 'lucide-svelte';
  import Button from '$lib/components/ui/button/Button.svelte';
  import Card from '$lib/components/ui/card/Card.svelte';
  import Select from '$lib/components/ui/select/Select.svelte';
  import FilterSalaryRange from './FilterSalaryRange.svelte';
  import FilterSearchInput from './FilterSearchInput.svelte';
  import FilterSourceSelect from './FilterSourceSelect.svelte';
  import FilterTagsSelect from './FilterTagsSelect.svelte';

  interface Props {
    q: string;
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
    q = $bindable(''),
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

  const statuses: Array<{ value: JobStatus | 'all'; label: string }> = [
    { value: 'all', label: 'Усі активні' },
    { value: 'new', label: JOB_STATUS_LABELS.new },
    { value: 'saved', label: JOB_STATUS_LABELS.saved },
    { value: 'applied', label: JOB_STATUS_LABELS.applied },
    { value: 'interview', label: JOB_STATUS_LABELS.interview },
    { value: 'offer', label: JOB_STATUS_LABELS.offer },
    { value: 'rejected', label: JOB_STATUS_LABELS.rejected },
    { value: 'hidden', label: JOB_STATUS_LABELS.hidden }
  ];
</script>

<aside
  class="filters-sidebar w-full shrink-0 lg:sticky lg:top-[68px] lg:self-start lg:w-[270px] xl:w-[256px] 2xl:w-[276px] lg:max-h-[calc(100vh-84px)] lg:overflow-y-auto"
  aria-label="Фільтри вакансій"
>
  <Card padding="sm" class="filters-sidebar__card space-y-3">
    <div class="filters-sidebar__header flex items-center justify-between border-b border-border-subtle pb-2.5">
      <div class="filters-sidebar__title-group flex items-center gap-2">
        <h2 class="filters-sidebar__title text-sm font-semibold text-primary">Фільтри</h2>
        {#if activeCount > 0}
          <span class="filters-sidebar__badge rounded-md bg-accent-soft px-1.5 py-0.5 font-mono tabular-nums text-[11px] font-medium text-accent">
            {activeCount}
          </span>
        {/if}
      </div>
      {#if activeCount > 0}
        <Button variant="ghost" size="sm" onclick={onReset} class="filters-sidebar__reset h-7 px-2 text-xs">
          <RotateCcw class="filters-sidebar__reset-icon h-3 w-3" />
          Скинути
        </Button>
      {/if}
    </div>

    <FilterSearchInput bind:value={q} {onApply} />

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
        <label for="filter-exp" class="filters-sidebar__label block text-xs font-medium text-secondary">Досвід</label>
        <Select id="filter-exp" value={expSelectValue} onchange={handleExpChange} class="filters-sidebar__select h-8 text-xs">
          <option value="">Будь-який</option>
          <option value="1">До 1 року</option>
          <option value="2">До 2 років</option>
          <option value="3">До 3 років</option>
          <option value="5">До 5 років</option>
        </Select>
      </div>

      <div class="filters-sidebar__group filters-sidebar__group--format space-y-1.5">
        <label for="filter-format" class="filters-sidebar__label block text-xs font-medium text-secondary">Формат</label>
        <Select
          id="filter-format"
          bind:value={workFormat}
          onchange={() => onApply()}
          class="filters-sidebar__select h-8 text-xs"
        >
          <option value="all">Усі</option>
          <option value="remote">Віддалено</option>
          <option value="hybrid">Гібрид</option>
          <option value="office">Офіс</option>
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
          Релевантність під профіль
        </label>
        <Select
          id="filter-min-score"
          value={minScoreSelectValue}
          onchange={handleMinScoreChange}
          class="filters-sidebar__select h-8 text-xs"
        >
          <option value="">Усі вакансії</option>
          <option value="35">≥ 35% (прибрати шум)</option>
          <option value="50">≥ 50% (релевантні)</option>
          <option value="70">≥ 70% (точний стек)</option>
        </Select>
      </div>
    {/if}

    <div class="filters-sidebar__group filters-sidebar__group--status space-y-1.5">
      <label for="filter-status" class="filters-sidebar__label block text-xs font-medium text-secondary">Статус</label>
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

    <Button variant="secondary" size="sm" class="filters-sidebar__apply w-full" onclick={onApply}>
      Застосувати фільтри
    </Button>
  </Card>
</aside>

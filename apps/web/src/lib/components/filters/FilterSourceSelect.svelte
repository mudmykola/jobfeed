<script lang="ts">
  import { SOURCE_CONFIGS, SOURCE_SLUGS, type SourceSlug } from '@jobfeed/shared';

  interface Props {
    selected: SourceSlug[];
    counts?: Record<SourceSlug, number>;
    onChange: (next: SourceSlug[]) => void;
  }

  let { selected, counts, onChange }: Props = $props();

  function toggle(slug: SourceSlug) {
    if (selected.includes(slug)) {
      onChange(selected.filter((item) => item !== slug));
    } else {
      onChange([...selected, slug]);
    }
  }
</script>

<fieldset class="filter-source space-y-1.5">
  <legend class="filter-source__legend text-xs font-medium text-secondary">Джерела</legend>
  <div class="filter-source__list space-y-1">
    {#each SOURCE_SLUGS as slug}
      <label
        class="filter-source__option filter-source__option--{slug} {selected.includes(slug) ? 'filter-source__option--active border-accent/50 bg-accent-soft text-primary' : 'border-transparent bg-canvas/60 text-secondary hover:bg-surface-hover hover:text-primary'} flex cursor-pointer items-center justify-between rounded-control border px-2.5 py-1.5 text-xs transition-colors"
      >
        <span class="filter-source__label inline-flex items-center gap-2">
          <input
            type="checkbox"
            checked={selected.includes(slug)}
            onchange={() => toggle(slug)}
            class="filter-source__checkbox h-3.5 w-3.5 rounded accent-accent cursor-pointer"
          />
          <span
            class="filter-source__dot h-2 w-2 rounded-full"
            style="background-color: {SOURCE_CONFIGS[slug].colorVar}"
            aria-hidden="true"
          ></span>
          <span class="filter-source__name">{SOURCE_CONFIGS[slug].name}</span>
        </span>
        {#if counts}
          <span class="filter-source__count font-mono tabular-nums text-[11px] text-text-muted">
            {counts[slug]}
          </span>
        {/if}
      </label>
    {/each}
  </div>
</fieldset>

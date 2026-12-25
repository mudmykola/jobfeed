<script lang="ts">
  import { SOURCE_CONFIGS, SOURCE_SLUGS, type SourceSlug } from '@jobfeed/shared';
  import SourceLogo from '$lib/components/ui/source/SourceLogo.svelte';
  import { useI18n } from '$lib/i18n';

  interface Props {
    selected: SourceSlug[];
    counts?: Record<SourceSlug, number>;
    onChange: (next: SourceSlug[]) => void;
  }

  let { selected, counts, onChange }: Props = $props();
  const i18n = useI18n();

  function toggle(slug: SourceSlug) {
    if (selected.includes(slug)) {
      onChange(selected.filter((item) => item !== slug));
    } else {
      onChange([...selected, slug]);
    }
  }

  function selectOnly(event: MouseEvent, slug: SourceSlug) {
    event.preventDefault();
    event.stopPropagation();
    onChange([slug]);
  }

  function clearAll() {
    onChange([]);
  }

  function isSelected(slug: SourceSlug): boolean {
    return selected.includes(slug);
  }

  function isSoleSelected(slug: SourceSlug): boolean {
    return selected.length === 1 && selected[0] === slug;
  }
</script>

<fieldset class="filter-source space-y-2">
  <div class="filter-source__header flex items-center justify-between gap-2">
    <legend class="filter-source__legend flex items-center gap-1.5 text-xs font-medium text-secondary">
      <span>{i18n.m.filters.sourcesTitle}</span>
      {#if selected.length > 0}
        <span class="filter-source__selected-badge rounded bg-accent-soft px-1.5 py-0.2 font-mono tabular-nums text-[10px] font-semibold text-accent">
          {selected.length}/{SOURCE_SLUGS.length}
        </span>
      {/if}
    </legend>

    {#if selected.length > 0}
      <button
        type="button"
        onclick={clearAll}
        class="filter-source__clear-btn text-[11px] font-medium text-text-muted transition-colors hover:text-primary cursor-pointer"
      >
        {i18n.m.filters.sourcesAll}
      </button>
    {/if}
  </div>

  <div class="filter-source__list space-y-1.5">
    {#each SOURCE_SLUGS as slug}
      <div
        style="--src-color: {SOURCE_CONFIGS[slug].colorVar}"
        class="filter-source__option filter-source__option--{slug} {isSelected(slug) ? 'filter-source__option--active' : ''} group relative flex items-center justify-between gap-2 rounded-control border px-2.5 py-1.5 text-xs transition-all duration-150 focus-within:ring-2 focus-within:ring-accent/50 active:scale-[0.99]"
      >
        <label class="filter-source__trigger flex min-w-0 flex-1 cursor-pointer items-center gap-2 select-none">
          <input
            type="checkbox"
            role="switch"
            checked={isSelected(slug)}
            onchange={() => toggle(slug)}
            class="filter-source__input sr-only"
          />
          <SourceLogo source={slug} size="sm" />
          <span
            class="filter-source__name truncate transition-colors {isSelected(slug) ? 'font-medium text-primary' : 'text-secondary group-hover:text-primary'}"
          >
            {SOURCE_CONFIGS[slug].name}
          </span>
        </label>

        <div class="filter-source__right flex shrink-0 items-center gap-1.5">
          {#if !isSoleSelected(slug)}
            <button
              type="button"
              onclick={(e) => selectOnly(e, slug)}
              title={i18n.fmt(i18n.m.filters.sourceOnlyTitle, { name: SOURCE_CONFIGS[slug].name })}
              class="filter-source__only-btn hidden rounded px-1.5 py-0.5 text-[10px] font-medium text-text-muted transition-colors hover:bg-surface hover:text-primary group-hover:inline-flex group-focus-within:inline-flex cursor-pointer"
            >
              {i18n.m.filters.sourceOnly}
            </button>
          {/if}

          {#if counts}
            <span
              class="filter-source__count rounded-md px-1.5 py-0.5 font-mono tabular-nums text-[10px] font-medium transition-colors"
            >
              {counts[slug]}
            </span>
          {/if}

          <button
            type="button"
            tabindex="-1"
            aria-hidden="true"
            onclick={() => toggle(slug)}
            class="filter-source__switch relative inline-flex h-4 w-7 shrink-0 items-center rounded-full border transition-all duration-200 cursor-pointer"
          >
            <span
              class="filter-source__thumb pointer-events-none block h-2.5 w-2.5 rounded-full transition-transform duration-200"
            ></span>
          </button>
        </div>
      </div>
    {/each}
  </div>
</fieldset>

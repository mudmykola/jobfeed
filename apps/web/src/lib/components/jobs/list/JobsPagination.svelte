<script lang="ts">
  import { ChevronLeft, ChevronRight } from 'lucide-svelte';
  import Button from '$lib/components/ui/button/Button.svelte';
  import { useI18n } from '$lib/i18n';

  interface Props {
    page: number;
    pageSize: number;
    totalPages: number;
    total: number;
    onPageChange: (nextPage: number) => void;
    onPageSizeChange: (nextSize: number) => void;
  }

  let { page, pageSize, totalPages, total, onPageChange, onPageSizeChange }: Props = $props();
  const i18n = useI18n();

  const rangeStart = $derived(total === 0 ? 0 : (page - 1) * pageSize + 1);
  const rangeEnd = $derived(Math.min(total, page * pageSize));

  const pageTokens = $derived.by(() => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }

    const tokens: Array<number | 'ellipsis'> = [1];
    const left = Math.max(2, page - 1);
    const right = Math.min(totalPages - 1, page + 1);

    if (left > 2) tokens.push('ellipsis');
    for (let p = left; p <= right; p += 1) {
      tokens.push(p);
    }
    if (right < totalPages - 1) tokens.push('ellipsis');
    tokens.push(totalPages);

    return tokens;
  });

  const pageSizes = [12, 24, 50] as const;
</script>

{#if total > 12 || totalPages > 1}
  <nav
    class="jobs-pagination flex flex-wrap items-center justify-between gap-3 rounded-card border border-border-subtle bg-surface px-4 py-2.5"
    aria-label={i18n.m.pagination.navAria}
  >
    <span class="jobs-pagination__info font-mono tabular-nums text-xs text-secondary">
      {i18n.m.pagination.shownPrefix}
      <strong class="jobs-pagination__range text-primary">{rangeStart}–{rangeEnd}</strong>
      {i18n.m.pagination.of}
      <strong class="jobs-pagination__total text-primary">{total}</strong>
    </span>

    {#if totalPages > 1}
      <div class="jobs-pagination__controls flex items-center gap-1">
        <Button
          variant="secondary"
          size="icon"
          class="jobs-pagination__prev"
          aria-label={i18n.m.feed.prevPage}
          disabled={page <= 1}
          onclick={() => onPageChange(page - 1)}
        >
          <ChevronLeft class="jobs-pagination__icon h-3.5 w-3.5" />
        </Button>

        <div class="jobs-pagination__pages flex items-center gap-1">
          {#each pageTokens as token, i (token === 'ellipsis' ? `e-${i}` : token)}
            {#if token === 'ellipsis'}
              <span class="jobs-pagination__ellipsis px-1.5 font-mono text-xs text-text-muted">…</span>
            {:else}
              <button
                type="button"
                aria-current={token === page ? 'page' : undefined}
                onclick={() => onPageChange(token)}
                class="jobs-pagination__page {token === page ? 'jobs-pagination__page--active border-accent bg-accent text-white' : 'border-border-subtle bg-canvas text-secondary hover:border-border-strong hover:text-primary'} inline-flex h-8 min-w-8 items-center justify-center rounded-control border px-2 font-mono tabular-nums text-xs font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
              >
                {token}
              </button>
            {/if}
          {/each}
        </div>

        <Button
          variant="secondary"
          size="icon"
          class="jobs-pagination__next"
          aria-label={i18n.m.feed.nextPage}
          disabled={page >= totalPages}
          onclick={() => onPageChange(page + 1)}
        >
          <ChevronRight class="jobs-pagination__icon h-3.5 w-3.5" />
        </Button>
      </div>
    {/if}

    <div class="jobs-pagination__size flex items-center gap-1.5 text-xs text-secondary">
      <label for="jobs-page-size" class="jobs-pagination__size-label hidden sm:inline">
        {i18n.m.pagination.perPage}
      </label>
      <select
        id="jobs-page-size"
        value={String(pageSize)}
        onchange={(e) => onPageSizeChange(Number((e.currentTarget as HTMLSelectElement).value))}
        class="jobs-pagination__size-select h-8 rounded-control border border-border-subtle bg-canvas px-2 font-mono tabular-nums text-xs text-primary hover:border-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 cursor-pointer"
      >
        {#each pageSizes as size}
          <option value={String(size)}>{size}</option>
        {/each}
      </select>
    </div>
  </nav>
{/if}

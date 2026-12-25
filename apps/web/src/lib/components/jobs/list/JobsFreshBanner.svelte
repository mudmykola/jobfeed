<script lang="ts">
  import {
    getSourceConfig,
    type SourceSlug,
    type UnseenSummary
  } from '@jobfeed/shared';
  import { CheckCheck, Sparkles, Undo2 } from 'lucide-svelte';
  import SourceLogo from '$lib/components/ui/source/SourceLogo.svelte';
  import { useI18n } from '$lib/i18n';
  import type { MarkAllSeenUndoSnapshot } from '$lib/stores/visitWatermark.svelte';
  import { formatClockOrDate } from '$lib/utils/format/formatDate';

  interface Props {
    unseenSummary: UnseenSummary;
    watermarkMs: number;
    onlyNewActive: boolean;
    selectedSources: SourceSlug[];
    undoSnapshot: MarkAllSeenUndoSnapshot | null;
    onToggleOnlyNew?: () => void;
    onMarkAllSeen?: () => void;
    onUndoMarkAllSeen?: () => void;
    onSelectSource?: (source: SourceSlug) => void;
  }

  let {
    unseenSummary,
    watermarkMs,
    onlyNewActive,
    selectedSources,
    undoSnapshot,
    onToggleOnlyNew,
    onMarkAllSeen,
    onUndoMarkAllSeen,
    onSelectSource
  }: Props = $props();

  const i18n = useI18n();

  const sinceLabel = $derived(watermarkMs > 0 ? formatClockOrDate(watermarkMs, i18n.locale) : '');
  const showBanner = $derived(
    unseenSummary.total > 0 || onlyNewActive || undoSnapshot !== null
  );
  const sourcePills = $derived(
    unseenSummary.bySource.map((item) => {
      const cfg = getSourceConfig(item.source);
      return {
        source: item.source,
        count: item.count,
        label: cfg.name,
        colorVar: cfg.colorVar,
        isSelected: selectedSources.includes(item.source)
      };
    })
  );
</script>

{#if showBanner}
  <div
    class="jobs-fresh-banner flex flex-wrap items-center justify-between gap-2 rounded-card border px-3.5 py-2 text-xs"
    role="status"
    aria-live="polite"
  >
    <div class="jobs-fresh-banner__left flex min-w-0 flex-wrap items-center gap-2">
      {#if unseenSummary.total > 0}
        <div class="jobs-fresh-banner__summary flex items-center gap-2">
          <span class="jobs-fresh-banner__dot h-2 w-2 shrink-0 rounded-full animate-pulse"></span>
          <span class="jobs-fresh-banner__text text-primary">
            <strong class="jobs-fresh-banner__count font-mono tabular-nums font-semibold">
              {unseenSummary.total}
            </strong>
            <span>{i18n.plural(unseenSummary.total, i18n.m.common.plurals.newAdj)}</span>
            {#if sinceLabel}
              <span class="jobs-fresh-banner__since text-text-muted">
                {i18n.m.freshBanner.sincePrefix}
                <span class="font-mono tabular-nums">{sinceLabel}</span>
              </span>
            {/if}
          </span>
        </div>

        {#if sourcePills.length > 0 && onSelectSource}
          <div
            class="jobs-fresh-banner__sources flex flex-wrap items-center gap-1"
            aria-label={i18n.m.freshBanner.sourcesAria}
          >
            {#each sourcePills as pill (pill.source)}
              <button
                type="button"
                onclick={() => onSelectSource(pill.source)}
                style="--src-color: var({pill.colorVar})"
                title={i18n.fmt(i18n.m.freshBanner.filterSourceTitle, {
                  label: pill.label,
                  count: pill.count,
                  unit: i18n.plural(pill.count, i18n.m.common.plurals.newAdj)
                })}
                aria-pressed={pill.isSelected}
                class="jobs-fresh-banner__source-pill {pill.isSelected ? 'jobs-fresh-banner__source-pill--active' : ''} inline-flex h-6 items-center gap-1 rounded-full border px-2 text-[11px] font-medium text-primary transition-colors cursor-pointer"
              >
                <SourceLogo source={pill.source} size="xs" />
                <span class="font-mono tabular-nums text-[10.5px]">{pill.count}</span>
              </button>
            {/each}
          </div>
        {/if}
      {:else if undoSnapshot !== null}
        <div class="jobs-fresh-banner__undo-info flex items-center gap-2 text-secondary">
          <CheckCheck class="h-3.5 w-3.5 text-primary" />
          <span>
            {i18n.m.freshBanner.markedReadPrefix}
            <strong class="font-mono tabular-nums text-primary">{undoSnapshot.markedCount}</strong>
            {i18n.plural(undoSnapshot.markedCount, i18n.m.common.plurals.jobsAcc)}
          </span>
        </div>
      {:else}
        <div class="jobs-fresh-banner__empty flex items-center gap-2 text-secondary">
          <CheckCheck class="h-3.5 w-3.5 text-primary" />
          <span>{i18n.m.freshBanner.allNewSeen}</span>
        </div>
      {/if}
    </div>

    <div class="jobs-fresh-banner__actions flex shrink-0 items-center gap-1.5">
      {#if undoSnapshot !== null && unseenSummary.total === 0 && onUndoMarkAllSeen}
        <button
          type="button"
          onclick={onUndoMarkAllSeen}
          class="jobs-fresh-banner__undo-btn inline-flex h-7 items-center gap-1 rounded-control border border-accent/45 bg-accent/15 px-2.5 text-[11px] font-medium text-accent transition-colors hover:bg-accent/25 cursor-pointer"
        >
          <Undo2 class="h-3 w-3" />
          <span>{i18n.m.common.cancel}</span>
        </button>
      {/if}

      {#if onToggleOnlyNew && (unseenSummary.total > 0 || onlyNewActive)}
        <button
          type="button"
          onclick={onToggleOnlyNew}
          aria-pressed={onlyNewActive}
          class="jobs-fresh-banner__only-new {onlyNewActive ? 'jobs-fresh-banner__only-new--active' : ''} inline-flex h-7 items-center gap-1 rounded-control border px-2.5 text-[11px] font-medium transition-colors cursor-pointer"
        >
          <Sparkles class="h-3 w-3" />
          <span>{onlyNewActive ? i18n.m.freshBanner.showAll : i18n.m.freshBanner.onlyNew}</span>
        </button>
      {/if}

      {#if onMarkAllSeen && unseenSummary.total > 0}
        <button
          type="button"
          onclick={onMarkAllSeen}
          class="jobs-fresh-banner__mark-seen inline-flex h-7 items-center gap-1 rounded-control border border-border-subtle bg-surface/80 px-2.5 text-[11px] font-medium text-secondary transition-colors hover:border-border-strong hover:text-primary cursor-pointer"
        >
          <CheckCheck class="h-3.5 w-3.5" />
          <span>{i18n.m.freshBanner.markAllSeen}</span>
        </button>
      {/if}
    </div>
  </div>
{/if}

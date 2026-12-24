<script lang="ts">
  import type { SourceLatestRunInfo } from '@jobfeed/db';
  import {
    getSourceConfig,
    parseSourceUrlLabel,
    type SourceRecord,
    type SourceSlug
  } from '@jobfeed/shared';
  import {
    AlertTriangle,
    Check,
    ChevronDown,
    Clock,
    Copy,
    ExternalLink,
    Pencil,
    RefreshCw
  } from 'lucide-svelte';
  import { formatRelativeDate } from '$lib/utils/format/formatDate';
  import Badge from '$lib/components/ui/badge/Badge.svelte';
  import SourceBadge from '$lib/components/ui/badge/SourceBadge.svelte';
  import Button from '$lib/components/ui/button/Button.svelte';
  import Card from '$lib/components/ui/card/Card.svelte';

  interface Props {
    source: SourceRecord;
    jobCount: number;
    latestRun?: SourceLatestRunInfo;
    isSyncing?: boolean;
    syncFeedback?: string | null;
    onEdit: (source: SourceRecord) => void;
    onToggle: (source: SourceRecord, nextActive: boolean) => Promise<void>;
    onSyncOne: (slug: SourceSlug) => Promise<void>;
  }

  let {
    source,
    jobCount,
    latestRun,
    isSyncing = false,
    syncFeedback = null,
    onEdit,
    onToggle,
    onSyncOne
  }: Props = $props();

  let urlsExpanded = $state(false);
  let toggling = $state(false);
  let copiedUrl = $state<string | null>(null);

  const sourceConfig = $derived(getSourceConfig(source.slug));
  const colorVar = $derived(sourceConfig.colorVar);

  const urlItems = $derived(
    source.baseUrl
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((url) => ({
        url,
        label: parseSourceUrlLabel(source.slug, url)
      }))
  );

  const runBadge = $derived.by(() => {
    if (!latestRun) {
      return {
        label: 'без логів',
        cls: 'border-border-subtle bg-canvas text-text-muted',
        dot: 'bg-text-muted'
      };
    }
    if (latestRun.status === 'success') {
      const sec = (latestRun.durationMs / 1000).toFixed(1);
      return {
        label: `ok · ${sec}s${latestRun.jobsCreated > 0 ? ` · +${latestRun.jobsCreated}` : ''}`,
        cls: 'border-emerald-500/35 bg-emerald-500/12 text-emerald-400',
        dot: 'bg-emerald-400'
      };
    }
    if (latestRun.status === 'partial') {
      return {
        label: 'partial',
        cls: 'border-amber-500/35 bg-amber-500/12 text-amber-400',
        dot: 'bg-amber-400'
      };
    }
    return {
      label: 'error',
      cls: 'border-red-500/35 bg-red-500/12 text-red-400',
      dot: 'bg-red-400'
    };
  });

  async function handleToggleClick() {
    if (toggling) return;
    toggling = true;
    try {
      await onToggle(source, !source.isActive);
    } finally {
      toggling = false;
    }
  }

  async function handleCopyUrl(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      copiedUrl = url;
      setTimeout(() => {
        if (copiedUrl === url) copiedUrl = null;
      }, 1500);
    } catch {
      // Clipboard unavailable in insecure context
    }
  }
</script>

<Card
  hoverable
  class="source-card source-card--{source.slug} {source.isActive
    ? 'source-card--active'
    : 'source-card--inactive opacity-80'} flex flex-col justify-between gap-3"
>
  <div class="source-card__top space-y-2.5" style="--src-color: {colorVar}">
    <!-- Header row: Source badge + status + Branded Toggle Switch -->
    <div class="source-card__header flex items-center justify-between gap-3">
      <div class="source-card__badges flex flex-wrap items-center gap-1.5">
        <SourceBadge source={source.slug} />

        <a
          href={`/?sources=${source.slug}`}
          title={`Відкрити вакансії ${source.name} у стрічці`}
          class="source-card__job-count inline-flex items-center gap-1 rounded-md border border-border-subtle bg-canvas px-1.5 py-0.5 font-mono tabular-nums text-[11px] text-secondary transition-colors hover:border-accent/50 hover:text-primary"
        >
          <span>{jobCount} вак.</span>
          <ExternalLink class="h-2.5 w-2.5 opacity-70" aria-hidden="true" />
        </a>

        {#if source.parserType === 'browser'}
          <Badge tone="warning" mono class="source-card__parser-badge">browser</Badge>
        {/if}
      </div>

      <button
        type="button"
        role="switch"
        aria-checked={source.isActive}
        aria-label={source.isActive ? `Вимкнути ${source.name}` : `Увімкнути ${source.name}`}
        disabled={toggling}
        onclick={handleToggleClick}
        class="source-card__switch-wrap inline-flex shrink-0 items-center gap-2 rounded-control px-1.5 py-0.5 text-xs transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
      >
        <span class="text-[11px] font-medium {source.isActive ? 'text-primary' : 'text-text-muted'}">
          {source.isActive ? 'Активний' : 'Пауза'}
        </span>
        <span
          class="source-card__switch relative inline-flex h-4 w-7 shrink-0 items-center rounded-full border transition-all duration-200 {source.isActive
            ? 'source-card__switch--active'
            : ''}"
        >
          <span
            class="source-card__thumb pointer-events-none block h-2.5 w-2.5 rounded-full transition-transform duration-200"
          ></span>
        </span>
      </button>
    </div>

    <!-- Title + Latest Run Health Badge -->
    <div class="source-card__meta flex flex-wrap items-center justify-between gap-2">
      <div>
        <h3 class="source-card__title text-sm font-semibold text-primary">{source.name}</h3>
        <p class="text-[11px] text-text-muted">{sourceConfig.description}</p>
      </div>

      <span
        class="source-card__run-badge inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 font-mono tabular-nums text-[11px] {runBadge.cls}"
        title={latestRun?.errorMessage ?? undefined}
      >
        <span class="h-1.5 w-1.5 rounded-full {runBadge.dot}"></span>
        {runBadge.label}
      </span>
    </div>

    {#if latestRun?.status === 'error' && latestRun.errorMessage}
      <div class="source-card__error flex items-start gap-1.5 rounded-control border border-red-500/30 bg-red-500/8 px-2.5 py-1.5 text-[11px] text-red-300">
        <AlertTriangle class="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-400" aria-hidden="true" />
        <span class="line-clamp-2 font-mono">{latestRun.errorMessage}</span>
      </div>
    {/if}

    <!-- Smart Query Chips -->
    <div class="source-card__chips flex flex-wrap items-center gap-1.5 pt-0.5">
      {#each urlItems as item (item.url)}
        <a
          href={item.url}
          target="_blank"
          rel="noreferrer"
          title={item.url}
          class="source-card__chip inline-flex max-w-[220px] items-center gap-1 rounded-md border border-border-subtle bg-canvas/75 px-2 py-0.5 text-[11px] font-medium text-secondary transition-colors hover:border-border-strong hover:text-primary"
        >
          <span class="truncate">{item.label}</span>
          <ExternalLink class="h-2.5 w-2.5 shrink-0 opacity-60" aria-hidden="true" />
        </a>
      {/each}
    </div>

    <!-- Collapsible Raw URLs Accordion -->
    <div class="source-card__accordion">
      <button
        type="button"
        aria-expanded={urlsExpanded}
        onclick={() => (urlsExpanded = !urlsExpanded)}
        class="inline-flex items-center gap-1 text-[11px] font-medium text-text-muted transition-colors hover:text-primary cursor-pointer"
      >
        <ChevronDown
          class="h-3.5 w-3.5 transition-transform duration-150 {urlsExpanded ? 'rotate-180' : ''}"
          aria-hidden="true"
        />
        <span>{urlsExpanded ? 'Сховати URL' : `Показати URL (${urlItems.length})`}</span>
      </button>

      {#if urlsExpanded}
        <div class="source-card__urls mt-2 space-y-1 rounded-control border border-border-subtle bg-canvas/70 p-2">
          {#each urlItems as item (item.url)}
            <div class="flex items-center justify-between gap-2 text-[11px]">
              <a
                href={item.url}
                target="_blank"
                rel="noreferrer"
                class="min-w-0 flex-1 truncate font-mono text-secondary hover:text-accent"
              >
                {item.url}
              </a>
              <button
                type="button"
                onclick={() => handleCopyUrl(item.url)}
                aria-label="Скопіювати URL"
                class="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded text-text-muted transition-colors hover:bg-surface-hover hover:text-primary cursor-pointer"
              >
                {#if copiedUrl === item.url}
                  <Check class="h-3 w-3 text-emerald-400" />
                {:else}
                  <Copy class="h-3 w-3" />
                {/if}
              </button>
            </div>
          {/each}
        </div>
      {/if}
    </div>
  </div>

  <!-- Footer: Sync timestamp + Single-source sync + Edit -->
  <div class="source-card__footer flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle pt-2.5 text-xs text-text-muted">
    <div class="flex items-center gap-2 min-w-0">
      <span class="source-card__synced inline-flex items-center gap-1.5 font-mono tabular-nums text-[11px]">
        <Clock class="source-card__synced-icon h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        {latestRun?.createdAt
          ? formatRelativeDate(latestRun.createdAt)
          : source.lastSyncedAt
            ? formatRelativeDate(source.lastSyncedAt)
            : 'ще не синхр.'}
      </span>

      {#if syncFeedback}
        <span class="truncate text-[11px] font-medium text-emerald-400">{syncFeedback}</span>
      {/if}
    </div>

    <div class="flex items-center gap-1.5">
      <Button
        variant="ghost"
        size="sm"
        disabled={isSyncing}
        class="source-card__sync-one"
        onclick={() => onSyncOne(source.slug)}
      >
        <RefreshCw class="h-3 w-3 {isSyncing ? 'animate-spin' : ''}" />
        <span>{isSyncing ? 'Черга…' : 'Оновити'}</span>
      </Button>

      <Button variant="secondary" size="sm" class="source-card__edit" onclick={() => onEdit(source)}>
        <Pencil class="source-card__edit-icon h-3 w-3" />
        <span>Редагувати</span>
      </Button>
    </div>
  </div>
</Card>

<script lang="ts">
  import type { SourceLatestRunInfo, SourceUptimePoint } from '@jobfeed/db';
  import {
    getSourceConfig,
    parseSourceUrlLabel,
    SYNC_INTERVAL_OPTIONS,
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
    PauseCircle,
    Pencil,
    RefreshCw,
    Timer
  } from 'lucide-svelte';
  import { useI18n } from '$lib/i18n';
  import { formatRelativeDate, formatShortTime } from '$lib/utils/format/formatDate';
  import Badge from '$lib/components/ui/badge/Badge.svelte';
  import Button from '$lib/components/ui/button/Button.svelte';
  import Card from '$lib/components/ui/card/Card.svelte';
  import SourceLogo from '$lib/components/ui/source/SourceLogo.svelte';
  import SourceUptimeBar from './SourceUptimeBar.svelte';

  interface Props {
    source: SourceRecord;
    jobCount: number;
    latestRun?: SourceLatestRunInfo;
    uptimePoints?: SourceUptimePoint[];
    isSyncing?: boolean;
    syncFeedback?: string | null;
    onEdit: (source: SourceRecord) => void;
    onToggle: (source: SourceRecord, nextActive: boolean) => Promise<void>;
    onIntervalChange: (source: SourceRecord, minutes: number) => Promise<void>;
    onSyncOne: (slug: SourceSlug) => Promise<void>;
    onResetCooldown?: (slug: SourceSlug) => Promise<void>;
  }

  let {
    source,
    jobCount,
    latestRun,
    uptimePoints = [],
    isSyncing = false,
    syncFeedback = null,
    onEdit,
    onToggle,
    onIntervalChange,
    onSyncOne,
    onResetCooldown
  }: Props = $props();

  const i18n = useI18n();
  let urlsExpanded = $state(false);
  let toggling = $state(false);
  let updatingInterval = $state(false);
  let copiedUrl = $state<string | null>(null);

  const sourceConfig = $derived(getSourceConfig(source.slug));
  const colorVar = $derived(sourceConfig.colorVar);

  const activeCooldownLabel = $derived.by(() => {
    if (!source.cooldownUntil) return null;
    const untilMs =
      source.cooldownUntil instanceof Date
        ? source.cooldownUntil.getTime()
        : new Date(source.cooldownUntil).getTime();
    if (!Number.isFinite(untilMs) || untilMs <= Date.now()) return null;
    return formatShortTime(new Date(untilMs), i18n.locale);
  });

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
        label: i18n.m.sources.noLogs,
        cls: 'border-border-subtle bg-canvas text-text-muted',
        dot: 'bg-text-muted'
      };
    }
    if (latestRun.status === 'success') {
      const sec = (latestRun.durationMs / 1000).toFixed(1);
      return {
        label: `ok · ${sec}s${latestRun.jobsCreated > 0 ? ` · +${latestRun.jobsCreated}` : ''}`,
        cls: 'border-emerald-500/35 bg-emerald-500/12 text-emerald-700 dark:text-emerald-400',
        dot: 'bg-emerald-500 dark:bg-emerald-400'
      };
    }
    if (latestRun.status === 'partial') {
      return {
        label: 'partial',
        cls: 'border-amber-500/35 bg-amber-500/12 text-amber-700 dark:text-amber-400',
        dot: 'bg-amber-500 dark:bg-amber-400'
      };
    }
    return {
      label: 'error',
      cls: 'border-red-500/35 bg-red-500/12 text-red-700 dark:text-red-400',
      dot: 'bg-red-500 dark:bg-red-400'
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

  async function handleCadenceSelect(event: Event) {
    const minutes = Number((event.currentTarget as HTMLSelectElement).value);
    if (!Number.isFinite(minutes) || minutes === source.syncIntervalMinutes) return;
    updatingInterval = true;
    try {
      await onIntervalChange(source, minutes);
    } finally {
      updatingInterval = false;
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
    <!-- Header row: Glassy 36px Brand Avatar + Title + Branded Toggle Switch -->
    <div class="source-card__header flex items-start justify-between gap-3">
      <div class="source-card__identity flex min-w-0 items-center gap-2.5">
        <SourceLogo source={source.slug} size="lg" />
        <div class="min-w-0">
          <div class="flex flex-wrap items-center gap-1.5">
            <h3 class="source-card__title truncate text-sm font-semibold text-primary">{source.name}</h3>
            <a
              href={`/?sources=${source.slug}`}
              title={i18n.fmt(i18n.m.sources.openInFeedTitle, { name: source.name })}
              class="source-card__job-count inline-flex items-center gap-1 rounded-md border border-border-subtle bg-canvas px-1.5 py-0.5 font-mono tabular-nums text-[10px] text-secondary transition-colors hover:border-accent/50 hover:text-primary"
            >
              <span>{i18n.fmt(i18n.m.sources.jobsShort, { count: jobCount })}</span>
              <ExternalLink class="h-2.5 w-2.5 opacity-70" aria-hidden="true" />
            </a>
            {#if source.parserType === 'browser'}
              <Badge tone="warning" mono class="source-card__parser-badge">browser</Badge>
            {/if}
          </div>
          <p class="mt-0.5 truncate text-[11px] text-text-muted">{sourceConfig.description}</p>
        </div>
      </div>

      <button
        type="button"
        role="switch"
        aria-checked={source.isActive}
        aria-label={source.isActive
          ? i18n.fmt(i18n.m.sources.disableSourceAria, { name: source.name })
          : i18n.fmt(i18n.m.sources.enableSourceAria, { name: source.name })}
        disabled={toggling}
        onclick={handleToggleClick}
        class="source-card__switch-wrap inline-flex shrink-0 items-center gap-2 rounded-control px-1.5 py-0.5 text-xs transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
      >
        <span class="text-[11px] font-medium {source.isActive ? 'text-primary' : 'text-text-muted'}">
          {source.isActive ? i18n.m.sources.statusActive : i18n.m.sources.statusPaused}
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

    <!-- Latest Run Health + Cooldown Row -->
    <div class="source-card__meta flex flex-wrap items-center justify-between gap-2">
      <div class="flex flex-wrap items-center gap-1.5">
        <span
          class="source-card__run-badge inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 font-mono tabular-nums text-[11px] {runBadge.cls}"
          title={latestRun?.errorMessage ?? undefined}
        >
          <span class="h-1.5 w-1.5 rounded-full {runBadge.dot}"></span>
          {runBadge.label}
        </span>

        {#if activeCooldownLabel}
          <span
            class="source-card__cooldown inline-flex items-center gap-1 rounded-md border border-amber-500/40 bg-amber-500/12 px-2 py-0.5 font-mono tabular-nums text-[10px] text-amber-700 dark:text-amber-300"
            title={latestRun?.errorMessage || i18n.m.sources.cooldownTitle}
          >
            <PauseCircle class="h-3 w-3 shrink-0" aria-hidden="true" />
            <span>{i18n.fmt(i18n.m.sources.cooldownLabel, { time: activeCooldownLabel })}</span>
          </span>
          {#if onResetCooldown}
            <button
              type="button"
              onclick={() => onResetCooldown(source.slug)}
              aria-label={i18n.fmt(i18n.m.sources.resetCooldownAria, { name: source.name })}
              class="inline-flex h-5 items-center rounded-md border border-amber-500/40 bg-canvas px-1.5 text-[10px] font-medium text-amber-700 dark:text-amber-300 hover:bg-amber-500/15 cursor-pointer"
            >
              {i18n.m.sources.resetCooldownBtn}
            </button>
          {/if}
        {/if}
      </div>
    </div>

    <!-- 12-Bar Statuspage Uptime Indicator -->
    <SourceUptimeBar points={uptimePoints} />

    {#if latestRun?.status === 'error' && latestRun.errorMessage}
      <div class="source-card__error flex items-start gap-1.5 rounded-control border border-red-500/30 bg-red-500/8 px-2.5 py-1.5 text-[11px] text-red-700 dark:text-red-300">
        <AlertTriangle class="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-600 dark:text-red-400" aria-hidden="true" />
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
        <span>
          {urlsExpanded
            ? i18n.m.sources.hideUrls
            : i18n.fmt(i18n.m.sources.showUrls, { count: urlItems.length })}
        </span>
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
                aria-label={i18n.m.sources.copyUrlAria}
                class="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded text-text-muted transition-colors hover:bg-surface-hover hover:text-primary cursor-pointer"
              >
                {#if copiedUrl === item.url}
                  <Check class="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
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

  <!-- Footer: Sync timestamp + Cadence Selector + Single-source sync + Edit -->
  <div class="source-card__footer flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle pt-2.5 text-xs text-text-muted">
    <div class="flex flex-wrap items-center gap-2 min-w-0">
      <span class="source-card__synced inline-flex items-center gap-1 font-mono tabular-nums text-[11px]">
        <Clock class="source-card__synced-icon h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        {latestRun?.createdAt
          ? formatRelativeDate(latestRun.createdAt, i18n.locale)
          : source.lastSyncedAt
            ? formatRelativeDate(source.lastSyncedAt, i18n.locale)
            : i18n.m.sources.notSyncedYet}
      </span>

      <label class="source-card__cadence inline-flex items-center gap-1 rounded-md border border-border-subtle bg-canvas px-1.5 py-0.5 text-[11px] text-secondary">
        <Timer class="h-3 w-3 text-text-muted" aria-hidden="true" />
        <select
          aria-label={i18n.fmt(i18n.m.sources.cronIntervalAria, { name: source.name })}
          value={source.syncIntervalMinutes}
          disabled={updatingInterval}
          onchange={handleCadenceSelect}
          class="bg-transparent font-mono text-[11px] text-primary focus:outline-none cursor-pointer disabled:opacity-50"
        >
          {#each SYNC_INTERVAL_OPTIONS as opt (opt.minutes)}
            <option value={opt.minutes} class="bg-surface text-primary">
              {i18n.m.sources.intervalsShort[opt.minutes] ?? opt.shortLabel}
            </option>
          {/each}
        </select>
      </label>

      {#if syncFeedback}
        <span class="truncate text-[11px] font-medium text-emerald-700 dark:text-emerald-400">{syncFeedback}</span>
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
        <span>{isSyncing ? i18n.m.sources.queueing : i18n.m.sources.refreshBtn}</span>
      </Button>

      <Button variant="secondary" size="sm" class="source-card__edit" onclick={() => onEdit(source)}>
        <Pencil class="source-card__edit-icon h-3 w-3" />
        <span>{i18n.m.sources.editBtn}</span>
      </Button>
    </div>
  </div>
</Card>

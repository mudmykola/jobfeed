<script lang="ts">
  import { deserialize } from '$app/forms';
  import { invalidateAll, replaceState } from '$app/navigation';
  import { SOURCE_SLUGS, type SourceRecord, type SourceSlug } from '@jobfeed/shared';
  import { ArrowLeft, History, Plus, SlidersHorizontal } from 'lucide-svelte';
  import ScrapeRunsLog from '$lib/components/sources/ScrapeRunsLog.svelte';
  import SeoHead from '$lib/components/seo/SeoHead.svelte';
  import SourceCard from '$lib/components/sources/SourceCard.svelte';
  import SourceFormModal from '$lib/components/sources/SourceFormModal.svelte';
  import SourcesHealthStrip from '$lib/components/sources/SourcesHealthStrip.svelte';
  import Button from '$lib/components/ui/button/Button.svelte';
  import { useI18n } from '$lib/i18n';
  import type { PageData } from './$types';

  interface Props {
    data: PageData;
  }

  let { data }: Props = $props();
  const i18n = useI18n();

  let tabOverride = $state<'sources' | 'runs' | null>(null);
  let modalOpen = $state(false);
  let editingSource = $state<SourceRecord | null>(null);
  let syncingAll = $state(false);
  let syncingSourceSlug = $state<SourceSlug | null>(null);
  let pruningRuns = $state(false);
  let pruneMessage = $state<string | null>(null);
  let sourceFeedback = $state<Partial<Record<SourceSlug, string>>>({});
  let globalBanner = $state<string | null>(null);

  const activeTab = $derived(tabOverride ?? data.initialTab);

  const missingSlugs = $derived.by(() => {
    const existing = new Set(data.sources.map((s) => s.slug));
    return SOURCE_SLUGS.filter((slug) => !existing.has(slug));
  });

  const activeSourcesCount = $derived(data.sources.filter((s) => s.isActive).length);
  const totalUrlsCount = $derived(
    data.sources
      .filter((s) => s.isActive)
      .reduce(
        (sum, s) =>
          sum +
          s.baseUrl
            .split(/\r?\n/)
            .map((line) => line.trim())
            .filter(Boolean).length,
        0
      )
  );

  function handleTabChange(next: 'sources' | 'runs') {
    tabOverride = next;
    if (typeof window !== 'undefined') {
      replaceState(next === 'runs' ? '/sources?tab=runs' : '/sources', {});
    }
  }

  function openCreate() {
    editingSource = null;
    modalOpen = true;
  }

  function openEdit(source: SourceRecord) {
    editingSource = source;
    modalOpen = true;
  }

  async function handleToggleSource(source: SourceRecord, nextActive: boolean) {
    const formData = new FormData();
    formData.set('id', String(source.id));
    formData.set('isActive', nextActive ? '1' : '0');

    const response = await fetch('?/toggle', {
      method: 'POST',
      body: formData
    });
    if (response.ok) {
      await invalidateAll();
    }
  }

  async function handleIntervalChange(source: SourceRecord, minutes: number) {
    const formData = new FormData();
    formData.set('id', String(source.id));
    formData.set('syncIntervalMinutes', String(minutes));

    const response = await fetch('?/interval', {
      method: 'POST',
      body: formData
    });
    if (response.ok) {
      const unitShort = i18n.m.sources.intervalsShort[minutes] ?? `${minutes}m`;
      sourceFeedback = {
        ...sourceFeedback,
        [source.slug]: i18n.fmt(i18n.m.sources.scheduleSaved, { unit: unitShort })
      };
      await invalidateAll();
    }
  }

  async function handlePruneRuns() {
    if (pruningRuns) return;
    pruningRuns = true;
    pruneMessage = null;
    try {
      const response = await fetch('?/pruneRuns', { method: 'POST', body: new FormData() });
      const result = deserialize(await response.text());
      if (result.type === 'success') {
        const deleted = Number(result.data?.deleted ?? 0);
        pruneMessage =
          deleted > 0
            ? i18n.fmt(i18n.m.sources.pruneDeleted, { count: deleted })
            : i18n.m.sources.pruneNone;
        await invalidateAll();
      }
    } finally {
      pruningRuns = false;
    }
  }

  async function handleResetCooldown(slug: SourceSlug) {
    const fd = new FormData();
    fd.set('slug', slug);
    await fetch('?/resetCooldown', { method: 'POST', body: fd });
    await invalidateAll();
  }

  async function handleSyncOne(slug: SourceSlug) {
    if (syncingSourceSlug) return;
    syncingSourceSlug = slug;
    sourceFeedback = { ...sourceFeedback, [slug]: '' };

    try {
      const response = await fetch('/api/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ source: slug })
      });
      const payload = (await response.json()) as { queued?: boolean; message?: string };
      sourceFeedback = {
        ...sourceFeedback,
        [slug]: payload.queued
          ? i18n.m.sources.queuedFeedback
          : (payload.message ?? i18n.m.sources.errorFeedback)
      };

      setTimeout(async () => {
        await invalidateAll();
      }, 4500);
    } catch {
      sourceFeedback = { ...sourceFeedback, [slug]: i18n.m.sources.networkErrorFeedback };
    } finally {
      syncingSourceSlug = null;
    }
  }

  async function handleSyncAll() {
    if (syncingAll) return;
    syncingAll = true;
    globalBanner = null;
    try {
      const response = await fetch('/api/sync', { method: 'POST' });
      const payload = (await response.json()) as { message?: string };
      globalBanner = payload.message ?? i18n.m.sources.syncAllQueued;
      setTimeout(async () => {
        await invalidateAll();
      }, 5000);
    } catch {
      globalBanner = i18n.m.sources.syncAllError;
    } finally {
      syncingAll = false;
    }
  }
</script>

<SeoHead
  origin={data.siteOrigin}
  title={i18n.m.seo.sourcesTitle}
  description={i18n.m.seo.sourcesDesc}
  noindex
/>

<div class="sources-page space-y-4">
  <div class="sources-page__header flex flex-wrap items-center justify-between gap-3">
    <div class="sources-page__heading flex flex-wrap items-center gap-3">
      <div>
        <h1 class="sources-page__title text-lg font-semibold text-primary">
          {i18n.m.sources.pageTitle}
        </h1>
        <p class="sources-page__subtitle mt-0.5 text-xs text-secondary">
          {i18n.m.sources.pageSubtitle}
        </p>
      </div>

      <!-- Primary 2-tab Switcher -->
      <div
        class="sources-page__tabs inline-flex items-center gap-1 rounded-control border border-border-subtle bg-surface p-1"
        role="tablist"
        aria-label={i18n.m.sources.tabsAria}
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'sources'}
          onclick={() => handleTabChange('sources')}
          class="sources-page__tab inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer {activeTab === 'sources'
            ? 'bg-accent text-white'
            : 'text-secondary hover:bg-surface-hover hover:text-primary'}"
        >
          <SlidersHorizontal class="h-3.5 w-3.5" aria-hidden="true" />
          <span>{i18n.m.sources.tabSources}</span>
          <span
            class="rounded px-1.5 py-0.2 font-mono tabular-nums text-[10px] {activeTab === 'sources'
              ? 'bg-white/20 text-white'
              : 'bg-muted text-text-muted'}"
          >
            {data.sources.length}
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'runs'}
          onclick={() => handleTabChange('runs')}
          class="sources-page__tab inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer {activeTab === 'runs'
            ? 'bg-accent text-white'
            : 'text-secondary hover:bg-surface-hover hover:text-primary'}"
        >
          <History class="h-3.5 w-3.5" aria-hidden="true" />
          <span>{i18n.m.sources.tabRuns}</span>
          <span
            class="rounded px-1.5 py-0.2 font-mono tabular-nums text-[10px] {activeTab === 'runs'
              ? 'bg-white/20 text-white'
              : 'bg-muted text-text-muted'}"
          >
            {data.recentRuns.length}
          </span>
        </button>
      </div>
    </div>

    <div class="sources-page__actions flex flex-wrap items-center gap-2">
      {#if missingSlugs.length > 0}
        <Button variant="primary" size="sm" class="sources-page__add" onclick={openCreate}>
          <Plus class="sources-page__add-icon h-3.5 w-3.5" />
          <span class="sources-page__add-label">{i18n.m.sources.addSourceBtn}</span>
        </Button>
      {/if}

      <a
        href="/"
        class="inline-flex h-8 items-center gap-1.5 rounded-control border border-border-subtle bg-surface px-3 text-xs font-medium text-secondary hover:bg-surface-hover hover:text-primary"
      >
        <ArrowLeft class="h-3.5 w-3.5" />
        <span>{i18n.m.sources.backToFeed}</span>
      </a>
    </div>
  </div>

  <!-- Compact 1-row Health Strip -->
  <SourcesHealthStrip
    {activeSourcesCount}
    totalSourcesCount={data.sources.length}
    {totalUrlsCount}
    health24h={data.health24h}
    {syncingAll}
    onSyncAll={handleSyncAll}
    onOpenRunsLog={() => handleTabChange('runs')}
  />

  {#if globalBanner}
    <div class="sources-page__banner flex items-center justify-between gap-2 rounded-control border border-accent/35 bg-accent-soft px-3 py-2 text-xs text-primary">
      <span>{globalBanner}</span>
      <button
        type="button"
        onclick={() => (globalBanner = null)}
        class="text-[11px] font-medium text-secondary hover:text-primary cursor-pointer"
      >
        {i18n.m.common.close}
      </button>
    </div>
  {/if}

  {#if activeTab === 'sources'}
    <div class="sources-page__grid grid grid-cols-1 gap-3 md:grid-cols-2">
      {#each data.sources as source (source.id)}
        <SourceCard
          {source}
          jobCount={data.jobCountsBySource[source.slug] ?? 0}
          latestRun={data.latestBySource[source.slug]}
          uptimePoints={data.uptimeBySource[source.slug] ?? []}
          isSyncing={syncingSourceSlug === source.slug}
          syncFeedback={sourceFeedback[source.slug] ?? null}
          onEdit={openEdit}
          onToggle={handleToggleSource}
          onIntervalChange={handleIntervalChange}
          onSyncOne={handleSyncOne}
          onResetCooldown={handleResetCooldown}
        />
      {/each}
    </div>
  {:else}
    <ScrapeRunsLog
      runs={data.recentRuns}
      pruning={pruningRuns}
      {pruneMessage}
      onPrune={handlePruneRuns}
    />
  {/if}
</div>

<SourceFormModal
  open={modalOpen}
  editing={editingSource}
  availableSlugs={missingSlugs}
  onClose={() => (modalOpen = false)}
/>

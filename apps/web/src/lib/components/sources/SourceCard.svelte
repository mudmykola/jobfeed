<script lang="ts">
  import { enhance } from '$app/forms';
  import type { SourceRecord } from '@jobfeed/shared';
  import { Clock, ExternalLink, Globe, Pencil } from 'lucide-svelte';
  import { formatShortTime } from '$lib/utils/format/formatDate';
  import Badge from '$lib/components/ui/badge/Badge.svelte';
  import SourceBadge from '$lib/components/ui/badge/SourceBadge.svelte';
  import Button from '$lib/components/ui/button/Button.svelte';
  import Card from '$lib/components/ui/card/Card.svelte';

  interface Props {
    source: SourceRecord;
    onEdit: (source: SourceRecord) => void;
  }

  let { source, onEdit }: Props = $props();
  const urls = $derived(
    source.baseUrl
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
  );
</script>

<Card hoverable class="source-card source-card--{source.slug} {source.isActive ? 'source-card--active' : 'source-card--inactive'} flex flex-col justify-between gap-3">
  <div class="source-card__top space-y-2.5">
    <div class="source-card__header flex items-start justify-between gap-3">
      <div class="source-card__badges flex items-center gap-2">
        <SourceBadge source={source.slug} />
        <Badge tone={source.parserType === 'browser' ? 'warning' : 'neutral'} mono class="source-card__parser-badge">
          {source.parserType}
        </Badge>
      </div>

      <form method="POST" action="?/toggle" use:enhance class="source-card__toggle-form">
        <input type="hidden" name="id" value={source.id} />
        <input type="hidden" name="isActive" value={source.isActive ? '0' : '1'} />
        <button
          type="submit"
          class="source-card__toggle {source.isActive ? 'source-card__toggle--active border-emerald-500/35 bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/20' : 'source-card__toggle--inactive border-border-subtle bg-muted text-secondary hover:text-primary'} inline-flex items-center gap-1.5 rounded-control border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
        >
          <span class="source-card__toggle-dot h-1.5 w-1.5 rounded-full {source.isActive ? 'bg-emerald-400' : 'bg-text-muted'}"></span>
          {source.isActive ? 'Активний' : 'Вимкнений'}
        </button>
      </form>
    </div>

    <div class="source-card__info space-y-1">
      <h3 class="source-card__title text-sm font-semibold text-primary">{source.name}</h3>
      <div class="source-card__urls flex flex-col gap-1">
        {#each urls as targetUrl}
          <a
            href={targetUrl}
            target="_blank"
            rel="noreferrer"
            class="source-card__url inline-flex max-w-full items-center gap-1 truncate font-mono text-xs text-secondary hover:text-accent"
          >
            <Globe class="source-card__url-icon h-3 w-3 shrink-0" />
            <span class="source-card__url-text truncate">{targetUrl}</span>
            <ExternalLink class="source-card__external-icon h-3 w-3 shrink-0" />
          </a>
        {/each}
      </div>
    </div>
  </div>

  <div class="source-card__footer flex items-center justify-between border-t border-border-subtle pt-2.5 text-xs text-text-muted">
    <span class="source-card__synced inline-flex items-center gap-1.5 font-mono tabular-nums">
      <Clock class="source-card__synced-icon h-3.5 w-3.5" />
      {formatShortTime(source.lastSyncedAt)}
    </span>

    <Button variant="ghost" size="sm" class="source-card__edit" onclick={() => onEdit(source)}>
      <Pencil class="source-card__edit-icon h-3 w-3" />
      Редагувати
    </Button>
  </div>
</Card>

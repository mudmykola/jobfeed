<script lang="ts">
  import { AlertTriangle } from 'lucide-svelte';
  import Badge from '$lib/components/ui/badge/Badge.svelte';

  interface Props {
    tags: string[];
    experienceYears: number | null;
    warnings?: string[];
    onTagClick?: (tag: string) => void;
  }

  let { tags, experienceYears, warnings = [], onTagClick }: Props = $props();
</script>

<div class="job-card-tags flex flex-wrap items-center gap-1.5">
  {#if experienceYears !== null}
    <Badge tone="accent" mono class="job-card-tags__experience">
      {experienceYears === 0 ? 'Без досвіду' : `${experienceYears}+ р. досвіду`}
    </Badge>
  {/if}

  {#each tags as tag}
    {#if onTagClick}
      <button
        type="button"
        onclick={() => onTagClick(tag)}
        class="job-card-tags__item job-card-tags__item--interactive rounded-md border border-border-subtle bg-muted px-2 py-0.5 text-[11px] font-medium text-secondary transition-colors hover:border-border-strong hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 cursor-pointer"
      >
        {tag}
      </button>
    {:else}
      <Badge class="job-card-tags__item">{tag}</Badge>
    {/if}
  {/each}

  {#each warnings as warning}
    <Badge tone="warning" class="job-card-tags__warning">
      <AlertTriangle class="job-card-tags__warning-icon h-3 w-3" />
      <span>{warning}</span>
    </Badge>
  {/each}
</div>

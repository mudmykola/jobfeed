<script lang="ts">
  import { SAVE_INTENTS, type JobStatus, type SaveIntent } from '@jobfeed/shared';
  import {
    ArrowRight,
    BookmarkCheck,
    Check,
    FileText,
    Flame,
    Moon,
    Search,
    Undo2,
    X
  } from 'lucide-svelte';
  import { useI18n } from '$lib/i18n';

  export interface SaveToastState {
    jobId: number;
    relatedJobIds?: number[];
    title: string;
    company: string;
    previousStatus: JobStatus;
    selectedIntent: SaveIntent | null;
    durationMs: number;
    token: number;
  }

  interface Props {
    toast: SaveToastState | null;
    savedCount: number;
    paused?: boolean;
    onSelectIntent: (jobId: number, intent: SaveIntent) => void;
    onUndo: (jobId: number) => void;
    onOpenShortlist: () => void;
    onDismiss: () => void;
    onPauseChange: (paused: boolean) => void;
  }

  let {
    toast,
    savedCount,
    paused = false,
    onSelectIntent,
    onUndo,
    onOpenShortlist,
    onDismiss,
    onPauseChange
  }: Props = $props();

  const i18n = useI18n();

  const intentButtonTone: Record<SaveIntent, { idle: string; active: string }> = {
    top: {
      idle: 'border-amber-500/30 bg-amber-500/8 text-amber-700 dark:text-amber-200 hover:border-amber-400 hover:bg-amber-500/18',
      active: 'border-amber-500/60 bg-amber-500/20 text-amber-900 dark:border-amber-400/70 dark:bg-amber-500/25 dark:text-amber-100'
    },
    tailor_cv: {
      idle: 'border-border-subtle bg-canvas/70 text-secondary hover:border-violet-400/60 hover:text-violet-700 dark:hover:text-violet-200',
      active: 'border-violet-500/60 bg-violet-500/18 text-violet-800 dark:border-violet-400/70 dark:bg-violet-500/20 dark:text-violet-200'
    },
    research: {
      idle: 'border-border-subtle bg-canvas/70 text-secondary hover:border-sky-400/60 hover:text-sky-700 dark:hover:text-sky-200',
      active: 'border-sky-500/60 bg-sky-500/18 text-sky-800 dark:border-sky-400/70 dark:bg-sky-500/20 dark:text-sky-200'
    },
    later: {
      idle: 'border-border-subtle bg-canvas/70 text-secondary hover:border-border-strong hover:text-primary',
      active: 'border-accent/60 bg-accent/18 text-primary'
    }
  };
</script>

{#if toast}
  <div
    class="save-toast fixed bottom-5 left-1/2 z-40 w-[min(95vw,660px)] -translate-x-1/2 overflow-hidden rounded-card border border-sky-500/40 bg-surface/95 shadow-2xl backdrop-blur-md"
    role="status"
    aria-live="polite"
    onmouseenter={() => onPauseChange(true)}
    onmouseleave={() => onPauseChange(false)}
  >
    <div class="save-toast__body space-y-2 px-3.5 py-2.5">
      <div class="save-toast__header flex items-center justify-between gap-2">
        <div class="save-toast__summary flex min-w-0 items-center gap-2 text-xs">
          <span class="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-sky-500/18 text-sky-700 dark:text-sky-400">
            <BookmarkCheck class="h-3.5 w-3.5" />
          </span>
          <span class="truncate text-secondary">
            {i18n.m.shortlist.toastPrefix}
            <strong class="font-medium text-primary">«{toast.title}»</strong>
            <span class="text-text-muted">· {toast.company}</span>
          </span>
        </div>

        <div class="save-toast__actions flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onclick={onOpenShortlist}
            title={i18n.m.shortlist.toastOpenTitle}
            class="save-toast__open inline-flex h-7 items-center gap-1 rounded-control border border-sky-500/40 bg-sky-500/15 px-2.5 text-[11px] font-medium text-sky-700 dark:text-sky-200 transition-colors hover:bg-sky-500/25 cursor-pointer"
          >
            <span>{i18n.fmt(i18n.m.shortlist.toastOpenBtn, { count: Math.max(1, savedCount) })}</span>
            <ArrowRight class="h-3 w-3" />
          </button>

          <button
            type="button"
            onclick={() => onUndo(toast.jobId)}
            title={i18n.m.shortlist.toastUndoTitle}
            class="save-toast__undo inline-flex h-7 items-center gap-1 rounded-control border border-border-subtle bg-canvas/80 px-2 text-[11px] font-medium text-secondary transition-colors hover:border-border-strong hover:text-primary cursor-pointer"
          >
            <Undo2 class="h-3 w-3" />
            <span>{i18n.m.common.cancel}</span>
          </button>

          <button
            type="button"
            onclick={onDismiss}
            title={i18n.m.shortlist.toastCloseTitle}
            aria-label={i18n.m.shortlist.toastCloseAria}
            class="save-toast__close inline-flex h-7 w-7 items-center justify-center rounded-control text-text-muted transition-colors hover:bg-surface-hover hover:text-primary cursor-pointer"
          >
            <X class="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div class="save-toast__intents flex flex-wrap items-center gap-1.5 border-t border-border-subtle/70 pt-2">
        <span class="text-[11px] text-text-muted">{i18n.m.shortlist.intentLabel}</span>
        {#each SAVE_INTENTS as intent (intent)}
          <button
            type="button"
            onclick={() => onSelectIntent(toast.jobId, intent)}
            aria-pressed={toast.selectedIntent === intent}
            class="save-toast__intent-chip {toast.selectedIntent === intent ? intentButtonTone[intent].active : intentButtonTone[intent].idle} inline-flex h-6 items-center gap-1 rounded-full border px-2.5 text-[11px] font-medium transition-colors cursor-pointer"
          >
            {#if toast.selectedIntent === intent}
              <Check class="h-3 w-3" />
            {:else if intent === 'top'}
              <Flame class="h-3 w-3" />
            {:else if intent === 'tailor_cv'}
              <FileText class="h-3 w-3" />
            {:else if intent === 'research'}
              <Search class="h-3 w-3" />
            {:else}
              <Moon class="h-3 w-3" />
            {/if}
            <span>{i18n.m.shortlist.intents[intent]}</span>
          </button>
        {/each}
      </div>
    </div>

    {#key toast.token}
      <div class="skip-toast__progress-track h-0.5 w-full bg-border-subtle/60">
        <div
          class="skip-toast__progress-bar h-full bg-sky-400/85 {paused ? 'skip-toast__progress-bar--paused' : ''}"
          style="animation-duration: {toast.durationMs}ms"
        ></div>
      </div>
    {/key}
  </div>
{/if}

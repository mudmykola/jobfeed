<script lang="ts">
  import { SKIP_REASON_LABELS, SKIP_REASONS, type SkipReason } from '@jobfeed/shared';
  import { Ban, Check, Undo2, X } from 'lucide-svelte';

  export interface SkipToastState {
    jobId: number;
    title: string;
    company: string;
    previousStatus: 'new' | 'saved' | 'applied' | 'interview' | 'offer' | 'rejected' | 'hidden';
    selectedReason: SkipReason | null;
    token: number;
  }

  interface Props {
    toast: SkipToastState | null;
    paused?: boolean;
    onUndo: (jobId: number) => void;
    onSelectReason: (jobId: number, reason: SkipReason) => void;
    onDismiss: () => void;
    onPauseChange: (paused: boolean) => void;
  }

  let {
    toast,
    paused = false,
    onUndo,
    onSelectReason,
    onDismiss,
    onPauseChange
  }: Props = $props();
</script>

{#if toast}
  <div
    class="skip-toast fixed bottom-5 left-1/2 z-40 w-[min(94vw,540px)] -translate-x-1/2 overflow-hidden rounded-card border border-border-strong bg-surface/95 shadow-2xl backdrop-blur-md"
    role="status"
    aria-live="polite"
    onmouseenter={() => onPauseChange(true)}
    onmouseleave={() => onPauseChange(false)}
  >
    <div class="skip-toast__body space-y-2 px-3.5 py-2.5">
      <div class="skip-toast__header flex items-center justify-between gap-2">
        <div class="skip-toast__summary flex min-w-0 items-center gap-2 text-xs">
          <span class="skip-toast__icon-wrap inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-rose-500/15 text-rose-400">
            <Ban class="h-3 w-3" />
          </span>
          <span class="truncate text-secondary">
            Скіпнуто
            <strong class="font-medium text-primary">«{toast.title}»</strong>
            <span class="text-text-muted">· {toast.company}</span>
          </span>
        </div>

        <div class="skip-toast__actions flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onclick={() => onUndo(toast.jobId)}
            class="skip-toast__undo inline-flex h-7 items-center gap-1 rounded-control border border-accent/45 bg-accent/15 px-2.5 text-[11px] font-medium text-accent transition-colors hover:bg-accent/25 cursor-pointer"
          >
            <Undo2 class="h-3 w-3" />
            <span>Скасувати</span>
            <kbd class="hidden rounded bg-canvas/70 px-1 font-mono text-[9.5px] text-text-muted sm:inline">
              ⌘Z
            </kbd>
          </button>

          <button
            type="button"
            onclick={onDismiss}
            aria-label="Закрити сповіщення"
            class="skip-toast__close inline-flex h-7 w-7 items-center justify-center rounded-control text-text-muted transition-colors hover:bg-surface-hover hover:text-primary cursor-pointer"
          >
            <X class="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div class="skip-toast__reasons flex flex-wrap items-center gap-1.5 border-t border-border-subtle/70 pt-2">
        <span class="text-[11px] text-text-muted">Причина:</span>
        {#each SKIP_REASONS as reason (reason)}
          <button
            type="button"
            onclick={() => onSelectReason(toast.jobId, reason)}
            aria-pressed={toast.selectedReason === reason}
            class="skip-toast__reason-chip {toast.selectedReason === reason ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300' : 'border-border-subtle bg-canvas/70 text-secondary hover:border-border-strong hover:text-primary'} inline-flex h-6 items-center gap-1 rounded-full border px-2.5 text-[11px] font-medium transition-colors cursor-pointer"
          >
            {#if toast.selectedReason === reason}
              <Check class="h-3 w-3" />
            {/if}
            <span>{SKIP_REASON_LABELS[reason]}</span>
          </button>
        {/each}
      </div>
    </div>

    {#key toast.token}
      <div class="skip-toast__progress-track h-0.5 w-full bg-border-subtle/60">
        <div
          class="skip-toast__progress-bar h-full bg-accent/80 {paused ? 'skip-toast__progress-bar--paused' : ''}"
        ></div>
      </div>
    {/key}
  </div>
{/if}

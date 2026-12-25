<script lang="ts">
  import { getSourceConfig, type ScrapeRunStatus, type SourceSlug } from '@jobfeed/shared';
  import { AlertTriangle, CheckCircle2, X } from 'lucide-svelte';
  import BrandLoader from '$lib/components/ui/loader/BrandLoader.svelte';
  import SourceLogo from '$lib/components/ui/source/SourceLogo.svelte';
  import { useI18n } from '$lib/i18n';

  export interface SyncRunBadge {
    source: SourceSlug;
    status: ScrapeRunStatus;
    jobsFound: number;
    jobsCreated: number;
    durationMs?: number;
    errorMessage?: string | null;
  }

  export interface SyncToastState {
    phase: 'loading' | 'success' | 'error';
    title: string;
    detail: string;
    runs?: SyncRunBadge[];
  }

  interface Props {
    toast: SyncToastState | null;
    onDismiss: () => void;
  }

  let { toast, onDismiss }: Props = $props();
  const i18n = useI18n();

  let paused = $state(false);
  let remainingMs = $state(5500);
  let totalDurationMs = $state(5500);

  $effect(() => {
    if (!toast || toast.phase === 'loading') {
      paused = false;
      return;
    }

    const duration = toast.phase === 'error' ? 7500 : 5500;
    totalDurationMs = duration;
    remainingMs = duration;

    const interval = setInterval(() => {
      if (paused) return;
      remainingMs = Math.max(0, remainingMs - 100);
      if (remainingMs <= 0) {
        clearInterval(interval);
        onDismiss();
      }
    }, 100);

    return () => clearInterval(interval);
  });

  const progressPercent = $derived(
    totalDurationMs > 0 ? Math.round((remainingMs / totalDurationMs) * 100) : 0
  );
</script>

{#if toast}
  <div
    role="status"
    aria-live="polite"
    onmouseenter={() => (paused = true)}
    onmouseleave={() => (paused = false)}
    class="sync-toast sync-toast--{toast.phase} fixed right-4 top-[64px] z-50 w-[340px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-card border bg-surface/85 shadow-2xl backdrop-blur-xl sm:right-6 2xl:right-8 {toast.phase === 'success' ? 'border-emerald-500/35' : toast.phase === 'error' ? 'border-red-500/40' : 'border-accent/40'}"
  >
    <div class="sync-toast__content flex items-start gap-3 p-3.5">
      <div class="sync-toast__icon mt-0.5 shrink-0">
        {#if toast.phase === 'loading'}
          <BrandLoader variant="radar" size="md" label={i18n.m.ui.syncingSources} />
        {:else if toast.phase === 'success'}
          <CheckCircle2 class="h-4 w-4 text-emerald-400" />
        {:else}
          <AlertTriangle class="h-4 w-4 text-red-400" />
        {/if}
      </div>

      <div class="sync-toast__body min-w-0 flex-1 space-y-1.5">
        <div class="sync-toast__title text-xs font-semibold text-primary">
          {toast.title}
        </div>
        <p class="sync-toast__detail text-[11px] leading-relaxed text-secondary">
          {toast.detail}
        </p>

        {#if toast.runs && toast.runs.length > 0}
          <div class="sync-toast__runs flex flex-wrap gap-1.5 pt-0.5">
            {#each toast.runs as run}
              <span
                class="sync-toast__run inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 font-mono tabular-nums text-[10px] {run.status === 'error' ? 'border-red-500/30 bg-red-500/10 text-red-300' : 'border-border-subtle bg-canvas/80 text-secondary'}"
                title={run.errorMessage ?? undefined}
              >
                <SourceLogo source={run.source} size="xs" />
                <span class="font-sans text-primary">{getSourceConfig(run.source).name}:</span>
                {#if run.status === 'error'}
                  <span>{i18n.m.ui.errorWord}</span>
                {:else}
                  <span>{run.jobsFound}</span>
                  {#if run.jobsCreated > 0}
                    <span class="text-emerald-400">(+{run.jobsCreated})</span>
                  {/if}
                {/if}
              </span>
            {/each}
          </div>
        {/if}
      </div>

      <button
        type="button"
        onclick={onDismiss}
        aria-label={i18n.m.ui.closeNotification}
        class="sync-toast__close inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-text-muted transition-colors hover:bg-surface-hover hover:text-primary cursor-pointer"
      >
        <X class="h-3.5 w-3.5" />
      </button>
    </div>

    {#if toast.phase === 'loading'}
      <div class="sync-toast__bar h-[2px] w-full overflow-hidden bg-muted">
        <div class="sync-toast__bar-indeterminate h-full w-1/3 rounded-full bg-accent"></div>
      </div>
    {:else}
      <div class="sync-toast__bar h-[2px] w-full overflow-hidden bg-muted">
        <div
          class="sync-toast__bar-progress h-full transition-all duration-100 ease-linear {toast.phase === 'success' ? 'bg-emerald-400' : 'bg-red-400'}"
          style="width: {progressPercent}%"
        ></div>
      </div>
    {/if}
  </div>
{/if}

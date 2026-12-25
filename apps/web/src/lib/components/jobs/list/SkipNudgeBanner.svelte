<script lang="ts">
  import type { SkipNudge } from '@jobfeed/shared';
  import { EyeOff, FilterX, X } from 'lucide-svelte';

  interface Props {
    nudge: SkipNudge | null;
    busy?: boolean;
    onAccept: (nudge: SkipNudge) => void;
    onDismiss: (nudge: SkipNudge) => void;
  }

  let { nudge, busy = false, onAccept, onDismiss }: Props = $props();
</script>

{#if nudge}
  <div
    class="skip-nudge-banner flex flex-wrap items-center justify-between gap-2 rounded-card border border-amber-500/30 bg-amber-500/[0.07] px-3.5 py-2 text-xs"
    role="region"
    aria-label="Рекомендація фільтрації на основі скіпів"
  >
    <div class="skip-nudge-banner__text flex min-w-0 items-center gap-2 text-secondary">
      <FilterX class="h-3.5 w-3.5 shrink-0 text-amber-400" />
      <span>
        Ви скіпнули
        <strong class="font-mono tabular-nums text-primary">{nudge.count}</strong>
        {nudge.kind === 'tag' ? 'вакансій із тегом' : 'вакансій компанії'}
        <code class="rounded bg-canvas/80 px-1.5 py-0.5 font-mono text-[11px] text-primary">
          {nudge.value}
        </code>
        — прибрати їх зі стрічки?
      </span>
    </div>

    <div class="skip-nudge-banner__actions flex shrink-0 items-center gap-1.5">
      <button
        type="button"
        disabled={busy}
        onclick={() => onAccept(nudge)}
        title="Додати в ігнор-лист профілю — ці вакансії більше не показуватимуться у стрічці"
        class="skip-nudge-banner__accept inline-flex h-7 items-center gap-1.5 rounded-control border border-amber-500/45 bg-amber-500/15 px-2.5 text-[11px] font-medium text-amber-200 transition-colors hover:bg-amber-500/25 disabled:opacity-50 cursor-pointer"
      >
        <EyeOff class="h-3 w-3" />
        <span>Не показувати «{nudge.value}»</span>
      </button>

      <button
        type="button"
        onclick={() => onDismiss(nudge)}
        title="Залишити у стрічці та закрити підказку"
        class="skip-nudge-banner__dismiss inline-flex h-7 items-center gap-1 rounded-control border border-border-subtle bg-surface/80 px-2 text-[11px] text-text-muted transition-colors hover:border-border-strong hover:text-primary cursor-pointer"
      >
        <X class="h-3 w-3" />
        <span>Залишити</span>
      </button>
    </div>
  </div>
{/if}

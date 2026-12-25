<script lang="ts">
  import type { ShieldFilterSummary } from '@jobfeed/shared';
  import { Eye, EyeOff, ShieldAlert } from 'lucide-svelte';

  interface Props {
    summary: ShieldFilterSummary;
    showShielded: boolean;
    onToggleShowShielded: () => void;
  }

  let { summary, showShielded, onToggleShowShielded }: Props = $props();

  const breakdownParts = $derived.by(() => {
    const parts: string[] = [];
    if (summary.byShield.gamblingScam > 0) {
      parts.push(`${summary.byShield.gamblingScam} гемблінг/скам`);
    }
    if (summary.byShield.excludeLead > 0) {
      parts.push(`${summary.byShield.excludeLead} Lead/Head`);
    }
    if (summary.byShield.excludeJunior > 0) {
      parts.push(`${summary.byShield.excludeJunior} Junior`);
    }
    if (summary.byShield.languageMismatch > 0) {
      parts.push(`${summary.byShield.languageMismatch} мова`);
    }
    return parts;
  });
</script>

{#if summary.totalHidden > 0}
  <div
    class="jobs-shield-banner flex flex-wrap items-center justify-between gap-2 rounded-control border px-3 py-1.5 text-[11.5px] {showShielded
      ? 'border-amber-500/40 bg-amber-500/10 text-amber-200'
      : 'border-border-subtle bg-surface/85 text-secondary'}"
    role="status"
  >
    <div class="flex min-w-0 flex-wrap items-center gap-1.5">
      <ShieldAlert
        class="h-3.5 w-3.5 shrink-0 {showShielded ? 'text-amber-300' : 'text-rose-400'}"
      />
      {#if showShielded}
        <span>
          Показано <strong class="font-mono tabular-nums text-primary">{summary.totalHidden}</strong>
          вакансій, відфільтрованих щитами
        </span>
      {:else}
        <span>
          Щити приховали:
          <strong class="font-mono tabular-nums text-primary">{summary.totalHidden}</strong>
        </span>
      {/if}
      {#if breakdownParts.length > 0}
        <span class="text-[11px] text-text-muted">({breakdownParts.join(' · ')})</span>
      {/if}
    </div>

    <button
      type="button"
      onclick={onToggleShowShielded}
      class="jobs-shield-banner__toggle inline-flex h-6 shrink-0 items-center gap-1 rounded-control border px-2 text-[11px] font-medium transition-colors cursor-pointer {showShielded
        ? 'border-amber-400/50 bg-amber-500/20 text-amber-100 hover:bg-amber-500/30'
        : 'border-border-strong bg-canvas text-primary hover:border-accent hover:text-accent'}"
    >
      {#if showShielded}
        <EyeOff class="h-3 w-3" />
        <span>Сховати назад</span>
      {:else}
        <Eye class="h-3 w-3" />
        <span>Показати</span>
      {/if}
    </button>
  </div>
{/if}

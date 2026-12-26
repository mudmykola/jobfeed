<script lang="ts">
  import type { Snippet } from 'svelte';

  type Tone = 'neutral' | 'accent' | 'salary' | 'success' | 'warning';

  interface Props {
    tone?: Tone;
    mono?: boolean;
    class?: string;
    children: Snippet;
  }

  let {
    tone = 'neutral',
    mono = false,
    class: className = '',
    children
  }: Props = $props();

  const toneClasses: Record<Tone, string> = {
    neutral: 'bg-muted text-secondary border-border-subtle',
    accent: 'bg-accent-soft text-accent border-accent/30',
    salary: 'bg-salary-bg text-salary-text border-salary-border',
    success: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30',
    warning: 'bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30'
  };
</script>

<span
  class="ui-badge ui-badge--{tone} {mono ? 'ui-badge--mono' : ''} inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium {toneClasses[tone]} {mono ? 'font-mono tabular-nums' : ''} {className}"
>
  {@render children()}
</span>

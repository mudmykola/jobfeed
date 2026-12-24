<script lang="ts">
  import { Inbox, RotateCcw } from 'lucide-svelte';
  import Button from '$lib/components/ui/button/Button.svelte';
  import Card from '$lib/components/ui/card/Card.svelte';

  interface Props {
    hasActiveFilters: boolean;
    onReset: () => void;
  }

  let { hasActiveFilters, onReset }: Props = $props();
</script>

<Card class="jobs-empty flex flex-col items-center justify-center py-12 text-center">
  <span class="jobs-empty__icon flex h-11 w-11 items-center justify-center rounded-full border border-border-subtle bg-muted text-text-muted">
    <Inbox class="jobs-empty__svg h-5 w-5" />
  </span>
  <h3 class="jobs-empty__title mt-3 text-sm font-semibold text-primary">
    {hasActiveFilters ? 'За обраними фільтрами вакансій не знайдено' : 'Стрічка вакансій поки порожня'}
  </h3>
  <p class="jobs-empty__description mt-1 max-w-sm text-xs text-secondary">
    {hasActiveFilters
      ? 'Спробуйте послабити умови фільтрації за зарплатою, тегами чи джерелами.'
      : 'Запустіть ручний парсинг у верхній панелі або перевірте налаштування активних джерел.'}
  </p>
  {#if hasActiveFilters}
    <Button variant="secondary" size="sm" onclick={onReset} class="jobs-empty__reset mt-4">
      <RotateCcw class="jobs-empty__reset-icon h-3.5 w-3.5" />
      Скинути фільтри
    </Button>
  {/if}
</Card>

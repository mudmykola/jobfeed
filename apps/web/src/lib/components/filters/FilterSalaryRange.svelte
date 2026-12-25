<script lang="ts">
  import { useI18n } from '$lib/i18n';

  interface Props {
    value: number;
    onChange: (next: number) => void;
  }

  let { value = $bindable(0), onChange }: Props = $props();
  const i18n = useI18n();

  function handleInput(event: Event) {
    const target = event.currentTarget as HTMLInputElement;
    const next = Number(target.value);
    value = next;
    onChange(next);
  }
</script>

<div class="filter-salary space-y-2">
  <div class="filter-salary__header flex items-center justify-between text-xs">
    <label for="salary-slider" class="filter-salary__label font-medium text-secondary">
      {i18n.m.filters.salaryLabel}
    </label>
    <span class="filter-salary__value font-mono tabular-nums font-medium text-primary">
      {value > 0
        ? `$${value.toLocaleString(i18n.locale === 'en' ? 'en-US' : 'uk-UA')}+`
        : i18n.m.filters.salaryAny}
    </span>
  </div>

  <input
    id="salary-slider"
    type="range"
    min="0"
    max="6000"
    step="500"
    {value}
    oninput={handleInput}
    class="filter-salary__range filter-salary__input h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-border-subtle accent-accent"
  />

  <div class="filter-salary__scale flex justify-between font-mono tabular-nums text-[10px] text-text-muted">
    <span class="filter-salary__tick">$0</span>
    <span class="filter-salary__tick">$3 000</span>
    <span class="filter-salary__tick">$6 000+</span>
  </div>
</div>

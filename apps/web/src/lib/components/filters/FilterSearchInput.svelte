<script lang="ts">
  import { Search } from 'lucide-svelte';
  import Input from '$lib/components/ui/input/Input.svelte';

  interface Props {
    value: string;
    onApply: () => void;
  }

  let { value = $bindable(''), onApply }: Props = $props();

  function handleKeydown(event: KeyboardEvent) {
    if (event.key === 'Enter') {
      event.preventDefault();
      onApply();
    }
  }
</script>

<div class="filter-search space-y-1.5">
  <label for="filter-q" class="filter-search__label block text-xs font-medium text-secondary">
    Ключові слова
  </label>
  <div class="filter-search__field relative">
    <Search class="filter-search__icon pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" />
    <Input
      id="filter-q"
      type="search"
      bind:value
      onkeydown={handleKeydown}
      placeholder="Svelte, Senior, Fintech…"
      class="filter-search__input pl-8 text-xs"
    />
  </div>
</div>

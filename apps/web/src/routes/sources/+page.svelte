<script lang="ts">
  import type { SourceRecord } from '@jobfeed/shared';
  import { Plus } from 'lucide-svelte';
  import SourceCard from '$lib/components/sources/SourceCard.svelte';
  import SourceFormModal from '$lib/components/sources/SourceFormModal.svelte';
  import Button from '$lib/components/ui/button/Button.svelte';
  import type { PageData } from './$types';

  interface Props {
    data: PageData;
  }

  let { data }: Props = $props();

  let modalOpen = $state(false);
  let editingSource = $state<SourceRecord | null>(null);

  function openCreate() {
    editingSource = null;
    modalOpen = true;
  }

  function openEdit(source: SourceRecord) {
    editingSource = source;
    modalOpen = true;
  }
</script>

<div class="sources-page space-y-5">
  <div class="sources-page__header flex flex-wrap items-center justify-between gap-3">
    <div class="sources-page__heading">
      <h1 class="sources-page__title text-lg font-semibold text-primary">Налаштування джерел</h1>
      <p class="sources-page__subtitle mt-0.5 text-xs text-secondary">
        Керування активними адаптерами парсингу, пошуковими URL та режимом рендерингу для Cron Worker.
      </p>
    </div>

    <Button variant="primary" size="sm" class="sources-page__add" onclick={openCreate}>
      <Plus class="sources-page__add-icon h-3.5 w-3.5" />
      <span class="sources-page__add-label">Налаштувати джерело</span>
    </Button>
  </div>

  <div class="sources-page__grid grid grid-cols-1 gap-3 md:grid-cols-2">
    {#each data.sources as source (source.id)}
      <SourceCard {source} onEdit={openEdit} />
    {/each}
  </div>
</div>

<SourceFormModal
  open={modalOpen}
  editing={editingSource}
  onClose={() => (modalOpen = false)}
/>

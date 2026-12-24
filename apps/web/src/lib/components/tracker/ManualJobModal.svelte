<script lang="ts">
  import {
    JOB_STATUS_LABELS,
    TRACKER_STATUSES,
    type JobRecord,
    type TrackerStatus
  } from '@jobfeed/shared';
  import Button from '$lib/components/ui/button/Button.svelte';
  import Drawer from '$lib/components/ui/drawer/Drawer.svelte';
  import Input from '$lib/components/ui/input/Input.svelte';
  import Select from '$lib/components/ui/select/Select.svelte';

  interface Props {
    open: boolean;
    onClose: () => void;
    onCreated: (job: JobRecord) => void;
  }

  let { open, onClose, onCreated }: Props = $props();

  let title = $state('');
  let company = $state('');
  let salaryText = $state('');
  let location = $state('Віддалено');
  let url = $state('');
  let contact = $state('');
  let tagsInput = $state('');
  let status = $state<TrackerStatus>('applied');
  let notes = $state('');
  let submitting = $state(false);
  let errorMsg = $state<string | null>(null);

  $effect(() => {
    if (open) {
      title = '';
      company = '';
      salaryText = '';
      location = 'Віддалено';
      url = '';
      contact = '';
      tagsInput = '';
      status = 'applied';
      notes = '';
      errorMsg = null;
    }
  });

  async function handleSubmit(event: SubmitEvent) {
    event.preventDefault();
    if (!title.trim() || !company.trim() || submitting) return;
    submitting = true;
    errorMsg = null;

    try {
      const response = await fetch('/api/jobs/manual', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          company,
          salaryText,
          location,
          url,
          contact,
          notes,
          status,
          tags: tagsInput
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean)
        })
      });

      const data = (await response.json()) as { job?: JobRecord; message?: string };
      if (!response.ok || !data.job) {
        errorMsg = data.message ?? 'Не вдалося додати вакансію';
        return;
      }

      onCreated(data.job);
      onClose();
    } catch {
      errorMsg = 'Помилка мережі при збереженні вакансії';
    } finally {
      submitting = false;
    }
  }
</script>

<Drawer
  {open}
  title="Додати вакансію вручну"
  subtitle="Для пропозицій із Telegram, LinkedIn або прямих контактів рекрутерів"
  {onClose}
>
  <form id="manual-job-form" onsubmit={handleSubmit} class="manual-job-form space-y-3.5">
    {#if errorMsg}
      <div class="rounded-control border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
        {errorMsg}
      </div>
    {/if}

    <div class="space-y-1">
      <label for="manual-title" class="block text-xs font-medium text-secondary">Назва позиції *</label>
      <Input id="manual-title" bind:value={title} required placeholder="Senior Vue / Shopify Engineer" />
    </div>

    <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <div class="space-y-1">
        <label for="manual-company" class="block text-xs font-medium text-secondary">Компанія *</label>
        <Input id="manual-company" bind:value={company} required placeholder="Назва компанії або агенції" />
      </div>

      <div class="space-y-1">
        <label for="manual-status" class="block text-xs font-medium text-secondary">Етап</label>
        <Select id="manual-status" bind:value={status}>
          {#each TRACKER_STATUSES as st}
            <option value={st}>{JOB_STATUS_LABELS[st]}</option>
          {/each}
        </Select>
      </div>
    </div>

    <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <div class="space-y-1">
        <label for="manual-salary" class="block text-xs font-medium text-secondary">Зарплата (опціонально)</label>
        <Input id="manual-salary" bind:value={salaryText} placeholder="$3000 - $4500" class="font-mono text-xs" />
      </div>

      <div class="space-y-1">
        <label for="manual-location" class="block text-xs font-medium text-secondary">Формат / локація</label>
        <Input id="manual-location" bind:value={location} placeholder="Віддалено" />
      </div>
    </div>

    <div class="space-y-1">
      <label for="manual-contact" class="block text-xs font-medium text-secondary">
        Контакт рекрутера (@telegram, LinkedIn, email)
      </label>
      <Input id="manual-contact" bind:value={contact} placeholder="@hr_name або https://linkedin.com/in/…" class="font-mono text-xs" />
    </div>

    <div class="space-y-1">
      <label for="manual-url" class="block text-xs font-medium text-secondary">Посилання на вакансію / пост</label>
      <Input id="manual-url" type="url" bind:value={url} placeholder="https://t.me/… або https://…" class="font-mono text-xs" />
    </div>

    <div class="space-y-1">
      <label for="manual-tags" class="block text-xs font-medium text-secondary">Стек (через кому)</label>
      <Input id="manual-tags" bind:value={tagsInput} placeholder="Vue, Nuxt, Shopify, TypeScript" />
    </div>

    <div class="space-y-1">
      <label for="manual-notes" class="block text-xs font-medium text-secondary">Нотатка</label>
      <textarea
        id="manual-notes"
        rows="3"
        bind:value={notes}
        placeholder="Деталі розмови, умови, дата наступного кроку…"
        class="w-full rounded-control border border-border-subtle bg-canvas p-2.5 text-xs text-primary placeholder:text-text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
      ></textarea>
    </div>
  </form>

  {#snippet footer()}
    <div class="flex items-center justify-end gap-2">
      <Button variant="ghost" size="sm" onclick={onClose}>Скасувати</Button>
      <Button variant="primary" size="sm" type="submit" form="manual-job-form" disabled={submitting}>
        {submitting ? 'Збереження…' : 'Додати в трекер'}
      </Button>
    </div>
  {/snippet}
</Drawer>

<script lang="ts">
  import {
    TRACKER_STATUSES,
    type JobRecord,
    type TrackerStatus
  } from '@jobfeed/shared';
  import Button from '$lib/components/ui/button/Button.svelte';
  import Drawer from '$lib/components/ui/drawer/Drawer.svelte';
  import Input from '$lib/components/ui/input/Input.svelte';
  import Select from '$lib/components/ui/select/Select.svelte';
  import { useI18n } from '$lib/i18n';
  import { trackEvent } from '$lib/analytics/amplitude';

  interface Props {
    open: boolean;
    onClose: () => void;
    onCreated: (job: JobRecord) => void;
  }

  let { open, onClose, onCreated }: Props = $props();
  const i18n = useI18n();

  let title = $state('');
  let company = $state('');
  let salaryText = $state('');
  let location = $state('');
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
      location = i18n.m.tracker.manual.locationDefault;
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
        errorMsg = data.message ?? i18n.m.tracker.manual.errCreate;
        return;
      }

      trackEvent('manual_job_created', {
        has_salary: Boolean(data.job.salaryMin || data.job.salaryMax),
        status: data.job.status
      });
      onCreated(data.job);
      onClose();
    } catch {
      errorMsg = i18n.m.tracker.manual.errNetwork;
    } finally {
      submitting = false;
    }
  }
</script>

<Drawer
  {open}
  title={i18n.m.tracker.manual.drawerTitle}
  subtitle={i18n.m.tracker.manual.drawerSubtitle}
  {onClose}
>
  <form id="manual-job-form" onsubmit={handleSubmit} class="manual-job-form space-y-3.5">
    {#if errorMsg}
      <div class="rounded-control border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-700 dark:text-red-300">
        {errorMsg}
      </div>
    {/if}

    <div class="space-y-1">
      <label for="manual-title" class="block text-xs font-medium text-secondary">
        {i18n.m.tracker.manual.titleLabel}
      </label>
      <Input id="manual-title" bind:value={title} required placeholder="Senior Vue / Shopify Engineer" />
    </div>

    <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <div class="space-y-1">
        <label for="manual-company" class="block text-xs font-medium text-secondary">
          {i18n.m.tracker.manual.companyLabel}
        </label>
        <Input
          id="manual-company"
          bind:value={company}
          required
          placeholder={i18n.m.tracker.manual.companyPlaceholder}
        />
      </div>

      <div class="space-y-1">
        <label for="manual-status" class="block text-xs font-medium text-secondary">
          {i18n.m.tracker.manual.stageLabel}
        </label>
        <Select id="manual-status" bind:value={status}>
          {#each TRACKER_STATUSES as st}
            <option value={st}>{i18n.m.statuses[st]}</option>
          {/each}
        </Select>
      </div>
    </div>

    <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <div class="space-y-1">
        <label for="manual-salary" class="block text-xs font-medium text-secondary">
          {i18n.m.tracker.manual.salaryLabel}
        </label>
        <Input id="manual-salary" bind:value={salaryText} placeholder="$3000 - $4500" class="font-mono text-xs" />
      </div>

      <div class="space-y-1">
        <label for="manual-location" class="block text-xs font-medium text-secondary">
          {i18n.m.tracker.manual.locationLabel}
        </label>
        <Input
          id="manual-location"
          bind:value={location}
          placeholder={i18n.m.tracker.manual.locationDefault}
        />
      </div>
    </div>

    <div class="space-y-1" data-clarity-mask="true">
      <label for="manual-contact" class="block text-xs font-medium text-secondary">
        {i18n.m.tracker.manual.contactLabel}
      </label>
      <Input
        id="manual-contact"
        bind:value={contact}
        placeholder={i18n.m.tracker.manual.contactPlaceholder}
        class="font-mono text-xs"
      />
    </div>

    <div class="space-y-1">
      <label for="manual-url" class="block text-xs font-medium text-secondary">
        {i18n.m.tracker.manual.urlLabel}
      </label>
      <Input
        id="manual-url"
        type="url"
        bind:value={url}
        placeholder={i18n.m.tracker.manual.urlPlaceholder}
        class="font-mono text-xs"
      />
    </div>

    <div class="space-y-1">
      <label for="manual-tags" class="block text-xs font-medium text-secondary">
        {i18n.m.tracker.manual.tagsLabel}
      </label>
      <Input id="manual-tags" bind:value={tagsInput} placeholder="Vue, Nuxt, Shopify, TypeScript" />
    </div>

    <div class="space-y-1" data-clarity-mask="true">
      <label for="manual-notes" class="block text-xs font-medium text-secondary">
        {i18n.m.tracker.manual.notesLabel}
      </label>
      <textarea
        id="manual-notes"
        rows="3"
        bind:value={notes}
        placeholder={i18n.m.tracker.manual.notesPlaceholder}
        class="w-full rounded-control border border-border-subtle bg-canvas p-2.5 text-xs text-primary placeholder:text-text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
      ></textarea>
    </div>
  </form>

  {#snippet footer()}
    <div class="flex items-center justify-end gap-2">
      <Button variant="ghost" size="sm" onclick={onClose}>{i18n.m.common.cancel}</Button>
      <Button variant="primary" size="sm" type="submit" form="manual-job-form" disabled={submitting}>
        {submitting ? i18n.m.tracker.manual.submittingBtn : i18n.m.tracker.manual.submitBtn}
      </Button>
    </div>
  {/snippet}
</Drawer>

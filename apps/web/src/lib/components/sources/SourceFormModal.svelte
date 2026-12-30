<script lang="ts">
  import { deserialize } from '$app/forms';
  import { invalidateAll } from '$app/navigation';
  import {
    buildSourceSearchUrl,
    getDefaultSyncInterval,
    SOURCE_CONFIGS,
    SOURCE_QUERY_PRESETS,
    SOURCE_SLUGS,
    SYNC_INTERVAL_OPTIONS,
    type ParserType,
    type SourceRecord,
    type SourceSlug
  } from '@jobfeed/shared';
  import { AlertCircle, ChevronDown, Plus, RotateCcw, Settings2, X } from 'lucide-svelte';
  import Button from '$lib/components/ui/button/Button.svelte';
  import Input from '$lib/components/ui/input/Input.svelte';
  import Select from '$lib/components/ui/select/Select.svelte';
  import { useI18n } from '$lib/i18n';

  interface Props {
    open: boolean;
    editing: SourceRecord | null;
    availableSlugs?: SourceSlug[];
    onClose: () => void;
  }

  let { open, editing, availableSlugs, onClose }: Props = $props();
  const i18n = useI18n();

  const ALLOWED_HOSTS: Record<SourceSlug, readonly string[]> = {
    djinni: ['djinni.co', 'www.djinni.co'],
    dou: ['jobs.dou.ua', 'dou.ua'],
    happymonday: ['happymonday.jobs', 'www.happymonday.jobs', 'happymonday.ua', 'www.happymonday.ua'],
    linkedin: ['www.linkedin.com', 'linkedin.com'],
    manual: ['t.me']
  };

  let slug = $state<SourceSlug>('djinni');
  let name = $state('Djinni');
  let baseUrl = $state(SOURCE_CONFIGS.djinni.defaultBaseUrl);
  let parserType = $state<ParserType>('html');
  let syncIntervalMinutes = $state<string>('60');
  let customKeyword = $state('');
  let linkedInLocation = $state('Ukraine');
  let linkedInPeriod = $state<'24h' | '7d'>('7d');
  let advancedOpen = $state(false);
  let submitting = $state(false);
  let serverError = $state<string | null>(null);
  let testingUrl = $state(false);
  let testUrlFeedback = $state<{ ok: boolean; text: string } | null>(null);

  async function handleTestUrl() {
    const firstUrl = activeUrlList[0];
    if (!firstUrl || invalidLines.length > 0 || testingUrl) return;
    testingUrl = true;
    testUrlFeedback = null;
    try {
      const res = await fetch('/api/sources/preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug, url: firstUrl })
      });
      const data = (await res.json()) as { ok: boolean; status: number; count: number };
      testUrlFeedback = data.ok
        ? {
            ok: true,
            text: i18n.fmt(i18n.m.sources.form.testUrlOk, {
              status: data.status,
              count: data.count
            })
          }
        : {
            ok: false,
            text: i18n.fmt(i18n.m.sources.form.testUrlFail, { status: data.status })
          };
    } catch {
      testUrlFeedback = {
        ok: false,
        text: i18n.fmt(i18n.m.sources.form.testUrlFail, { status: 0 })
      };
    } finally {
      testingUrl = false;
    }
  }

  const selectableSlugs = $derived(
    editing
      ? [editing.slug]
      : availableSlugs && availableSlugs.length > 0
        ? availableSlugs
        : [...SOURCE_SLUGS]
  );

  const presets = $derived(SOURCE_QUERY_PRESETS[slug] ?? []);
  const activeUrlList = $derived(
    baseUrl
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
  );

  const invalidLines = $derived.by(() => {
    const allowed = ALLOWED_HOSTS[slug];
    const bad: string[] = [];
    for (const line of activeUrlList) {
      try {
        const parsed = new URL(line);
        if (parsed.protocol !== 'https:' || !allowed.includes(parsed.hostname.toLowerCase())) {
          bad.push(line);
        }
      } catch {
        bad.push(line);
      }
    }
    return bad;
  });

  $effect(() => {
    if (editing) {
      slug = editing.slug;
      name = editing.name;
      baseUrl = editing.baseUrl;
      parserType = editing.parserType;
      syncIntervalMinutes = String(editing.syncIntervalMinutes ?? getDefaultSyncInterval(editing.slug));
      advancedOpen = editing.parserType === 'browser';
    } else if (open) {
      const initialSlug = selectableSlugs[0] ?? 'djinni';
      slug = initialSlug;
      name = SOURCE_CONFIGS[initialSlug].name;
      baseUrl = SOURCE_CONFIGS[initialSlug].defaultBaseUrl;
      parserType = SOURCE_CONFIGS[initialSlug].parserType;
      syncIntervalMinutes = String(getDefaultSyncInterval(initialSlug));
      advancedOpen = false;
    }
    customKeyword = '';
    serverError = null;
  });

  function handleSlugChange(event: Event) {
    if (editing) return;
    const next = (event.currentTarget as HTMLSelectElement).value as SourceSlug;
    slug = next;
    const cfg = SOURCE_CONFIGS[next];
    name = cfg.name;
    baseUrl = cfg.defaultBaseUrl;
    parserType = cfg.parserType;
    syncIntervalMinutes = String(getDefaultSyncInterval(next));
    serverError = null;
  }

  function togglePresetUrl(url: string) {
    const set = new Set(activeUrlList);
    if (set.has(url)) {
      set.delete(url);
    } else {
      set.add(url);
    }
    baseUrl = Array.from(set).join('\n');
    serverError = null;
  }

  function addCustomKeywordUrl() {
    const kw = customKeyword.trim();
    if (!kw) return;
    const generatedUrl = buildSourceSearchUrl(slug, kw, {
      location: linkedInLocation,
      period: linkedInPeriod
    });
    const set = new Set(activeUrlList);
    set.add(generatedUrl);
    baseUrl = Array.from(set).join('\n');
    customKeyword = '';
    serverError = null;
  }

  function resetToDefaults() {
    baseUrl = SOURCE_CONFIGS[slug].defaultBaseUrl;
    parserType = SOURCE_CONFIGS[slug].parserType;
    serverError = null;
  }

  async function handleSubmit(event: SubmitEvent) {
    event.preventDefault();
    serverError = null;

    if (activeUrlList.length === 0) {
      serverError = i18n.m.sources.form.errEmptyUrls;
      return;
    }
    if (invalidLines.length > 0) {
      serverError = i18n.fmt(i18n.m.sources.form.errInvalidUrls, {
        count: invalidLines.length,
        host: ALLOWED_HOSTS[slug][0]
      });
      return;
    }

    submitting = true;
    try {
      const formData = new FormData();
      formData.set('slug', slug);
      formData.set('name', name.trim());
      formData.set('baseUrl', Array.from(new Set(activeUrlList)).join('\n'));
      formData.set('parserType', parserType);
      formData.set('syncIntervalMinutes', String(syncIntervalMinutes));

      const response = await fetch('?/save', {
        method: 'POST',
        body: formData
      });
      const result = deserialize(await response.text());

      if (result.type === 'failure') {
        const errMsg =
          typeof result.data?.error === 'string'
            ? result.data.error
            : i18n.m.sources.form.errSaveFailed;
        serverError = errMsg;
        return;
      }

      if (result.type === 'error') {
        serverError = i18n.m.sources.form.errServer;
        return;
      }

      await invalidateAll();
      onClose();
    } catch {
      serverError = i18n.m.sources.form.errNetwork;
    } finally {
      submitting = false;
    }
  }
</script>

{#if open}
  <div class="source-modal fixed inset-0 z-50 flex items-center justify-center p-4">
    <button
      type="button"
      aria-label={i18n.m.sources.form.closeBackdropAria}
      onclick={onClose}
      class="source-modal__backdrop fixed inset-0 bg-black/65 backdrop-blur-[2px] cursor-pointer"
    ></button>

    <div
      role="dialog"
      aria-modal="true"
      aria-label={editing ? i18n.m.sources.form.editAria : i18n.m.sources.form.addAria}
      class="source-modal__dialog relative z-10 max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-card border border-border-subtle bg-surface p-5 shadow-2xl"
    >
      <div class="source-modal__header flex items-center justify-between border-b border-border-subtle pb-3">
        <h2 class="source-modal__title text-base font-semibold text-primary">
          {editing
            ? i18n.fmt(i18n.m.sources.form.editTitle, { name: editing.name })
            : i18n.m.sources.form.addTitle}
        </h2>
        <button
          type="button"
          onclick={onClose}
          aria-label={i18n.m.common.close}
          class="source-modal__close inline-flex h-8 w-8 items-center justify-center rounded-control text-secondary hover:bg-surface-hover hover:text-primary cursor-pointer"
        >
          <X class="source-modal__close-icon h-4 w-4" />
        </button>
      </div>

      {#if serverError}
        <div
          role="alert"
          class="source-modal__error mt-3 flex items-start gap-2 rounded-control border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-700 dark:text-red-300"
        >
          <AlertCircle class="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" aria-hidden="true" />
          <span>{serverError}</span>
        </div>
      {/if}

      <form onsubmit={handleSubmit} class="source-modal__form mt-4 space-y-4">
        <div class="source-modal__grid grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div class="source-modal__field space-y-1.5">
            <label for="source-slug" class="source-modal__label block text-xs font-medium text-secondary">
              {i18n.m.sources.form.platformLabel}
            </label>
            <Select
              id="source-slug"
              name="slug"
              value={slug}
              disabled={editing !== null}
              onchange={handleSlugChange}
              class="source-modal__select"
            >
              {#each selectableSlugs as item (item)}
                <option value={item}>{SOURCE_CONFIGS[item].name}</option>
              {/each}
            </Select>
          </div>

          <div class="source-modal__field space-y-1.5">
            <label for="source-name" class="source-modal__label block text-xs font-medium text-secondary">
              {i18n.m.sources.form.nameLabel}
            </label>
            <Input id="source-name" name="name" bind:value={name} required class="source-modal__input" />
          </div>

          <div class="source-modal__field space-y-1.5">
            <label for="source-interval" class="source-modal__label block text-xs font-medium text-secondary">
              {i18n.m.sources.form.intervalLabel}
            </label>
            <Select
              id="source-interval"
              name="syncIntervalMinutes"
              bind:value={syncIntervalMinutes}
              class="source-modal__select"
            >
              {#each SYNC_INTERVAL_OPTIONS as opt (opt.minutes)}
                <option value={String(opt.minutes)}>
                  {i18n.m.sources.intervalsLong[opt.minutes] ?? opt.label}
                </option>
              {/each}
            </Select>
          </div>
        </div>

        <!-- Query Builder -->
        <div class="source-modal__builder space-y-2.5 rounded-control border border-border-subtle bg-canvas/60 p-3">
          <div class="flex items-center justify-between gap-2">
            <span class="source-modal__label text-xs font-medium text-secondary">
              {i18n.m.sources.form.builderLabel}
            </span>
            <button
              type="button"
              onclick={resetToDefaults}
              class="inline-flex items-center gap-1 text-[11px] font-medium text-text-muted transition-colors hover:text-primary cursor-pointer"
            >
              <RotateCcw class="h-3 w-3" aria-hidden="true" />
              <span>{i18n.m.sources.form.resetDefaults}</span>
            </button>
          </div>

          <div class="source-modal__presets flex flex-wrap gap-1.5">
            {#each presets as preset (preset.url)}
              <button
                type="button"
                onclick={() => togglePresetUrl(preset.url)}
                class="source-modal__preset {activeUrlList.includes(preset.url)
                  ? 'source-modal__preset--active border-accent bg-accent-soft text-accent'
                  : 'border-border-subtle bg-surface text-secondary hover:border-border-strong hover:text-primary'} rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors cursor-pointer"
              >
                {activeUrlList.includes(preset.url) ? '✓ ' : '+ '}{preset.label}
              </button>
            {/each}
          </div>

          <div class="source-modal__custom-kw flex flex-wrap gap-2 pt-1">
            <Input
              bind:value={customKeyword}
              placeholder={i18n.m.sources.form.customKwPlaceholder}
              class="h-8 min-w-[180px] flex-1 text-xs"
              onkeydown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addCustomKeywordUrl();
                }
              }}
            />

            {#if slug === 'linkedin'}
              <select
                aria-label={i18n.m.sources.form.linkedInLocAria}
                bind:value={linkedInLocation}
                class="h-8 rounded-control border border-border-subtle bg-surface px-2 text-xs text-primary"
              >
                <option value="Ukraine">UA Remote</option>
                <option value="European Union">EU Remote</option>
                <option value="Worldwide">Worldwide</option>
              </select>

              <select
                aria-label={i18n.m.sources.form.linkedInPeriodAria}
                bind:value={linkedInPeriod}
                class="h-8 rounded-control border border-border-subtle bg-surface px-2 text-xs text-primary"
              >
                <option value="7d">{i18n.m.sources.form.days7}</option>
                <option value="24h">{i18n.m.sources.form.hours24}</option>
              </select>
            {/if}

            <Button variant="secondary" size="sm" onclick={addCustomKeywordUrl}>
              <Plus class="h-3.5 w-3.5" />
              <span>{i18n.m.sources.form.addKwBtn}</span>
            </Button>
          </div>
        </div>

        <!-- Raw URLs Textarea + Real-Time Validation Hint -->
        <div class="source-modal__field space-y-1.5">
          <div class="flex items-center justify-between gap-2">
            <label for="source-url" class="source-modal__label text-xs font-medium text-secondary">
              {i18n.fmt(i18n.m.sources.form.urlsLabel, { count: activeUrlList.length })}
            </label>
            <div class="flex items-center gap-2">
              <button
                type="button"
                disabled={testingUrl || activeUrlList.length === 0 || invalidLines.length > 0}
                onclick={handleTestUrl}
                class="inline-flex h-6 items-center gap-1 rounded-md border border-border-subtle bg-canvas px-2 text-[11px] font-medium text-secondary hover:border-border-strong hover:text-primary disabled:opacity-45 cursor-pointer"
              >
                {testingUrl ? i18n.m.sources.form.testingUrlBtn : i18n.m.sources.form.testUrlBtn}
              </button>
              <span class="font-mono text-[10px] text-text-muted">
                {i18n.fmt(i18n.m.sources.form.domainHint, { host: ALLOWED_HOSTS[slug][0] })}
              </span>
            </div>
          </div>
          {#if testUrlFeedback}
            <p
              class="rounded-control border px-2.5 py-1 font-mono text-[11px] {testUrlFeedback.ok
                ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                : 'border-red-500/35 bg-red-500/10 text-red-700 dark:text-red-300'}"
            >
              {testUrlFeedback.text}
            </p>
          {/if}
          <textarea
            id="source-url"
            name="baseUrl"
            rows="4"
            bind:value={baseUrl}
            required
            class="source-modal__textarea w-full rounded-control border bg-canvas p-2.5 font-mono text-xs text-primary placeholder:text-text-muted transition-colors focus-visible:outline-none focus-visible:ring-2 {invalidLines.length > 0
              ? 'border-red-500/60 focus-visible:ring-red-500/40'
              : 'border-border-subtle hover:border-border-strong focus-visible:border-accent focus-visible:ring-accent/50'}"
          ></textarea>
          {#if invalidLines.length > 0}
            <p class="text-[11px] text-red-700 dark:text-red-400">
              {i18n.fmt(i18n.m.sources.form.invalidLinesHint, {
                count: invalidLines.length,
                hosts: ALLOWED_HOSTS[slug].join(', ')
              })}
            </p>
          {/if}
        </div>

        <!-- Advanced Settings Accordion (hides browser parserType from accidental clicks) -->
        <div class="source-modal__advanced overflow-hidden rounded-control border border-border-subtle bg-canvas/50">
          <button
            type="button"
            aria-expanded={advancedOpen}
            onclick={() => (advancedOpen = !advancedOpen)}
            class="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs font-medium text-secondary transition-colors hover:bg-surface-hover hover:text-primary cursor-pointer"
          >
            <span class="inline-flex items-center gap-1.5">
              <Settings2 class="h-3.5 w-3.5" aria-hidden="true" />
              <span>{i18n.m.sources.form.advancedTitle}</span>
            </span>
            <ChevronDown
              class="h-3.5 w-3.5 transition-transform duration-150 {advancedOpen ? 'rotate-180' : ''}"
              aria-hidden="true"
            />
          </button>

          {#if advancedOpen}
            <div class="space-y-2 border-t border-border-subtle p-3">
              <label for="source-parser" class="block text-xs font-medium text-secondary">
                {i18n.m.sources.form.parserModeLabel}
              </label>
              <Select id="source-parser" name="parserType" bind:value={parserType} class="source-modal__select">
                <option value="html">{i18n.m.sources.form.parserHtml}</option>
                <option value="browser">{i18n.m.sources.form.parserBrowser}</option>
              </Select>
            </div>
          {/if}
        </div>

        <div class="source-modal__actions flex justify-end gap-2 border-t border-border-subtle pt-3">
          <Button variant="ghost" class="source-modal__cancel" onclick={onClose}>
            {i18n.m.common.cancel}
          </Button>
          <Button
            variant="primary"
            type="submit"
            disabled={submitting || invalidLines.length > 0}
            class="source-modal__submit"
          >
            {submitting ? i18n.m.sources.form.savingBtn : i18n.m.sources.form.saveBtn}
          </Button>
        </div>
      </form>
    </div>
  </div>
{/if}

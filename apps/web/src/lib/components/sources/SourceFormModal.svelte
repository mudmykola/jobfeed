<script lang="ts">
  import { enhance } from '$app/forms';
  import {
    buildSourceSearchUrl,
    SOURCE_CONFIGS,
    SOURCE_QUERY_PRESETS,
    SOURCE_SLUGS,
    type ParserType,
    type SourceRecord,
    type SourceSlug
  } from '@jobfeed/shared';
  import { Plus, X } from 'lucide-svelte';
  import Button from '$lib/components/ui/button/Button.svelte';
  import Input from '$lib/components/ui/input/Input.svelte';
  import Select from '$lib/components/ui/select/Select.svelte';

  interface Props {
    open: boolean;
    editing: SourceRecord | null;
    onClose: () => void;
  }

  let { open, editing, onClose }: Props = $props();

  let slug = $state<SourceSlug>('djinni');
  let name = $state('Djinni');
  let baseUrl = $state(SOURCE_CONFIGS.djinni.defaultBaseUrl);
  let parserType = $state<ParserType>('html');
  let customKeyword = $state('');

  const presets = $derived(SOURCE_QUERY_PRESETS[slug] ?? []);
  const activeUrlList = $derived(
    baseUrl
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
  );

  $effect(() => {
    if (editing) {
      slug = editing.slug;
      name = editing.name;
      baseUrl = editing.baseUrl;
      parserType = editing.parserType;
    } else if (open) {
      slug = 'djinni';
      name = SOURCE_CONFIGS.djinni.name;
      baseUrl = SOURCE_CONFIGS.djinni.defaultBaseUrl;
      parserType = SOURCE_CONFIGS.djinni.parserType;
    }
    customKeyword = '';
  });

  function handleSlugChange(event: Event) {
    const next = (event.currentTarget as HTMLSelectElement).value as SourceSlug;
    slug = next;
    if (!editing) {
      const cfg = SOURCE_CONFIGS[next];
      name = cfg.name;
      baseUrl = cfg.defaultBaseUrl;
      parserType = cfg.parserType;
    }
  }

  function togglePresetUrl(url: string) {
    const set = new Set(activeUrlList);
    if (set.has(url)) {
      set.delete(url);
    } else {
      set.add(url);
    }
    baseUrl = Array.from(set).join('\n');
  }

  function addCustomKeywordUrl() {
    const kw = customKeyword.trim();
    if (!kw) return;
    const generatedUrl = buildSourceSearchUrl(slug, kw);
    const set = new Set(activeUrlList);
    set.add(generatedUrl);
    baseUrl = Array.from(set).join('\n');
    customKeyword = '';
  }
</script>

{#if open}
  <div class="source-modal fixed inset-0 z-50 flex items-center justify-center p-4">
    <button
      type="button"
      aria-label="Закрити вікно"
      onclick={onClose}
      class="source-modal__backdrop fixed inset-0 bg-black/65 backdrop-blur-[2px] cursor-pointer"
    ></button>

    <div
      role="dialog"
      aria-modal="true"
      aria-label={editing ? 'Редагувати джерело' : 'Додати джерело'}
      class="source-modal__dialog relative z-10 max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-card border border-border-subtle bg-surface p-5 shadow-2xl"
    >
      <div class="source-modal__header flex items-center justify-between border-b border-border-subtle pb-3">
        <h2 class="source-modal__title text-base font-semibold text-primary">
          {editing ? `Налаштування: ${editing.name}` : 'Налаштувати джерело парсингу'}
        </h2>
        <button
          type="button"
          onclick={onClose}
          aria-label="Закрити"
          class="source-modal__close inline-flex h-8 w-8 items-center justify-center rounded-control text-secondary hover:bg-surface-hover hover:text-primary cursor-pointer"
        >
          <X class="source-modal__close-icon h-4 w-4" />
        </button>
      </div>

      <form
        method="POST"
        action="?/save"
        use:enhance={() => {
          return async ({ update }) => {
            await update();
            onClose();
          };
        }}
        class="source-modal__form mt-4 space-y-4"
      >
        <div class="source-modal__grid grid grid-cols-2 gap-3">
          <div class="source-modal__field space-y-1.5">
            <label for="source-slug" class="source-modal__label block text-xs font-medium text-secondary">Платформа</label>
            <Select id="source-slug" name="slug" value={slug} onchange={handleSlugChange} class="source-modal__select">
              {#each SOURCE_SLUGS as item}
                <option value={item}>{SOURCE_CONFIGS[item].name}</option>
              {/each}
            </Select>
          </div>

          <div class="source-modal__field space-y-1.5">
            <label for="source-parser" class="source-modal__label block text-xs font-medium text-secondary">Тип парсера</label>
            <Select id="source-parser" name="parserType" bind:value={parserType} class="source-modal__select">
              <option value="html">html (fetch + linkedom / RSS)</option>
              <option value="browser">browser (Cloudflare Rendering)</option>
            </Select>
          </div>
        </div>

        <div class="source-modal__field space-y-1.5">
          <label for="source-name" class="source-modal__label block text-xs font-medium text-secondary">Назва</label>
          <Input id="source-name" name="name" bind:value={name} required class="source-modal__input" />
        </div>

        <div class="source-modal__builder space-y-2 rounded-control border border-border-subtle bg-canvas/60 p-3">
          <span class="source-modal__label block text-xs font-medium text-secondary">
            Гнучкий конструктор запитів (1 клік додає/прибирає URL):
          </span>
          <div class="source-modal__presets flex flex-wrap gap-1.5">
            {#each presets as preset}
              <button
                type="button"
                onclick={() => togglePresetUrl(preset.url)}
                class="source-modal__preset {activeUrlList.includes(preset.url) ? 'source-modal__preset--active border-accent bg-accent-soft text-accent' : 'border-border-subtle bg-surface text-secondary hover:border-border-strong hover:text-primary'} rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors cursor-pointer"
              >
                {activeUrlList.includes(preset.url) ? '✓ ' : '+ '}{preset.label}
              </button>
            {/each}
          </div>
          <div class="source-modal__custom-kw flex gap-2 pt-1">
            <Input
              bind:value={customKeyword}
              placeholder="Своє ключове слово (напр. Svelte, Angular, Laravel)…"
              class="h-8 text-xs"
              onkeydown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addCustomKeywordUrl();
                }
              }}
            />
            <Button variant="secondary" size="sm" onclick={addCustomKeywordUrl}>
              <Plus class="h-3.5 w-3.5" />
              Додати URL
            </Button>
          </div>
        </div>

        <div class="source-modal__field space-y-1.5">
          <label for="source-url" class="source-modal__label block text-xs font-medium text-secondary">
            URL пошуку ({activeUrlList.length} шт. — по одному на рядок)
          </label>
          <textarea
            id="source-url"
            name="baseUrl"
            rows="4"
            bind:value={baseUrl}
            required
            class="source-modal__textarea w-full rounded-control border border-border-subtle bg-canvas p-2.5 font-mono text-xs text-primary placeholder:text-text-muted transition-colors hover:border-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 focus-visible:border-accent"
          ></textarea>
        </div>

        <div class="source-modal__actions flex justify-end gap-2 border-t border-border-subtle pt-3">
          <Button variant="ghost" class="source-modal__cancel" onclick={onClose}>Скасувати</Button>
          <Button variant="primary" type="submit" class="source-modal__submit">Зберегти</Button>
        </div>
      </form>
    </div>
  </div>
{/if}

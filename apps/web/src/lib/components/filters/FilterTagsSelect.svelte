<script lang="ts">
  import { AVAILABLE_SKILLS, POPULAR_TAGS, type TagMatchMode } from '@jobfeed/shared';
  import { ChevronDown, ChevronUp, Plus, Sparkles, X } from 'lucide-svelte';
  import TechIcon from '$lib/components/ui/tech/TechIcon.svelte';
  import { resolveTechIcon } from '$lib/components/ui/tech/techIconRegistry';
  import { useI18n } from '$lib/i18n';

  interface Props {
    selected: string[];
    tagMode: TagMatchMode;
    tagCounts?: Record<string, number>;
    profileCoreSkills?: string[];
    onChangeTags: (next: string[]) => void;
    onChangeMode: (next: TagMatchMode) => void;
  }

  let {
    selected,
    tagMode,
    tagCounts = {},
    profileCoreSkills = [],
    onChangeTags,
    onChangeMode
  }: Props = $props();

  const i18n = useI18n();
  const uid = $props.id();
  const INITIAL_VISIBLE = 10;

  let expanded = $state(false);
  let customTag = $state('');

  const countsByLower = $derived.by(() => {
    const map = new Map<string, { label: string; count: number }>();
    for (const [label, count] of Object.entries(tagCounts)) {
      const key = label.trim().toLowerCase();
      if (!key) continue;
      const prev = map.get(key);
      if (prev) {
        prev.count += count;
      } else {
        map.set(key, { label: label.trim(), count });
      }
    }
    return map;
  });

  const coreLowerSet = $derived(
    new Set(profileCoreSkills.map((s) => s.trim().toLowerCase()).filter(Boolean))
  );

  const selectedLowerSet = $derived(
    new Set(selected.map((s) => s.trim().toLowerCase()).filter(Boolean))
  );

  const orderedTags = $derived.by(() => {
    const seen = new Set<string>();
    const list: string[] = [];

    const pushUnique = (raw: string) => {
      const clean = raw.trim();
      if (!clean) return;
      const key = clean.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      list.push(clean);
    };

    // 1. Обрані теги завжди нагорі
    for (const tag of selected) pushUnique(tag);
    // 2. Ключові скіли профілю користувача
    for (const skill of profileCoreSkills) pushUnique(skill);
    // 3. Популярні базові теги, відсортовані за реальною кількістю у базі
    const popularSorted = [...POPULAR_TAGS].sort(
      (a, b) => (countsByLower.get(b.toLowerCase())?.count ?? 0) - (countsByLower.get(a.toLowerCase())?.count ?? 0)
    );
    for (const tag of popularSorted) pushUnique(tag);
    // 4. Решта реальних тегів з D1 (топ за кількістю, пропускаючи шумні службові бейджі)
    const liveExtras = Array.from(countsByLower.values())
      .filter((entry) => entry.count >= 2 && entry.label.length <= 20 && !/[🇺🇦🪖]/.test(entry.label))
      .sort((a, b) => b.count - a.count);
    for (const entry of liveExtras) pushUnique(entry.label);

    return list;
  });

  const visibleTags = $derived.by(() => {
    if (expanded) return orderedTags;
    const minCount = Math.max(INITIAL_VISIBLE, selected.length);
    return orderedTags.slice(0, minCount);
  });

  const hiddenCount = $derived(Math.max(0, orderedTags.length - visibleTags.length));

  const suggestions = $derived.by(() => {
    const set = new Set<string>([...AVAILABLE_SKILLS]);
    for (const entry of countsByLower.values()) {
      if (entry.label.length <= 24) set.add(entry.label);
    }
    return Array.from(set).filter((item) => !selectedLowerSet.has(item.toLowerCase()));
  });

  function getTagAccent(tag: string): string {
    const lower = tag.toLowerCase();
    if (['vue', 'nuxt', 'pinia', 'vuex'].includes(lower)) return '#10b981';
    if (['shopify', 'liquid', 'e-commerce'].includes(lower)) return '#84cc16';
    if (['react', 'next.js', 'svelte', 'typescript', 'javascript', 'vite', 'angular'].includes(lower)) {
      return '#0ea5e9';
    }
    if (lower === 'remote') return '#f59e0b';
    return '#8b5cf6';
  }

  function getTagCount(tag: string): number | null {
    const entry = countsByLower.get(tag.toLowerCase());
    return entry ? entry.count : null;
  }

  function isSelected(tag: string): boolean {
    return selectedLowerSet.has(tag.toLowerCase());
  }

  function isCoreSkill(tag: string): boolean {
    return coreLowerSet.has(tag.toLowerCase());
  }

  function toggleTag(tag: string) {
    const lower = tag.toLowerCase();
    if (selectedLowerSet.has(lower)) {
      onChangeTags(selected.filter((item) => item.toLowerCase() !== lower));
    } else {
      onChangeTags([...selected, tag]);
    }
  }

  function addCustomTag() {
    const clean = customTag.trim();
    if (!clean) return;
    if (!selectedLowerSet.has(clean.toLowerCase())) {
      onChangeTags([...selected, clean]);
    }
    customTag = '';
  }

  function clearTags() {
    onChangeTags([]);
  }
</script>

<fieldset class="filter-tags filters-sidebar__group filters-sidebar__group--tags space-y-2">
  <div class="filter-tags__header flex items-center justify-between gap-2">
    <legend class="filter-tags__legend flex items-center gap-1.5 text-xs font-medium text-secondary">
      <span>{i18n.m.filters.tagsTitle}</span>
      {#if selected.length > 0}
        <span class="filter-tags__selected-badge rounded bg-accent-soft px-1.5 py-0.2 font-mono tabular-nums text-[10px] font-semibold text-accent">
          {selected.length}
        </span>
      {/if}
    </legend>

    <div class="filter-tags__header-actions flex items-center gap-1.5">
      <div
        class="filter-tags__mode-switch inline-flex items-center rounded-md border border-border-subtle bg-canvas p-0.5 text-[10px] font-medium"
        role="group"
        aria-label={i18n.m.filters.tagsLogicAria}
      >
        <button
          type="button"
          onclick={() => onChangeMode('any')}
          aria-pressed={tagMode === 'any'}
          title={i18n.m.filters.tagsOrTitle}
          class="filter-tags__mode-btn {tagMode === 'any' ? 'filter-tags__mode-btn--active bg-surface text-primary shadow-xs' : 'text-text-muted hover:text-primary'} rounded px-1.5 py-0.5 transition-colors cursor-pointer"
        >
          {i18n.m.filters.tagsOr}
        </button>
        <button
          type="button"
          onclick={() => onChangeMode('all')}
          aria-pressed={tagMode === 'all'}
          title={i18n.m.filters.tagsAndTitle}
          class="filter-tags__mode-btn {tagMode === 'all' ? 'filter-tags__mode-btn--active bg-surface text-primary shadow-xs' : 'text-text-muted hover:text-primary'} rounded px-1.5 py-0.5 transition-colors cursor-pointer"
        >
          {i18n.m.filters.tagsAnd}
        </button>
      </div>

      {#if selected.length > 0}
        <button
          type="button"
          onclick={clearTags}
          class="filter-tags__clear-btn text-[11px] font-medium text-text-muted transition-colors hover:text-primary cursor-pointer"
        >
          {i18n.m.filters.reset}
        </button>
      {/if}
    </div>
  </div>

  <div class="filter-tags__list flex flex-wrap gap-1.5">
    {#each visibleTags as tag (tag.toLowerCase())}
      <button
        type="button"
        style="--tag-color: {getTagAccent(tag)}"
        aria-pressed={isSelected(tag)}
        onclick={() => toggleTag(tag)}
        title={isCoreSkill(tag) ? i18n.fmt(i18n.m.filters.tagsCoreTitle, { tag }) : tag}
        class="filter-tags__chip {isSelected(tag) ? 'filter-tags__chip--active' : isCoreSkill(tag) ? 'ring-1 ring-emerald-500/25' : ''} inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] font-medium transition-all duration-150 active:scale-[0.97] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
      >
        {#if resolveTechIcon(tag)}
          <TechIcon {tag} size="xs" />
        {:else if isCoreSkill(tag) && !isSelected(tag)}
          <Sparkles class="filter-tags__core-icon h-2.5 w-2.5 shrink-0 opacity-80" aria-hidden="true" />
        {/if}
        <span class="filter-tags__chip-label">{tag}</span>
        {#if getTagCount(tag) !== null}
          <span class="filter-tags__chip-count rounded px-1 py-0 font-mono tabular-nums text-[10px]">
            {getTagCount(tag)}
          </span>
        {/if}
        {#if isSelected(tag)}
          <X class="filter-tags__chip-remove h-2.5 w-2.5 shrink-0 opacity-85" aria-hidden="true" />
        {/if}
      </button>
    {/each}
  </div>

  {#if hiddenCount > 0 || expanded}
    <button
      type="button"
      onclick={() => (expanded = !expanded)}
      class="filter-tags__expand inline-flex items-center gap-1 text-[11px] font-medium text-text-muted transition-colors hover:text-primary cursor-pointer"
    >
      {#if expanded}
        <ChevronUp class="h-3 w-3" />
        <span>{i18n.m.filters.tagsCollapse}</span>
      {:else}
        <ChevronDown class="h-3 w-3" />
        <span>{i18n.fmt(i18n.m.filters.tagsMore, { count: hiddenCount })}</span>
      {/if}
    </button>
  {/if}

  <div class="filter-tags__custom flex items-center gap-1.5 pt-0.5">
    <input
      type="text"
      list="{uid}-tag-suggestions"
      bind:value={customTag}
      placeholder={i18n.m.filters.tagsAddPlaceholder}
      aria-label={i18n.m.filters.tagsAddAria}
      onkeydown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          addCustomTag();
        }
      }}
      class="filter-tags__custom-input h-7 min-w-0 flex-1 rounded-control border border-border-subtle bg-canvas px-2 text-[11px] text-primary placeholder:text-text-muted transition-colors hover:border-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 focus-visible:border-accent"
    />
    <datalist id="{uid}-tag-suggestions">
      {#each suggestions as item}
        <option value={item}></option>
      {/each}
    </datalist>
    <button
      type="button"
      onclick={addCustomTag}
      disabled={!customTag.trim()}
      aria-label={i18n.m.filters.tagsAddBtnAria}
      class="filter-tags__custom-add inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-control border border-border-subtle bg-canvas text-secondary transition-colors hover:border-border-strong hover:bg-surface-hover hover:text-primary disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
    >
      <Plus class="h-3.5 w-3.5" />
    </button>
  </div>
</fieldset>

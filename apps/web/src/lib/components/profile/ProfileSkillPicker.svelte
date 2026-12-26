<script lang="ts">
  import { AVAILABLE_SKILLS } from '@jobfeed/shared';
  import { Plus, Search, Star, X } from 'lucide-svelte';
  import TechIcon from '$lib/components/ui/tech/TechIcon.svelte';
  import { useI18n } from '$lib/i18n';

  interface Props {
    coreSkills: string[];
    secondarySkills: string[];
  }

  let { coreSkills = $bindable([]), secondarySkills = $bindable([]) }: Props = $props();
  const i18n = useI18n();

  let query = $state('');

  const selectedSet = $derived(
    new Set([...coreSkills, ...secondarySkills].map((s) => s.toLowerCase()))
  );

  const suggestions = $derived.by(() => {
    const q = query.trim().toLowerCase();
    return AVAILABLE_SKILLS.filter((skill) => {
      if (selectedSet.has(skill.toLowerCase())) return false;
      if (!q) return true;
      return skill.toLowerCase().includes(q);
    }).slice(0, q ? 12 : 10);
  });

  const canAddCustom = $derived.by(() => {
    const trimmed = query.trim();
    if (!trimmed) return false;
    return !selectedSet.has(trimmed.toLowerCase());
  });

  function addSkill(skill: string, asCore = false) {
    const trimmed = skill.trim();
    if (!trimmed || selectedSet.has(trimmed.toLowerCase())) return;
    if (asCore || coreSkills.length < 4) {
      coreSkills = [...coreSkills, trimmed];
    } else {
      secondarySkills = [...secondarySkills, trimmed];
    }
    query = '';
  }

  function promoteToCore(skill: string) {
    secondarySkills = secondarySkills.filter((s) => s !== skill);
    if (!coreSkills.includes(skill)) {
      coreSkills = [...coreSkills, skill];
    }
  }

  function demoteToSecondary(skill: string) {
    coreSkills = coreSkills.filter((s) => s !== skill);
    if (!secondarySkills.includes(skill)) {
      secondarySkills = [...secondarySkills, skill];
    }
  }

  function removeSkill(skill: string) {
    coreSkills = coreSkills.filter((s) => s !== skill);
    secondarySkills = secondarySkills.filter((s) => s !== skill);
  }
</script>

<div class="skill-picker space-y-3">
  <div class="skill-picker__header flex items-center justify-between gap-2">
    <span class="skill-picker__label text-xs font-medium text-secondary">
      {i18n.m.profile.skills.title}
    </span>
    <span class="skill-picker__legend flex items-center gap-2 text-[11px] text-text-muted">
      <span class="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
        <Star class="h-3 w-3 fill-emerald-600 dark:fill-emerald-400" />
        {i18n.m.profile.skills.core}
      </span>
      <span>•</span>
      <span class="text-accent">{i18n.m.profile.skills.secondary}</span>
    </span>
  </div>

  {#if coreSkills.length === 0 && secondarySkills.length === 0}
    <p class="skill-picker__empty rounded-control border border-dashed border-border-subtle px-3 py-2.5 text-xs text-text-muted">
      {i18n.m.profile.skills.empty}
    </p>
  {:else}
    <div class="skill-picker__selected flex flex-wrap gap-1.5 rounded-control border border-border-subtle bg-canvas/70 p-2.5">
      {#each coreSkills as skill}
        <span class="skill-picker__chip skill-picker__chip--core inline-flex items-center gap-1 rounded-md border border-emerald-500/45 bg-emerald-500/15 px-2 py-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
          <button
            type="button"
            onclick={() => demoteToSecondary(skill)}
            aria-label={i18n.fmt(i18n.m.profile.skills.demoteAria, { skill })}
            aria-pressed="true"
            title={i18n.m.profile.skills.demoteTitle}
            class="skill-picker__star cursor-pointer hover:opacity-80 focus-visible:outline-none"
          >
            <Star class="h-3 w-3 fill-emerald-600 text-emerald-600 dark:fill-emerald-400 dark:text-emerald-400" />
          </button>
          <TechIcon tag={skill} size="xs" />
          <span>{skill}</span>
          <button
            type="button"
            onclick={() => removeSkill(skill)}
            aria-label={i18n.fmt(i18n.m.profile.skills.removeAria, { skill })}
            class="skill-picker__remove ml-0.5 rounded hover:text-primary cursor-pointer"
          >
            <X class="h-3 w-3" />
          </button>
        </span>
      {/each}

      {#each secondarySkills as skill}
        <span class="skill-picker__chip skill-picker__chip--secondary inline-flex items-center gap-1 rounded-md border border-accent/40 bg-accent-soft px-2 py-0.5 text-xs font-medium text-accent">
          <button
            type="button"
            onclick={() => promoteToCore(skill)}
            aria-label={i18n.fmt(i18n.m.profile.skills.promoteAria, { skill })}
            aria-pressed="false"
            title={i18n.m.profile.skills.promoteTitle}
            class="skill-picker__star cursor-pointer hover:text-emerald-700 dark:hover:text-emerald-300 focus-visible:outline-none"
          >
            <Star class="h-3 w-3" />
          </button>
          <TechIcon tag={skill} size="xs" />
          <span>{skill}</span>
          <button
            type="button"
            onclick={() => removeSkill(skill)}
            aria-label={i18n.fmt(i18n.m.profile.skills.removeAria, { skill })}
            class="skill-picker__remove ml-0.5 rounded hover:text-primary cursor-pointer"
          >
            <X class="h-3 w-3" />
          </button>
        </span>
      {/each}
    </div>
  {/if}

  <div class="skill-picker__search relative flex gap-2">
    <div class="relative flex-1">
      <Search class="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" />
      <input
        type="text"
        bind:value={query}
        placeholder={i18n.m.profile.skills.searchPlaceholder}
        aria-label={i18n.m.profile.skills.searchAria}
        onkeydown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            if (canAddCustom) addSkill(query, true);
          }
        }}
        class="skill-picker__input h-8 w-full rounded-control border border-border-subtle bg-canvas pl-8 pr-3 text-xs text-primary placeholder:text-text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 focus-visible:border-accent"
      />
    </div>

    {#if canAddCustom}
      <button
        type="button"
        onclick={() => addSkill(query, true)}
        class="skill-picker__add inline-flex h-8 shrink-0 items-center gap-1 rounded-control border border-accent/50 bg-accent-soft px-2.5 text-xs font-medium text-accent hover:bg-accent hover:text-white cursor-pointer"
      >
        <Plus class="h-3.5 w-3.5" />
        <span>{i18n.m.profile.skills.addBtn}</span>
      </button>
    {/if}
  </div>

  {#if suggestions.length > 0}
    <div class="skill-picker__suggestions flex flex-wrap gap-1.5" role="group" aria-label={i18n.m.profile.skills.suggestionsAria}>
      {#each suggestions as skill}
        <button
          type="button"
          aria-pressed="false"
          onclick={() => addSkill(skill)}
          class="skill-picker__suggestion inline-flex items-center gap-1 rounded-md border border-border-subtle bg-canvas px-2 py-0.5 text-[11px] font-medium text-secondary transition-colors hover:border-border-strong hover:text-primary cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
        >
          <TechIcon tag={skill} size="xs" />
          <span>{skill}</span>
        </button>
      {/each}
    </div>
  {/if}
</div>

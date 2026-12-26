<script lang="ts">
  import type { JobRedFlag, ShieldKey } from '@jobfeed/shared';
  import { AlertTriangle, Crown, EyeOff, Globe, GraduationCap, ShieldAlert } from 'lucide-svelte';
  import Badge from '$lib/components/ui/badge/Badge.svelte';
  import TechIcon from '$lib/components/ui/tech/TechIcon.svelte';
  import { useI18n } from '$lib/i18n';

  interface Props {
    tags: string[];
    matchedSkills?: string[];
    experienceYears: number | null;
    warnings?: string[];
    redFlags?: JobRedFlag[];
    shieldHiddenBy?: ShieldKey | null;
    onTagClick?: (tag: string) => void;
  }

  let {
    tags,
    matchedSkills = [],
    experienceYears,
    warnings = [],
    redFlags = [],
    shieldHiddenBy = null,
    onTagClick
  }: Props = $props();

  const i18n = useI18n();

  const matchedSet = $derived(
    new Set(matchedSkills.map((skill) => skill.trim().toLowerCase()))
  );

  const orderedTags = $derived.by(() => {
    if (matchedSet.size === 0) {
      return tags.map((tag) => ({ tag, matched: false }));
    }
    const matched: Array<{ tag: string; matched: boolean }> = [];
    const rest: Array<{ tag: string; matched: boolean }> = [];
    for (const tag of tags) {
      if (matchedSet.has(tag.trim().toLowerCase())) {
        matched.push({ tag, matched: true });
      } else {
        rest.push({ tag, matched: false });
      }
    }
    return [...matched, ...rest];
  });

  const hasEnglishRedFlag = $derived(redFlags.some((f) => f.kind === 'language_en'));

  const dedupedWarnings = $derived(
    hasEnglishRedFlag
      ? warnings.filter((w) => !w.startsWith('Англійська'))
      : warnings
  );
</script>

<div class="job-card-tags flex flex-wrap items-center gap-1.5">
  {#if experienceYears !== null}
    <Badge tone="accent" mono class="job-card-tags__experience">
      {experienceYears === 0
        ? i18n.m.card.noExperience
        : i18n.fmt(i18n.m.card.expYearsPlus, { years: experienceYears })}
    </Badge>
  {/if}

  {#each orderedTags as item (item.tag)}
    {#if onTagClick}
      <button
        type="button"
        onclick={() => onTagClick(item.tag)}
        title={item.matched ? i18n.fmt(i18n.m.card.matchedSkillTip, { tag: item.tag }) : undefined}
        class="job-card-tags__item job-card-tags__item--interactive inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 cursor-pointer {item.matched
          ? 'job-card-tags__item--matched border-emerald-500/40 bg-emerald-500/10 text-emerald-700 hover:border-emerald-500/60 hover:bg-emerald-500/16 dark:text-emerald-300'
          : 'border-border-subtle bg-muted text-secondary hover:border-border-strong hover:text-primary'}"
      >
        <TechIcon tag={item.tag} size="xs" />
        <span>{item.tag}</span>
      </button>
    {:else}
      <Badge
        class="job-card-tags__item inline-flex items-center gap-1 {item.matched
          ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
          : ''}"
      >
        <TechIcon tag={item.tag} size="xs" />
        <span>{item.tag}</span>
      </Badge>
    {/if}
  {/each}

  {#each redFlags as flag (flag.kind + flag.label)}
    <span
      title={flag.detail}
      class="job-card-tags__red-flag inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10.5px] font-medium {flag.severity === 'danger'
        ? 'border-rose-500/40 bg-rose-500/15 text-rose-700 dark:text-rose-300'
        : flag.kind === 'language_en' || flag.kind === 'language_other'
          ? 'border-cyan-500/35 bg-cyan-500/12 text-cyan-700 dark:text-cyan-300'
          : 'border-amber-500/35 bg-amber-500/12 text-amber-700 dark:text-amber-300'}"
    >
      {#if flag.kind === 'gambling' || flag.kind === 'scam'}
        <ShieldAlert class="h-3 w-3 shrink-0" />
      {:else if flag.kind === 'lead'}
        <Crown class="h-3 w-3 shrink-0" />
      {:else if flag.kind === 'junior'}
        <GraduationCap class="h-3 w-3 shrink-0" />
      {:else}
        <Globe class="h-3 w-3 shrink-0" />
      {/if}
      <span>{flag.label}</span>
    </span>
  {/each}

  {#if shieldHiddenBy}
    <span
      title={i18n.m.card.shieldHiddenTitle}
      class="job-card-tags__shield-hidden inline-flex items-center gap-1 rounded-md border border-dashed border-rose-500/40 bg-rose-500/8 px-1.5 py-0.5 text-[10px] font-medium text-rose-700 dark:text-rose-300/90"
    >
      <EyeOff class="h-2.5 w-2.5 shrink-0" />
      <span>{i18n.m.card.shieldHiddenBadge}</span>
    </span>
  {/if}

  {#each dedupedWarnings as warning}
    <Badge tone="warning" class="job-card-tags__warning">
      <AlertTriangle class="job-card-tags__warning-icon h-3 w-3" />
      <span>{warning}</span>
    </Badge>
  {/each}
</div>

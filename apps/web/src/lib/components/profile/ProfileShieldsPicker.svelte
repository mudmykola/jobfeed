<script lang="ts">
  import {
    KNOWN_LANGUAGE_OPTIONS,
    type KnownLanguageCode,
    type ProfileShields,
    type ShieldKey,
    type ShieldMode
  } from '@jobfeed/shared';
  import { Crown, Globe, GraduationCap, ShieldAlert } from 'lucide-svelte';
  import { useI18n } from '$lib/i18n';

  interface Props {
    shields: ProfileShields;
    knownLanguages: KnownLanguageCode[];
  }

  let { shields = $bindable(), knownLanguages = $bindable() }: Props = $props();
  const i18n = useI18n();

  const SHIELD_KEYS: readonly ShieldKey[] = [
    'gamblingScam',
    'excludeLead',
    'excludeJunior',
    'languageMismatch'
  ];

  const MODES = $derived<ReadonlyArray<{ value: ShieldMode; label: string }>>([
    { value: 'off', label: i18n.m.profile.shields.modeOff },
    { value: 'warn', label: i18n.m.profile.shields.modeWarn },
    { value: 'hide', label: i18n.m.profile.shields.modeHide }
  ]);

  function setShieldMode(key: ShieldKey, mode: ShieldMode) {
    shields = { ...shields, [key]: mode };
  }

  function toggleKnownLanguage(code: KnownLanguageCode) {
    if (knownLanguages.includes(code)) {
      knownLanguages = knownLanguages.filter((item) => item !== code);
    } else {
      knownLanguages = [...knownLanguages, code];
    }
  }
</script>

<div class="profile-shields space-y-3 border-t border-border-subtle pt-4">
  <div class="space-y-0.5">
    <div class="flex items-center gap-1.5 text-xs font-medium text-primary">
      <ShieldAlert class="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" />
      <span>{i18n.m.profile.shields.title}</span>
    </div>
    <p class="text-[11px] text-text-muted">
      {i18n.m.profile.shields.hint}
    </p>
  </div>

  <div class="space-y-2">
    {#each SHIELD_KEYS as key (key)}
      <div class="profile-shields__row flex flex-col gap-2 rounded-control border border-border-subtle bg-canvas/70 px-2.5 py-2 sm:flex-row sm:items-center sm:justify-between">
        <div class="min-w-0 flex-1 space-y-0.5">
          <div class="flex items-center gap-1.5 text-xs font-medium text-primary">
            {#if key === 'gamblingScam'}
              <ShieldAlert class="h-3.5 w-3.5 shrink-0 text-rose-600 dark:text-rose-400" />
            {:else if key === 'excludeLead'}
              <Crown class="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
            {:else if key === 'excludeJunior'}
              <GraduationCap class="h-3.5 w-3.5 shrink-0 text-sky-600 dark:text-sky-400" />
            {:else}
              <Globe class="h-3.5 w-3.5 shrink-0 text-cyan-600 dark:text-cyan-400" />
            {/if}
            <span class="truncate">{i18n.m.profile.shields.items[key].title}</span>
          </div>
          <p class="text-[10.5px] leading-snug text-text-muted">
            {i18n.m.profile.shields.items[key].hint}
          </p>
        </div>

        <div
          role="group"
          aria-label={i18n.fmt(i18n.m.profile.shields.modeAria, {
            title: i18n.m.profile.shields.items[key].title
          })}
          class="inline-flex shrink-0 items-center rounded-control border border-border-subtle bg-surface p-0.5 text-[10.5px]"
        >
          {#each MODES as modeOpt (modeOpt.value)}
            <button
              type="button"
              aria-pressed={shields[key] === modeOpt.value}
              onclick={() => setShieldMode(key, modeOpt.value)}
              class="rounded px-2 py-1 font-medium transition-colors cursor-pointer {shields[key] === modeOpt.value
                ? modeOpt.value === 'hide'
                  ? 'bg-rose-500/20 text-rose-700 dark:text-rose-300'
                  : modeOpt.value === 'warn'
                    ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
                    : 'bg-surface-hover text-primary'
                : 'text-text-muted hover:text-primary'}"
            >
              {modeOpt.label}
            </button>
          {/each}
        </div>
      </div>
    {/each}
  </div>

  {#if shields.languageMismatch !== 'off'}
    <div class="profile-shields__langs space-y-1.5 rounded-control border border-border-subtle/80 bg-canvas/50 px-2.5 py-2">
      <div class="text-[11px] font-medium text-secondary">
        {i18n.m.profile.shields.knownLangsLabel}
      </div>
      <div class="flex flex-wrap gap-1.5">
        {#each KNOWN_LANGUAGE_OPTIONS as lang (lang.code)}
          <button
            type="button"
            aria-pressed={knownLanguages.includes(lang.code)}
            onclick={() => toggleKnownLanguage(lang.code)}
            class="inline-flex h-6 items-center gap-1 rounded-full border px-2 text-[11px] font-medium transition-colors cursor-pointer {knownLanguages.includes(lang.code)
              ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
              : 'border-border-subtle bg-surface text-secondary hover:border-border-strong hover:text-primary'}"
          >
            <span class="font-mono text-[10px]">{lang.short}</span>
            <span>{lang.label}</span>
          </button>
        {/each}
      </div>
    </div>
  {/if}
</div>

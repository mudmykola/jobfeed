<script lang="ts">
  import {
    KNOWN_LANGUAGE_OPTIONS,
    type KnownLanguageCode,
    type ProfileShields,
    type ShieldKey,
    type ShieldMode
  } from '@jobfeed/shared';
  import { Crown, Globe, GraduationCap, ShieldAlert } from 'lucide-svelte';

  interface Props {
    shields: ProfileShields;
    knownLanguages: KnownLanguageCode[];
  }

  let { shields = $bindable(), knownLanguages = $bindable() }: Props = $props();

  const SHIELD_ITEMS: ReadonlyArray<{
    key: ShieldKey;
    title: string;
    hint: string;
  }> = [
    {
      key: 'gamblingScam',
      title: 'Гемблінг / Скам / Сірі ніші',
      hint: 'Казино, беттінг, бінарні опціони, арбітраж, крипто-офіси в описі та компанії'
    },
    {
      key: 'excludeLead',
      title: 'Lead / Head / Staff / Architect',
      hint: 'Керівні й лід-ролі в заголовку (Team Lead, Tech Lead, Head of, Principal)'
    },
    {
      key: 'excludeJunior',
      title: 'Junior / Intern / Trainee',
      hint: 'Позиції початкового рівня в заголовку'
    },
    {
      key: 'languageMismatch',
      title: 'Мовні вимоги (EN вище рівня + DE/PL…)',
      hint: 'Вища англійська ніж у профілі або вимога іншої іноземної мови'
    }
  ];

  const MODES: ReadonlyArray<{ value: ShieldMode; label: string }> = [
    { value: 'off', label: 'Вимк' },
    { value: 'warn', label: 'Бейдж' },
    { value: 'hide', label: 'Ховати' }
  ];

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
      <ShieldAlert class="h-3.5 w-3.5 text-rose-400" />
      <span>Щити стрічки (авто-фільтр шуму)</span>
    </div>
    <p class="text-[11px] text-text-muted">
      Оберіть для кожної категорії: вимкнено, підсвічувати бейджем чи автоматично приховувати зі стрічки.
    </p>
  </div>

  <div class="space-y-2">
    {#each SHIELD_ITEMS as item (item.key)}
      <div class="profile-shields__row flex flex-col gap-2 rounded-control border border-border-subtle bg-canvas/70 px-2.5 py-2 sm:flex-row sm:items-center sm:justify-between">
        <div class="min-w-0 flex-1 space-y-0.5">
          <div class="flex items-center gap-1.5 text-xs font-medium text-primary">
            {#if item.key === 'gamblingScam'}
              <ShieldAlert class="h-3.5 w-3.5 shrink-0 text-rose-400" />
            {:else if item.key === 'excludeLead'}
              <Crown class="h-3.5 w-3.5 shrink-0 text-amber-400" />
            {:else if item.key === 'excludeJunior'}
              <GraduationCap class="h-3.5 w-3.5 shrink-0 text-sky-400" />
            {:else}
              <Globe class="h-3.5 w-3.5 shrink-0 text-cyan-400" />
            {/if}
            <span class="truncate">{item.title}</span>
          </div>
          <p class="text-[10.5px] leading-snug text-text-muted">{item.hint}</p>
        </div>

        <div
          role="group"
          aria-label="Режим щита {item.title}"
          class="inline-flex shrink-0 items-center rounded-control border border-border-subtle bg-surface p-0.5 text-[10.5px]"
        >
          {#each MODES as modeOpt (modeOpt.value)}
            <button
              type="button"
              aria-pressed={shields[item.key] === modeOpt.value}
              onclick={() => setShieldMode(item.key, modeOpt.value)}
              class="rounded px-2 py-1 font-medium transition-colors cursor-pointer {shields[item.key] === modeOpt.value
                ? modeOpt.value === 'hide'
                  ? 'bg-rose-500/20 text-rose-300'
                  : modeOpt.value === 'warn'
                    ? 'bg-amber-500/20 text-amber-300'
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
        Інші мови, якими ви володієте (не позначати як блокер):
      </div>
      <div class="flex flex-wrap gap-1.5">
        {#each KNOWN_LANGUAGE_OPTIONS as lang (lang.code)}
          <button
            type="button"
            aria-pressed={knownLanguages.includes(lang.code)}
            onclick={() => toggleKnownLanguage(lang.code)}
            class="inline-flex h-6 items-center gap-1 rounded-full border px-2 text-[11px] font-medium transition-colors cursor-pointer {knownLanguages.includes(lang.code)
              ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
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

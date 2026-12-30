<script lang="ts">
  import { invalidateAll } from '$app/navigation';
  import {
    DEFAULT_PROFILE_SHIELDS,
    hasAnyShieldEnabled,
    parseCvText,
    PROFILE_PRESETS,
    resolveProfileShields,
    type CandidateProfile,
    type EnglishLevel,
    type KnownLanguageCode,
    type ProfilePreset,
    type ProfileShields,
    type WorkFormat,
    type WorkspaceSummary
  } from '@jobfeed/shared';
  import { Check, Cloud, EyeOff, FileText, RotateCcw, Sliders, Sparkles, X } from 'lucide-svelte';
  import Button from '$lib/components/ui/button/Button.svelte';
  import Drawer from '$lib/components/ui/drawer/Drawer.svelte';
  import Input from '$lib/components/ui/input/Input.svelte';
  import Select from '$lib/components/ui/select/Select.svelte';
  import { useI18n } from '$lib/i18n';
  import { trackEvent } from '$lib/pulse/client';
  import ProfileShieldsPicker from './ProfileShieldsPicker.svelte';
  import ProfileSkillPicker from './ProfileSkillPicker.svelte';
  import ProfileWorkspaceSyncTab from './ProfileWorkspaceSyncTab.svelte';

  export type ProfileTab = 'presets' | 'cv' | 'custom' | 'sync';

  interface Props {
    open: boolean;
    profile: CandidateProfile | null;
    workspace?: WorkspaceSummary | null;
    initialTab?: ProfileTab | null;
    onClose: () => void;
  }

  let { open, profile, workspace = null, initialTab = null, onClose }: Props = $props();
  const i18n = useI18n();

  let activeTab = $state<ProfileTab>('presets');
  let selectedPresetId = $state<string | null>(null);
  let name = $state('');
  let coreSkills = $state<string[]>([]);
  let secondarySkills = $state<string[]>([]);
  let experienceYears = $state<string>('');
  let preferredFormat = $state<WorkFormat>('all');
  let englishLevel = $state<EnglishLevel>('any');
  let knownLanguages = $state<KnownLanguageCode[]>([]);
  let shields = $state<ProfileShields>({ ...DEFAULT_PROFILE_SHIELDS });
  let stopWordsInput = $state('');
  let alertWebhookUrl = $state('');
  let cvText = $state('');
  let cvNotice = $state<string | null>(null);
  let saving = $state(false);

  $effect(() => {
    if (open) {
      name = profile?.name ?? '';
      coreSkills = [...(profile?.coreSkills ?? [])];
      secondarySkills = [...(profile?.secondarySkills ?? [])];
      experienceYears =
        profile?.experienceYears !== null && profile?.experienceYears !== undefined
          ? String(profile.experienceYears)
          : '';
      preferredFormat = profile?.preferredFormat ?? 'all';
      englishLevel = profile?.englishLevel ?? 'any';
      knownLanguages = [...(profile?.knownLanguages ?? [])];
      shields = resolveProfileShields(profile);
      stopWordsInput = (profile?.stopWords ?? []).join(', ');
      alertWebhookUrl = profile?.alertWebhookUrl ?? '';
      cvNotice = null;

      const matchedPreset = PROFILE_PRESETS.find(
        (preset) =>
          (preset.profile === null && profile === null) ||
          (preset.profile?.name && preset.profile.name === profile?.name)
      );
      selectedPresetId = matchedPreset?.id ?? null;
      activeTab = initialTab ?? (profile ? 'custom' : 'presets');
    }
  });

  const activeShieldCount = $derived(
    [
      shields.gamblingScam,
      shields.excludeLead,
      shields.excludeJunior,
      shields.languageMismatch
    ].filter((m) => m !== 'off').length
  );

  const isNeutralDraft = $derived(
    coreSkills.length === 0 &&
      secondarySkills.length === 0 &&
      experienceYears.trim() === '' &&
      preferredFormat === 'all' &&
      englishLevel === 'any' &&
      knownLanguages.length === 0 &&
      !hasAnyShieldEnabled(shields) &&
      stopWordsInput.trim() === ''
  );

  const summaryText = $derived.by(() => {
    if (isNeutralDraft) return i18n.m.profile.neutralSummary;
    const parts: string[] = [];
    if (coreSkills.length > 0) parts.push(`${coreSkills.length} ★`);
    if (secondarySkills.length > 0) {
      parts.push(i18n.fmt(i18n.m.profile.summaryAdditional, { count: secondarySkills.length }));
    }
    if (preferredFormat !== 'all') parts.push(i18n.m.workFormats[preferredFormat]);
    if (englishLevel !== 'any') parts.push(`EN ${englishLevel.toUpperCase()}`);
    if (activeShieldCount > 0) {
      parts.push(i18n.fmt(i18n.m.profile.summaryShields, { count: activeShieldCount }));
    }
    return parts.join(' · ') || i18n.m.profile.configuredSummary;
  });

  function applyPreset(preset: ProfilePreset) {
    selectedPresetId = preset.id;
    cvNotice = null;
    if (!preset.profile) {
      name = '';
      coreSkills = [];
      secondarySkills = [];
      experienceYears = '';
      preferredFormat = 'all';
      englishLevel = 'any';
      knownLanguages = [];
      shields = { ...DEFAULT_PROFILE_SHIELDS };
      stopWordsInput = '';
      return;
    }
    name = preset.profile.name ?? preset.label;
    coreSkills = [...preset.profile.coreSkills];
    secondarySkills = [...preset.profile.secondarySkills];
    experienceYears =
      preset.profile.experienceYears !== null ? String(preset.profile.experienceYears) : '';
    preferredFormat = preset.profile.preferredFormat;
    englishLevel = preset.profile.englishLevel;
    knownLanguages = [...(preset.profile.knownLanguages ?? [])];
    shields = resolveProfileShields(preset.profile);
    stopWordsInput = preset.profile.stopWords.join(', ');
  }

  function handleParseCv() {
    if (!cvText.trim()) return;
    const extracted = parseCvText(cvText);
    selectedPresetId = null;
    name = extracted.name ?? i18n.m.profile.cvExtractedName;
    coreSkills = extracted.coreSkills;
    secondarySkills = extracted.secondarySkills;
    experienceYears = extracted.experienceYears !== null ? String(extracted.experienceYears) : '';
    preferredFormat = extracted.preferredFormat;
    englishLevel = extracted.englishLevel;
    stopWordsInput = extracted.stopWords.join(', ');
    cvNotice = i18n.fmt(i18n.m.profile.cvNotice, {
      core: extracted.coreSkills.length,
      secondary: extracted.secondarySkills.length
    });
    trackEvent('cv_parsed', {
      extracted_skills_count: extracted.coreSkills.length + extracted.secondarySkills.length
    });
    activeTab = 'custom';
  }

  const parsedStopWords = $derived(
    stopWordsInput
      .split(',')
      .map((w) => w.trim())
      .filter(Boolean)
  );

  function removeStopWord(word: string) {
    const remaining = parsedStopWords.filter(
      (item) => item.toLowerCase() !== word.toLowerCase()
    );
    stopWordsInput = remaining.join(', ');
  }

  async function saveProfile() {
    saving = true;
    try {
      if (isNeutralDraft) {
        await fetch('/api/profile', { method: 'DELETE' });
      } else {
        const parsedExp = experienceYears.trim() === '' ? null : Number(experienceYears);
        const stopWords = stopWordsInput
          .split(',')
          .map((w) => w.trim())
          .filter(Boolean);

        const payload: CandidateProfile = {
          name: name.trim() || undefined,
          coreSkills,
          secondarySkills,
          experienceYears: parsedExp !== null && Number.isFinite(parsedExp) ? parsedExp : null,
          preferredFormat,
          englishLevel,
          ...(knownLanguages.length > 0 ? { knownLanguages } : {}),
          shields,
          ...(alertWebhookUrl.trim() ? { alertWebhookUrl: alertWebhookUrl.trim() } : {}),
          stopWords
        };

        await fetch('/api/profile', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });

        const resolvedShields = resolveProfileShields(payload);
        const activeShieldsCount = [
          resolvedShields.gamblingScam,
          resolvedShields.excludeLead,
          resolvedShields.excludeJunior,
          resolvedShields.languageMismatch
        ].filter((m) => m !== 'off').length;

        trackEvent('profile_saved', {
          core_skills_count: coreSkills.length,
          secondary_skills_count: secondarySkills.length,
          active_shields_count: activeShieldsCount,
          has_stop_words: stopWords.length > 0,
          source: selectedPresetId ? 'preset' : cvNotice ? 'cv' : 'custom'
        });
      }
      await invalidateAll();
      onClose();
    } finally {
      saving = false;
    }
  }

  async function clearProfile() {
    saving = true;
    try {
      await fetch('/api/profile', { method: 'DELETE' });
      await invalidateAll();
      onClose();
    } finally {
      saving = false;
    }
  }
</script>

<Drawer
  {open}
  title={i18n.m.profile.drawerTitle}
  subtitle={workspace ? i18n.m.profile.subtitleSynced : i18n.m.profile.subtitleGuest}
  {onClose}
>
  <div class="profile-drawer space-y-4">
    <div
      role="tablist"
      aria-label={i18n.m.profile.tabsAria}
      class="profile-drawer__tabs grid grid-cols-4 gap-1 rounded-control border border-border-subtle bg-canvas p-1"
    >
      <button
        type="button"
        role="tab"
        aria-selected={activeTab === 'presets'}
        onclick={() => (activeTab = 'presets')}
        class="profile-drawer__tab {activeTab === 'presets' ? 'profile-drawer__tab--active bg-surface text-primary shadow-sm' : 'text-secondary hover:text-primary'} inline-flex h-8 items-center justify-center gap-1 rounded-md text-[11.5px] font-medium transition-colors cursor-pointer"
      >
        <Sparkles class="h-3.5 w-3.5 shrink-0" />
        <span>{i18n.m.profile.tabPresets}</span>
      </button>

      <button
        type="button"
        role="tab"
        aria-selected={activeTab === 'cv'}
        onclick={() => (activeTab = 'cv')}
        class="profile-drawer__tab {activeTab === 'cv' ? 'profile-drawer__tab--active bg-surface text-primary shadow-sm' : 'text-secondary hover:text-primary'} inline-flex h-8 items-center justify-center gap-1 rounded-md text-[11.5px] font-medium transition-colors cursor-pointer"
      >
        <FileText class="h-3.5 w-3.5 shrink-0" />
        <span>{i18n.m.profile.tabCv}</span>
      </button>

      <button
        type="button"
        role="tab"
        aria-selected={activeTab === 'custom'}
        onclick={() => (activeTab = 'custom')}
        class="profile-drawer__tab {activeTab === 'custom' ? 'profile-drawer__tab--active bg-surface text-primary shadow-sm' : 'text-secondary hover:text-primary'} inline-flex h-8 items-center justify-center gap-1 rounded-md text-[11.5px] font-medium transition-colors cursor-pointer"
      >
        <Sliders class="h-3.5 w-3.5 shrink-0" />
        <span>{i18n.m.profile.tabCustom}</span>
      </button>

      <button
        type="button"
        role="tab"
        aria-selected={activeTab === 'sync'}
        onclick={() => (activeTab = 'sync')}
        class="profile-drawer__tab {activeTab === 'sync' ? 'profile-drawer__tab--active bg-surface text-primary shadow-sm' : 'text-secondary hover:text-primary'} inline-flex h-8 items-center justify-center gap-1 rounded-md text-[11.5px] font-medium transition-colors cursor-pointer"
      >
        <Cloud class="h-3.5 w-3.5 shrink-0 {workspace ? 'text-emerald-600 dark:text-emerald-400' : ''}" />
        <span>{i18n.m.profile.tabSync}</span>
      </button>
    </div>

    {#if cvNotice}
      <div
        role="status"
        class="profile-drawer__notice rounded-control border border-emerald-500/35 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300"
      >
        ✓ {cvNotice}
      </div>
    {/if}

    {#if activeTab === 'presets'}
      <div role="tabpanel" class="profile-drawer__presets space-y-2">
        {#each PROFILE_PRESETS as preset}
          <button
            type="button"
            aria-pressed={selectedPresetId === preset.id}
            onclick={() => applyPreset(preset)}
            class="profile-drawer__preset {selectedPresetId === preset.id ? 'profile-drawer__preset--active border-accent bg-accent-soft/60' : 'border-border-subtle bg-canvas hover:border-border-strong hover:bg-surface-hover'} flex w-full items-start justify-between gap-3 rounded-card border p-3 text-left transition-colors cursor-pointer"
          >
            <div class="min-w-0 space-y-1">
              <div class="profile-drawer__preset-title text-xs font-semibold text-primary">
                {preset.label}
              </div>
              <p class="profile-drawer__preset-desc text-[11px] leading-relaxed text-secondary">
                {preset.description}
              </p>
              {#if preset.profile}
                <div class="flex flex-wrap gap-1 pt-0.5">
                  {#each preset.profile.coreSkills as skill}
                    <span class="rounded bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[10px] text-emerald-700 dark:text-emerald-300">
                      ★ {skill}
                    </span>
                  {/each}
                </div>
              {/if}
            </div>

            <span
              class="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border {selectedPresetId === preset.id ? 'border-accent bg-accent text-white' : 'border-border-strong'}"
              aria-hidden="true"
            >
              {#if selectedPresetId === preset.id}
                <Check class="h-3 w-3" />
              {/if}
            </span>
          </button>
        {/each}
      </div>
    {:else if activeTab === 'cv'}
      <div role="tabpanel" class="profile-drawer__cv-panel space-y-3">
        <p class="text-xs leading-relaxed text-secondary">
          {i18n.m.profile.cvIntro}
        </p>
        <textarea
          id="profile-cv-text"
          rows="9"
          data-clarity-mask="true"
          bind:value={cvText}
          aria-label={i18n.m.profile.cvTextareaAria}
          placeholder={i18n.m.profile.cvPlaceholder}
          class="profile-drawer__cv-textarea w-full rounded-control border border-border-subtle bg-canvas p-3 text-xs leading-relaxed text-primary placeholder:text-text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
        ></textarea>
        <Button variant="primary" size="sm" disabled={!cvText.trim()} onclick={handleParseCv}>
          <Sparkles class="h-3.5 w-3.5" />
          <span>{i18n.m.profile.cvParseBtn}</span>
        </Button>
      </div>
    {:else if activeTab === 'sync'}
      <div role="tabpanel" class="profile-drawer__sync">
        <ProfileWorkspaceSyncTab {workspace} />
      </div>
    {:else}
      <div role="tabpanel" class="profile-drawer__custom space-y-4">
        <ProfileSkillPicker bind:coreSkills bind:secondarySkills />

        <div class="profile-drawer__grid grid grid-cols-1 gap-3 border-t border-border-subtle pt-4 sm:grid-cols-3">
          <div class="profile-drawer__field space-y-1">
            <label for="profile-exp" class="block text-xs font-medium text-secondary">
              {i18n.m.profile.expLabel}
            </label>
            <Input
              id="profile-exp"
              type="number"
              min="0"
              max="25"
              bind:value={experienceYears}
              placeholder={i18n.m.profile.expPlaceholder}
              class="h-8 text-xs font-mono"
            />
          </div>

          <div class="profile-drawer__field space-y-1">
            <label for="profile-format" class="block text-xs font-medium text-secondary">
              {i18n.m.profile.formatLabel}
            </label>
            <Select id="profile-format" bind:value={preferredFormat} class="h-8 text-xs">
              <option value="all">{i18n.m.profile.formatAny}</option>
              <option value="remote">{i18n.m.profile.formatRemoteOnly}</option>
              <option value="hybrid">{i18n.m.workFormats.hybrid}</option>
              <option value="office">{i18n.m.workFormats.office}</option>
            </Select>
          </div>

          <div class="profile-drawer__field space-y-1">
            <label for="profile-eng" class="block text-xs font-medium text-secondary">
              {i18n.m.profile.englishLabel}
            </label>
            <Select id="profile-eng" bind:value={englishLevel} class="h-8 text-xs">
              <option value="any">{i18n.m.profile.englishAny}</option>
              <option value="a2">A2 (Pre-Int)</option>
              <option value="b1">B1 (Intermediate)</option>
              <option value="b2">B2 (Upper-Int)</option>
              <option value="c1">C1+ (Fluent)</option>
            </Select>
          </div>
        </div>

        <ProfileShieldsPicker bind:shields bind:knownLanguages />

        <div class="profile-drawer__field space-y-1.5 border-t border-border-subtle pt-4">
          <label for="profile-stopwords" class="flex items-center gap-1.5 text-xs font-medium text-secondary">
            <EyeOff class="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" />
            <span>{i18n.m.profile.stopWordsLabel}</span>
          </label>
          <p class="text-[11px] text-text-muted">
            {i18n.m.profile.stopWordsHint}
          </p>
          <div data-clarity-mask="true">
            <Input
              id="profile-stopwords"
              bind:value={stopWordsInput}
              placeholder={i18n.m.profile.stopWordsPlaceholder}
              class="h-8 text-xs"
            />
          </div>
          {#if parsedStopWords.length > 0}
            <div class="flex flex-wrap gap-1.5 pt-1">
              {#each parsedStopWords as word (word)}
                <button
                  type="button"
                  onclick={() => removeStopWord(word)}
                  title={i18n.fmt(i18n.m.profile.stopWordsRemoveTitle, { word })}
                  class="inline-flex h-6 items-center gap-1 rounded-full border border-rose-500/30 bg-rose-500/10 px-2 text-[11px] font-medium text-primary transition-colors hover:border-rose-400 hover:bg-rose-500/20 cursor-pointer"
                >
                  <span>{word}</span>
                  <X class="h-3 w-3 text-rose-600 dark:text-rose-300" />
                </button>
              {/each}
            </div>
          {/if}
        </div>

        <div class="space-y-1.5" data-clarity-mask="true">
          <label for="profile-alert-webhook" class="block text-xs font-medium text-secondary">
            {i18n.m.profile.alertWebhookLabel}
          </label>
          <p class="text-[11px] text-text-muted">{i18n.m.profile.alertWebhookHint}</p>
          <Input
            id="profile-alert-webhook"
            type="url"
            bind:value={alertWebhookUrl}
            placeholder={i18n.m.profile.alertWebhookPlaceholder}
            class="h-8 font-mono text-xs"
          />
        </div>
      </div>
    {/if}
  </div>

  {#snippet footer()}
    {#if activeTab === 'sync'}
      <div class="flex items-center justify-end">
        <Button variant="secondary" size="sm" onclick={onClose}>
          {i18n.m.common.close}
        </Button>
      </div>
    {:else}
      <div class="profile-drawer__footer space-y-2.5">
        <div class="profile-drawer__summary flex items-center justify-between text-[11px]">
          <span class="text-text-muted">{i18n.m.profile.selectedLabel}</span>
          <span class="font-mono tabular-nums text-primary">{summaryText}</span>
        </div>

        <div class="profile-drawer__actions flex items-center justify-between gap-2">
          <Button variant="ghost" size="sm" disabled={saving} onclick={clearProfile}>
            <RotateCcw class="h-3.5 w-3.5" />
            <span>{i18n.m.profile.neutralBtn}</span>
          </Button>

          <Button variant="primary" size="sm" disabled={saving} onclick={saveProfile}>
            {saving ? i18n.m.profile.savingBtn : i18n.m.profile.applyBtn}
          </Button>
        </div>
      </div>
    {/if}
  {/snippet}
</Drawer>

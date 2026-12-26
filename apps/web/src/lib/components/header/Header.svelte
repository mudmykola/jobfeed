<script lang="ts">
  import { navigating } from '$app/state';
  import {
    resolveProfileShields,
    type CandidateProfile,
    type WorkspaceSummary
  } from '@jobfeed/shared';
  import { Cloud, Moon, Shield, Sun, UserCheck, UserCog } from 'lucide-svelte';
  import ProfileDrawer, { type ProfileTab } from '$lib/components/profile/ProfileDrawer.svelte';
  import RouteProgressBar from '$lib/components/ui/loader/RouteProgressBar.svelte';
  import HeaderLogo from './HeaderLogo.svelte';
  import HeaderNav from './HeaderNav.svelte';
  import HeaderSearch from './HeaderSearch.svelte';
  import HeaderSyncButton from './HeaderSyncButton.svelte';
  import LocaleFlagIcon from './LocaleFlagIcon.svelte';
  import { useI18n } from '$lib/i18n';
  import { useTheme } from '$lib/stores/theme.svelte';
  import { trackEvent } from '$lib/analytics/amplitude';

  interface Props {
    profile: CandidateProfile | null;
    workspace: WorkspaceSummary | null;
  }

  let { profile, workspace }: Props = $props();

  const i18n = useI18n();
  const theme = useTheme();

  let profileDrawerOpen = $state(false);
  let profileInitialTab = $state<ProfileTab | null>(null);
  let isSyncing = $state(false);

  $effect(() => {
    const handleOpenProfile = (event: Event) => {
      const custom = event as CustomEvent<{ tab?: ProfileTab }>;
      profileInitialTab = custom.detail?.tab ?? null;
      profileDrawerOpen = true;
    };
    window.addEventListener('jobfeed:open-profile', handleOpenProfile);
    return () => window.removeEventListener('jobfeed:open-profile', handleOpenProfile);
  });

  const activeShieldCount = $derived.by(() => {
    if (!profile) return 0;
    const s = resolveProfileShields(profile);
    return [s.gamblingScam, s.excludeLead, s.excludeJunior, s.languageMismatch].filter(
      (mode) => mode !== 'off'
    ).length;
  });

  const profileButtonLabel = $derived.by(() => {
    if (profile) {
      return profile.name ?? (profile.coreSkills.slice(0, 2).join(' / ') || i18n.m.header.myProfile);
    }
    return workspace ? i18n.m.header.myWorkspace : i18n.m.header.myProfile;
  });

  const profileButtonTooltip = $derived.by(() => {
    const base = workspace ? i18n.m.header.profileTooltipSynced : i18n.m.header.profileTooltipGuest;
    return profile || workspace ? `${profileButtonLabel} · ${base}` : base;
  });

  const localeToggleTitle = $derived(
    i18n.locale === 'uk' ? i18n.m.header.langSwitchToEn : i18n.m.header.langSwitchToUk
  );

  function toggleLocale() {
    const nextLocale = i18n.locale === 'uk' ? 'en' : 'uk';
    i18n.setLocale(nextLocale);
    trackEvent('locale_switched', { locale: nextLocale });
  }

  function toggleTheme() {
    const nextTheme = theme.isDark ? 'light' : 'dark';
    theme.toggle();
    trackEvent('theme_toggled', { theme: nextTheme });
  }
</script>

<header class="app-header sticky top-0 z-30 border-b border-border-subtle bg-canvas/90 backdrop-blur-md">
  <div class="app-header__inner mx-auto flex max-w-9xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6 2xl:px-8">
    <div class="app-header__brand flex items-center gap-4">
      <HeaderLogo {isSyncing} />
      <div class="app-header__nav-desktop hidden md:block">
        <HeaderNav trackerCount={workspace?.trackerCount ?? 0} />
      </div>
    </div>

    <HeaderSearch />

    <div class="app-header__actions order-2 flex items-center gap-1.5 md:order-3">
      <div
        class="app-header__utility-dock inline-flex h-8 items-center overflow-hidden rounded-control border border-border-subtle bg-surface"
      >
        <button
          type="button"
          onclick={toggleLocale}
          aria-label={localeToggleTitle}
          title={localeToggleTitle}
          class="app-header__lang inline-flex h-full w-8 items-center justify-center text-secondary transition-colors hover:bg-surface-hover hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent/60 cursor-pointer"
        >
          <LocaleFlagIcon locale={i18n.locale} />
        </button>

        <span class="h-3.5 w-px shrink-0 bg-border-subtle" aria-hidden="true"></span>

        <button
          type="button"
          onclick={toggleTheme}
          aria-label={theme.isDark ? i18n.m.header.themeToLight : i18n.m.header.themeToDark}
          title={theme.isDark ? i18n.m.header.themeToLight : i18n.m.header.themeToDark}
          class="app-header__theme-toggle inline-flex h-full w-8 items-center justify-center text-secondary transition-colors hover:bg-surface-hover hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent/60 cursor-pointer"
        >
          {#if theme.isDark}
            <Sun class="app-header__theme-icon h-3.5 w-3.5" />
          {:else}
            <Moon class="app-header__theme-icon h-3.5 w-3.5" />
          {/if}
        </button>
      </div>

      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={profileDrawerOpen}
        aria-label={profileButtonLabel}
        title={profileButtonTooltip}
        onclick={() => {
          profileInitialTab = null;
          profileDrawerOpen = true;
        }}
        class="app-header__profile-btn {profile || workspace ? 'app-header__profile-btn--active' : ''} inline-flex h-8 items-center justify-center gap-1.5 rounded-control border border-border-subtle bg-surface text-xs font-medium text-secondary transition-colors hover:border-border-strong hover:bg-surface-hover hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 cursor-pointer {activeShieldCount > 0 ? 'px-2' : 'w-8'}"
      >
        <span class="relative inline-flex items-center justify-center">
          {#if profile}
            <UserCheck class="h-3.5 w-3.5 shrink-0 text-primary" />
          {:else if workspace}
            <Cloud class="h-3.5 w-3.5 shrink-0 text-primary" />
          {:else}
            <UserCog class="h-3.5 w-3.5 shrink-0" />
          {/if}

          {#if workspace}
            <span
              class="absolute -top-1 -right-1 h-1.5 w-1.5 rounded-full bg-emerald-400 ring-2 ring-surface"
              aria-hidden="true"
            ></span>
          {/if}
        </span>

        {#if activeShieldCount > 0}
          <span class="inline-flex items-center gap-0.5 rounded bg-emerald-500/12 px-1 py-0.5 font-mono text-[10px] leading-none tabular-nums text-emerald-600 dark:text-emerald-300">
            <Shield class="h-2.5 w-2.5" />
            {activeShieldCount}
          </span>
        {/if}
      </button>

      <span class="mx-0.5 hidden h-4 w-px shrink-0 bg-border-subtle/80 sm:block" aria-hidden="true"></span>

      <HeaderSyncButton onSyncingChange={(next) => (isSyncing = next)} />
    </div>
  </div>

  <div class="app-header__nav-mobile border-t border-border-subtle/70 px-4 py-1.5 md:hidden">
    <HeaderNav trackerCount={workspace?.trackerCount ?? 0} />
  </div>

  {#if isSyncing}
    <div class="app-header__preloader pointer-events-none absolute inset-x-0 bottom-0 h-[2px] overflow-hidden bg-accent/15">
      <div class="app-header__preloader-bar h-full w-1/3 bg-gradient-to-r from-transparent via-accent to-sky-400"></div>
    </div>
  {:else}
    <RouteProgressBar active={Boolean(navigating.to)} />
  {/if}
</header>

<ProfileDrawer
  open={profileDrawerOpen}
  {profile}
  {workspace}
  initialTab={profileInitialTab}
  onClose={() => {
    profileDrawerOpen = false;
    profileInitialTab = null;
  }}
/>

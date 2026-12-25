<script lang="ts">
  import { goto } from '$app/navigation';
  import { navigating, page } from '$app/state';
  import {
    resolveProfileShields,
    type CandidateProfile,
    type WorkspaceSummary
  } from '@jobfeed/shared';
  import { Cloud, Moon, Search, Shield, Sun, UserCheck, UserCog } from 'lucide-svelte';
  import ProfileDrawer from '$lib/components/profile/ProfileDrawer.svelte';
  import RouteProgressBar from '$lib/components/ui/loader/RouteProgressBar.svelte';
  import SyncStatusToast, {
    type SyncToastState
  } from '$lib/components/ui/toast/SyncStatusToast.svelte';
  import HeaderLogo from './HeaderLogo.svelte';
  import HeaderNav from './HeaderNav.svelte';
  import HeaderSyncButton from './HeaderSyncButton.svelte';

  interface Props {
    profile: CandidateProfile | null;
    workspace: WorkspaceSummary | null;
  }

  let { profile, workspace }: Props = $props();

  let searchQuery = $state(page.url.searchParams.get('q') ?? '');
  let isDark = $state(true);
  let profileDrawerOpen = $state(false);
  let syncToast = $state<SyncToastState | null>(null);

  const activeShieldCount = $derived.by(() => {
    if (!profile) return 0;
    const s = resolveProfileShields(profile);
    return [s.gamblingScam, s.excludeLead, s.excludeJunior, s.languageMismatch].filter(
      (mode) => mode !== 'off'
    ).length;
  });

  const profileButtonLabel = $derived.by(() => {
    if (profile) {
      return profile.name ?? (profile.coreSkills.slice(0, 2).join(' / ') || 'Мій профіль');
    }
    return workspace ? 'Мій простір' : 'Мій профіль';
  });

  const profileButtonTooltip = $derived(
    workspace
      ? 'Профіль і дані синхронізовані з хмарою D1 · натисніть, щоб переглянути ключ синхронізації або щити'
      : 'Налаштуйте профіль, щити або підключіть існуючий ключ простору'
  );

  $effect(() => {
    searchQuery = page.url.searchParams.get('q') ?? '';
  });

  function handleSearchSubmit(event: SubmitEvent) {
    event.preventDefault();
    const params = new URLSearchParams(page.url.searchParams);
    if (searchQuery.trim()) {
      params.set('q', searchQuery.trim());
    } else {
      params.delete('q');
    }
    params.delete('page');
    const query = params.toString();
    goto(query ? `/?${query}` : '/');
  }

  function toggleTheme() {
    isDark = !isDark;
    document.documentElement.classList.toggle('dark', isDark);
  }
</script>

<header class="app-header sticky top-0 z-30 border-b border-border-subtle bg-canvas/90 backdrop-blur-md">
  <div class="app-header__inner mx-auto flex max-w-9xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6 2xl:px-8">
    <div class="app-header__brand flex items-center gap-4">
      <HeaderLogo isSyncing={syncToast?.phase === 'loading'} />
      <div class="app-header__nav-desktop hidden md:block">
        <HeaderNav trackerCount={workspace?.trackerCount ?? 0} />
      </div>
    </div>

    <form onsubmit={handleSearchSubmit} class="app-header__search order-3 w-full md:order-2 md:w-auto md:flex-1 md:max-w-sm xl:max-w-md">
      <div class="app-header__search-box relative">
        <Search class="app-header__search-icon pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" />
        <input
          id="global-job-search"
          type="search"
          bind:value={searchQuery}
          placeholder="Пошук (/)…"
          aria-label="Глобальний пошук вакансій"
          class="app-header__search-input h-8 w-full rounded-control border border-border-subtle bg-surface pl-8 pr-3 text-xs text-primary placeholder:text-text-muted transition-colors hover:border-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 focus-visible:border-accent"
        />
      </div>
    </form>

    <div class="app-header__actions order-2 flex items-center gap-2 md:order-3">
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={profileDrawerOpen}
        title={profileButtonTooltip}
        onclick={() => (profileDrawerOpen = true)}
        class="app-header__profile-btn {profile || workspace ? 'app-header__profile-btn--active border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20' : 'border-border-subtle bg-surface text-secondary hover:bg-surface-hover hover:text-primary'} inline-flex h-8 items-center gap-1.5 rounded-control border px-2.5 text-xs font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
      >
        {#if workspace}
          <span
            class="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.8)]"
            aria-hidden="true"
          ></span>
        {/if}

        {#if profile}
          <UserCheck class="h-3.5 w-3.5 shrink-0" />
        {:else if workspace}
          <Cloud class="h-3.5 w-3.5 shrink-0" />
        {:else}
          <UserCog class="h-3.5 w-3.5 shrink-0" />
        {/if}

        <span class="max-w-[125px] truncate">{profileButtonLabel}</span>

        {#if activeShieldCount > 0}
          <span class="hidden items-center gap-0.5 rounded bg-emerald-500/20 px-1 py-0.2 font-mono text-[10px] tabular-nums text-emerald-200 sm:inline-flex">
            <Shield class="h-2.5 w-2.5" />
            {activeShieldCount}
          </span>
        {/if}
      </button>

      <HeaderSyncButton onStateChange={(next) => (syncToast = next)} />

      <button
        type="button"
        onclick={toggleTheme}
        aria-label={isDark ? 'Увімкнути світлу тему' : 'Увімкнути темну тему'}
        class="app-header__theme-toggle inline-flex h-8 w-8 items-center justify-center rounded-control border border-border-subtle bg-surface text-secondary transition-colors hover:bg-surface-hover hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 cursor-pointer"
      >
        {#if isDark}
          <Sun class="app-header__theme-icon h-3.5 w-3.5" />
        {:else}
          <Moon class="app-header__theme-icon h-3.5 w-3.5" />
        {/if}
      </button>
    </div>
  </div>

  <div class="app-header__nav-mobile border-t border-border-subtle/70 px-4 py-1.5 md:hidden">
    <HeaderNav trackerCount={workspace?.trackerCount ?? 0} />
  </div>

  {#if syncToast?.phase === 'loading'}
    <div class="app-header__preloader pointer-events-none absolute inset-x-0 bottom-0 h-[2px] overflow-hidden bg-accent/15">
      <div class="app-header__preloader-bar h-full w-1/3 bg-gradient-to-r from-transparent via-accent to-sky-400"></div>
    </div>
  {:else}
    <RouteProgressBar active={Boolean(navigating.to)} />
  {/if}
</header>

<SyncStatusToast
  toast={syncToast}
  onDismiss={() => (syncToast = null)}
/>

<ProfileDrawer
  open={profileDrawerOpen}
  {profile}
  {workspace}
  onClose={() => (profileDrawerOpen = false)}
/>

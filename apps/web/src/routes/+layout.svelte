<script lang="ts">
  import type { Snippet } from 'svelte';
  import { afterNavigate } from '$app/navigation';
  import { navigating, page } from '$app/state';
  import { initAnalytics, setAnalyticsUser, trackEvent } from '$lib/pulse/client';
  import { initClarity, setClarityTags, setClarityUser } from '$lib/pulse/session';
  import { initGa4, setGa4User } from '$lib/pulse/stream';
  import { sanitizePathForAnalytics } from '$lib/pulse/schema';
  import AppFooter from '$lib/components/footer/AppFooter.svelte';
  import Header from '$lib/components/header/Header.svelte';
  import DashboardSkeleton from '$lib/components/jobs/skeleton/DashboardSkeleton.svelte';
  import SourcesSkeleton from '$lib/components/sources/skeleton/SourcesSkeleton.svelte';
  import TrackerSkeleton from '$lib/components/tracker/skeleton/TrackerSkeleton.svelte';
  import { setI18nContext } from '$lib/i18n';
  import { createDelayedLoading } from '$lib/stores/delayedLoading.svelte';
  import { liveFeed } from '$lib/stores/liveFeed.svelte';
  import { setThemeContext } from '$lib/stores/theme.svelte';
  import '$lib/styles/app.css';
  import type { LayoutData } from './$types';

  interface Props {
    data: LayoutData;
    children: Snippet;
  }

  let { data, children }: Props = $props();

  setI18nContext(() => data.locale);
  const themeController = setThemeContext(() => data.theme);

  let lastTrackedPathname = '';

  $effect(() => {
    initAnalytics({
      enabled: data.analyticsEnabled,
      userId: data.workspace?.id ?? null
    });
    initClarity({
      projectId: data.clarityProjectId,
      userId: data.workspace?.id ?? null,
      tags: {
        locale: data.locale,
        theme: themeController.mode,
        has_profile: Boolean(data.profile)
      }
    });
    initGa4({
      measurementId: data.ga4MeasurementId,
      userId: data.workspace?.id ?? null
    });
  });

  $effect(() => {
    const wsId = data.workspace?.id ?? null;
    setAnalyticsUser(wsId);
    setClarityUser(wsId);
    setGa4User(wsId);
  });

  $effect(() => {
    setClarityTags({
      locale: data.locale,
      theme: themeController.mode,
      has_profile: Boolean(data.profile)
    });
  });

  afterNavigate(({ to }) => {
    const cleanPath = sanitizePathForAnalytics(to?.url.pathname ?? '/');
    if (cleanPath === lastTrackedPathname) return;
    lastTrackedPathname = cleanPath;
    setClarityTags({ route: cleanPath });
    trackEvent('page_viewed', {
      path: cleanPath,
      locale: data.locale,
      theme: themeController.mode,
      has_profile: Boolean(data.profile),
      has_workspace: Boolean(data.workspace)
    });
  });

  const isCrossRouteNav = $derived(
    Boolean(
      navigating.to &&
        navigating.from &&
        navigating.to.url.pathname !== navigating.from.url.pathname
    )
  );

  const routeSkeleton = createDelayedLoading(() => isCrossRouteNav, {
    delayMs: 120,
    minDisplayMs: 220
  });

  let targetRoutePath = $state<string>('/');

  const isTrackerRoute = $derived(page.url.pathname.startsWith('/tracker'));

  $effect(() => liveFeed.mount());

  $effect(() => {
    if (navigating.to?.url.pathname) {
      targetRoutePath = navigating.to.url.pathname;
    }
  });
</script>

<div class="app-shell flex min-h-screen flex-col bg-canvas text-primary">
  <Header profile={data.profile} workspace={data.workspace} />
  <main class="app-shell__main mx-auto w-full max-w-9xl flex-1 px-4 py-5 sm:px-6 2xl:px-8">
    {#if routeSkeleton.visible}
      {#if targetRoutePath.startsWith('/tracker')}
        <TrackerSkeleton />
      {:else if targetRoutePath.startsWith('/sources')}
        <SourcesSkeleton />
      {:else}
        <DashboardSkeleton />
      {/if}
    {:else}
      <div class="content-reveal">
        {@render children()}
      </div>
    {/if}
  </main>
  <AppFooter hideOnDesktop={isTrackerRoute} />
</div>

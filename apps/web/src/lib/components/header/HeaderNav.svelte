<script lang="ts">
  import { page } from '$app/state';
  import { LayoutDashboard, LayoutList, SlidersHorizontal } from 'lucide-svelte';
  import { useI18n } from '$lib/i18n';

  interface Props {
    trackerCount?: number;
  }

  let { trackerCount = 0 }: Props = $props();

  const i18n = useI18n();

  const pathname = $derived(page.url.pathname);
  const isFeed = $derived(pathname === '/');
  const isTracker = $derived(pathname.startsWith('/tracker'));
  const isSources = $derived(pathname.startsWith('/sources'));
</script>

<nav class="header-nav flex items-center gap-1" aria-label={i18n.m.header.navAria}>
  <a
    href="/"
    class="header-nav__link {isFeed ? 'header-nav__link--active bg-surface-hover text-primary border border-border-subtle' : 'text-secondary hover:bg-surface-hover hover:text-primary'} inline-flex h-8 items-center gap-1.5 rounded-control px-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
  >
    <LayoutList class="header-nav__icon h-3.5 w-3.5" />
    <span class="header-nav__label">{i18n.m.header.navFeed}</span>
  </a>
  <a
    href="/tracker"
    class="header-nav__link {isTracker ? 'header-nav__link--active bg-surface-hover text-primary border border-border-subtle' : 'text-secondary hover:bg-surface-hover hover:text-primary'} inline-flex h-8 items-center gap-1.5 rounded-control px-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
  >
    <LayoutDashboard class="header-nav__icon h-3.5 w-3.5" />
    <span class="header-nav__label">{i18n.m.header.navDashboard}</span>
    {#if trackerCount > 0}
      <span
        title={i18n.fmt(i18n.m.header.navTrackerBadgeTitle, { count: trackerCount })}
        class="header-nav__badge rounded px-1 py-0 font-mono tabular-nums text-[10px] font-semibold leading-4 {isTracker ? 'bg-accent/20 text-accent' : 'bg-muted text-secondary'}"
      >
        {trackerCount}
      </span>
    {/if}
  </a>
  <a
    href="/sources"
    class="header-nav__link {isSources ? 'header-nav__link--active bg-surface-hover text-primary border border-border-subtle' : 'text-secondary hover:bg-surface-hover hover:text-primary'} inline-flex h-8 items-center gap-1.5 rounded-control px-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
  >
    <SlidersHorizontal class="header-nav__icon h-3.5 w-3.5" />
    <span class="header-nav__label">{i18n.m.header.navSources}</span>
  </a>
</nav>

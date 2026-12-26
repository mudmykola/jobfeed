<script lang="ts">
  import { goto } from '$app/navigation';
  import { navigating, page } from '$app/state';
  import { Clock, CornerDownLeft, Globe2, Loader2, Search, X } from 'lucide-svelte';
  import TechIcon from '$lib/components/ui/tech/TechIcon.svelte';
  import { useI18n } from '$lib/i18n';

  const i18n = useI18n();

  const RECENT_SEARCHES_KEY = 'jobfeed_recent_searches';
  const MAX_RECENT_SEARCHES = 5;
  const DEBOUNCE_MS = 320;
  const QUICK_STACKS = ['Vue', 'Nuxt', 'Shopify', 'Liquid', 'TypeScript', 'React', 'Node.js'] as const;

  let containerEl = $state<HTMLDivElement | null>(null);
  let inputEl = $state<HTMLInputElement | null>(null);
  let searchQuery = $state(page.url.searchParams.get('q') ?? '');
  let popoverOpen = $state(false);
  let recentSearches = $state<string[]>([]);
  let debounceTimer: ReturnType<typeof setTimeout> | null = null;
  let lastAppliedQ = $state(page.url.searchParams.get('q') ?? '');

  const isOnFeed = $derived(page.url.pathname === '/');
  const activeUrlQ = $derived(page.url.searchParams.get('q') ?? '');
  const hasQuery = $derived(searchQuery.trim().length > 0);
  const isSearchPending = $derived(
    Boolean(navigating.to && navigating.to.url.pathname === '/' && navigating.to.url.searchParams.get('q') !== activeUrlQ)
  );

  const filteredStacks = $derived.by(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [...QUICK_STACKS];
    return QUICK_STACKS.filter((stack) => stack.toLowerCase().includes(q));
  });

  const filteredRecents = $derived.by(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return recentSearches;
    return recentSearches.filter((item) => item.toLowerCase().includes(q));
  });

  function loadRecentSearches(): string[] {
    try {
      const raw = localStorage.getItem(RECENT_SEARCHES_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed
        .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
        .slice(0, MAX_RECENT_SEARCHES);
    } catch {
      return [];
    }
  }

  function saveRecentSearches(next: string[]) {
    recentSearches = next;
    try {
      localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota / private mode
    }
  }

  function recordRecentSearch(raw: string) {
    const clean = raw.trim();
    if (clean.length < 2) return;
    const deduped = [
      clean,
      ...recentSearches.filter((item) => item.toLowerCase() !== clean.toLowerCase())
    ].slice(0, MAX_RECENT_SEARCHES);
    saveRecentSearches(deduped);
  }

  function removeRecentSearch(target: string) {
    saveRecentSearches(
      recentSearches.filter((item) => item.toLowerCase() !== target.toLowerCase())
    );
  }

  function clearAllRecents() {
    saveRecentSearches([]);
  }

  function clearDebounce() {
    if (debounceTimer !== null) {
      clearTimeout(debounceTimer);
      debounceTimer = null;
    }
  }

  function buildFeedUrlWithQuery(nextQ: string): string {
    const params = isOnFeed
      ? new URLSearchParams(page.url.searchParams)
      : new URLSearchParams();
    const trimmed = nextQ.trim();
    if (trimmed) {
      params.set('q', trimmed);
    } else {
      params.delete('q');
    }
    params.delete('page');
    const qs = params.toString();
    return qs ? `/?${qs}` : '/';
  }

  function applyQueryNavigation(
    nextQ: string,
    options: { replaceState?: boolean; persistRecent?: boolean; closePopover?: boolean } = {}
  ) {
    clearDebounce();
    const trimmed = nextQ.trim();
    if (options.persistRecent && trimmed) {
      recordRecentSearch(trimmed);
    }
    if (options.closePopover) {
      popoverOpen = false;
    }

    lastAppliedQ = trimmed;
    const targetUrl = buildFeedUrlWithQuery(trimmed);
    const currentFull = `${page.url.pathname}${page.url.search}`;
    if (targetUrl === currentFull) return;

    void goto(targetUrl, {
      keepFocus: !options.closePopover,
      noScroll: isOnFeed,
      replaceState: Boolean(options.replaceState)
    });
  }

  function handleInput() {
    if (!isOnFeed) return;
    clearDebounce();
    const pendingVal = searchQuery;
    debounceTimer = setTimeout(() => {
      debounceTimer = null;
      applyQueryNavigation(pendingVal, { replaceState: true });
    }, DEBOUNCE_MS);
  }

  function handleSubmit(event: SubmitEvent) {
    event.preventDefault();
    applyQueryNavigation(searchQuery, {
      persistRecent: true,
      closePopover: true
    });
    inputEl?.blur();
  }

  function handleClear() {
    searchQuery = '';
    applyQueryNavigation('', { replaceState: isOnFeed });
    inputEl?.focus();
  }

  function handleSelectRecent(queryText: string) {
    searchQuery = queryText;
    applyQueryNavigation(queryText, {
      persistRecent: true,
      closePopover: true
    });
    inputEl?.blur();
  }

  function handleQuickStack(stack: string) {
    clearDebounce();
    popoverOpen = false;
    const params = isOnFeed
      ? new URLSearchParams(page.url.searchParams)
      : new URLSearchParams();
    const existingTags = (params.get('tags') ?? '')
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    const exists = existingTags.some((t) => t.toLowerCase() === stack.toLowerCase());
    const nextTags = exists ? existingTags : [...existingTags, stack];
    params.set('tags', nextTags.join(','));
    if (searchQuery.trim() && stack.toLowerCase().includes(searchQuery.trim().toLowerCase())) {
      searchQuery = '';
      lastAppliedQ = '';
      params.delete('q');
    }
    params.delete('page');
    const qs = params.toString();
    void goto(qs ? `/?${qs}` : '/', { noScroll: isOnFeed });
    inputEl?.blur();
  }

  function handleQuickRemote() {
    clearDebounce();
    popoverOpen = false;
    const params = isOnFeed
      ? new URLSearchParams(page.url.searchParams)
      : new URLSearchParams();
    params.set('workFormat', 'remote');
    params.delete('page');
    void goto(`/?${params.toString()}`, { noScroll: isOnFeed });
    inputEl?.blur();
  }

  function focusSearchInput() {
    inputEl?.focus();
    inputEl?.select();
    popoverOpen = true;
  }

  function handleGlobalKeydown(event: KeyboardEvent) {
    const target = event.target as HTMLElement | null;
    const isTyping =
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable);

    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      focusSearchInput();
      return;
    }

    if (event.key === '/' && !isTyping && !event.metaKey && !event.ctrlKey && !event.altKey) {
      event.preventDefault();
      focusSearchInput();
      return;
    }

    if (event.key === 'Escape' && (popoverOpen || document.activeElement === inputEl)) {
      event.preventDefault();
      if (popoverOpen) {
        popoverOpen = false;
      } else if (searchQuery) {
        handleClear();
      }
      inputEl?.blur();
    }
  }

  $effect(() => {
    recentSearches = loadRecentSearches();

    const handlePointerDown = (event: PointerEvent) => {
      if (!popoverOpen || !containerEl) return;
      if (!containerEl.contains(event.target as Node)) {
        popoverOpen = false;
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    return () => {
      clearDebounce();
      document.removeEventListener('pointerdown', handlePointerDown);
    };
  });

  // Синхронізуємо поле, якщо ?q= змінився ззовні (скіп фільтрів, кнопка «Скинути», навігація Назад)
  $effect(() => {
    const urlQ = activeUrlQ;
    if (urlQ !== lastAppliedQ) {
      lastAppliedQ = urlQ;
      searchQuery = urlQ;
    }
  });
</script>

<svelte:window onkeydown={handleGlobalKeydown} />

<div
  bind:this={containerEl}
  class="app-header__search relative order-3 w-full md:order-2 md:w-auto md:flex-1 md:max-w-sm xl:max-w-md"
>
  <form onsubmit={handleSubmit} role="search" class="app-header__search-box relative">
    {#if isSearchPending}
      <Loader2
        class="app-header__search-icon pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 animate-spin text-accent"
        aria-hidden="true"
      />
    {:else}
      <Search
        class="app-header__search-icon pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 transition-colors {hasQuery || popoverOpen ? 'text-accent' : 'text-text-muted'}"
        aria-hidden="true"
      />
    {/if}

    <input
      bind:this={inputEl}
      id="global-job-search"
      type="text"
      role="combobox"
      inputmode="search"
      autocomplete="off"
      spellcheck="false"
      bind:value={searchQuery}
      oninput={handleInput}
      onfocus={() => (popoverOpen = true)}
      placeholder={i18n.m.header.searchPlaceholder}
      aria-label={i18n.m.header.searchAria}
      aria-autocomplete="list"
      aria-expanded={popoverOpen}
      aria-controls="global-search-popover"
      class="app-header__search-input h-8 w-full rounded-control border pl-8 pr-14 text-xs text-primary placeholder:text-text-muted transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 {hasQuery
        ? 'border-accent/55 bg-surface-hover/50'
        : 'border-border-subtle bg-surface hover:border-border-strong focus-visible:border-accent'}"
    />

    <div class="pointer-events-none absolute right-1.5 top-1/2 flex -translate-y-1/2 items-center gap-1">
      {#if hasQuery}
        <button
          type="button"
          onclick={handleClear}
          aria-label={i18n.m.header.searchClear}
          title={i18n.m.header.searchClearTitle}
          class="pointer-events-auto inline-flex h-5 w-5 items-center justify-center rounded text-text-muted transition-colors hover:bg-surface-hover hover:text-primary cursor-pointer"
        >
          <X class="h-3 w-3" />
        </button>
      {:else}
        <kbd class="hidden rounded border border-border-subtle bg-canvas px-1 py-0.2 font-mono text-[10px] text-text-muted sm:inline-block">
          ⌘K
        </kbd>
      {/if}
    </div>
  </form>

  {#if popoverOpen}
    <div
      id="global-search-popover"
      class="header-search__popover absolute left-0 right-0 top-[calc(100%+6px)] z-40 overflow-hidden rounded-card border border-border-strong bg-surface/98 p-2.5 shadow-2xl backdrop-blur-md"
    >
      {#if hasQuery}
        <button
          type="button"
          onclick={() =>
            applyQueryNavigation(searchQuery, {
              persistRecent: true,
              closePopover: true
            })}
          class="mb-2 flex w-full items-center justify-between gap-2 rounded-control border border-accent/35 bg-accent/10 px-2.5 py-1.5 text-left text-xs text-primary transition-colors hover:bg-accent/18 cursor-pointer"
        >
          <span class="flex min-w-0 items-center gap-2">
            <Search class="h-3.5 w-3.5 shrink-0 text-accent" />
            <span class="truncate">
              {i18n.fmt(i18n.m.header.searchFindPrefix, { query: searchQuery.trim() })}
            </span>
          </span>
          <span class="inline-flex shrink-0 items-center gap-1 font-mono text-[10px] text-text-muted">
            <CornerDownLeft class="h-3 w-3" />
            Enter
          </span>
        </button>
      {/if}

      {#if filteredRecents.length > 0}
        <div class="mb-2.5 space-y-1">
          <div class="flex items-center justify-between px-1">
            <span class="text-[10.5px] font-medium uppercase tracking-wider text-text-muted">
              {i18n.m.header.searchRecentTitle}
            </span>
            <button
              type="button"
              onclick={clearAllRecents}
              class="text-[10.5px] text-text-muted transition-colors hover:text-primary cursor-pointer"
            >
              {i18n.m.header.searchClearHistory}
            </button>
          </div>

          <ul class="space-y-0.5">
            {#each filteredRecents as item (item.toLowerCase())}
              <li class="flex items-center justify-between gap-1 rounded-control px-1.5 py-1 text-xs transition-colors hover:bg-surface-hover">
                <button
                  type="button"
                  onclick={() => handleSelectRecent(item)}
                  class="flex min-w-0 flex-1 items-center gap-2 text-left text-secondary hover:text-primary cursor-pointer"
                >
                  <Clock class="h-3 w-3 shrink-0 text-text-muted" />
                  <span class="truncate">{item}</span>
                </button>
                <button
                  type="button"
                  onclick={() => removeRecentSearch(item)}
                  aria-label={i18n.fmt(i18n.m.header.searchRemoveRecentAria, { query: item })}
                  class="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded text-text-muted hover:bg-canvas hover:text-primary cursor-pointer"
                >
                  <X class="h-3 w-3" />
                </button>
              </li>
            {/each}
          </ul>
        </div>
      {/if}

      <div class="space-y-1.5">
        <span class="block px-1 text-[10.5px] font-medium uppercase tracking-wider text-text-muted">
          {i18n.m.header.searchQuickStacks}
        </span>
        <div class="flex flex-wrap gap-1.5">
          {#each filteredStacks as stack (stack)}
            <button
              type="button"
              onclick={() => handleQuickStack(stack)}
              class="inline-flex items-center gap-1.5 rounded-md border border-border-subtle bg-canvas/80 px-2 py-1 text-[11px] font-medium text-secondary transition-colors hover:border-border-strong hover:bg-surface-hover hover:text-primary cursor-pointer"
            >
              <TechIcon tag={stack} size="xs" />
              <span>{stack}</span>
            </button>
          {/each}

          <button
            type="button"
            onclick={handleQuickRemote}
            class="inline-flex items-center gap-1.5 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-300 transition-colors hover:border-emerald-500/55 hover:bg-emerald-500/18 cursor-pointer"
          >
            <Globe2 class="h-3 w-3" />
            <span>{i18n.m.header.searchRemoteOnly}</span>
          </button>
        </div>
      </div>
    </div>
  {/if}
</div>

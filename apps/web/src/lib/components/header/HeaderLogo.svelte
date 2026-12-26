<script lang="ts">
  interface Props {
    isSyncing?: boolean;
  }

  let { isSyncing = false }: Props = $props();

  const gradientId = $props.id();
</script>

<a
  href="/"
  aria-label="JobFeed — на головну"
  class="header-logo group inline-flex items-center gap-2.5 rounded-control pr-1 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 {isSyncing
    ? 'header-logo--syncing'
    : ''}"
>
  <span
    class="header-logo__mark relative flex h-8 w-8 shrink-0 items-center justify-center rounded-control border transition-all duration-200"
  >
    <svg
      class="header-logo__svg h-5 w-5 overflow-visible"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradientId} x1="3" y1="4" x2="21" y2="20" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#60a5fa" />
          <stop offset="100%" stop-color="#0ea5e9" />
        </linearGradient>
      </defs>

      <!-- Feed bars with staggered glide on hover -->
      <rect
        x="3.5"
        y="5.5"
        width="8.5"
        height="2.4"
        rx="1.2"
        fill={`url(#${gradientId})`}
        class="header-logo__bar header-logo__bar--1"
      />
      <rect
        x="3.5"
        y="10.8"
        width="13"
        height="2.4"
        rx="1.2"
        fill={`url(#${gradientId})`}
        fill-opacity="0.88"
        class="header-logo__bar header-logo__bar--2"
      />
      <rect
        x="3.5"
        y="16.1"
        width="16.5"
        height="2.4"
        rx="1.2"
        fill={`url(#${gradientId})`}
        fill-opacity="0.62"
        class="header-logo__bar header-logo__bar--3"
      />

      <!-- Live signal beacon -->
      {#if isSyncing}
        <circle
          cx="18.2"
          cy="6.7"
          r="4.2"
          stroke="#38bdf8"
          stroke-width="1.2"
          class="header-logo__signal-ring"
        />
      {/if}
      <circle
        cx="18.2"
        cy="6.7"
        r="2.4"
        fill={isSyncing ? '#38bdf8' : '#34d399'}
        class="header-logo__signal-dot"
      />
    </svg>

    <span
      class="header-logo__status absolute -right-0.5 -bottom-0.5 h-2 w-2 rounded-full ring-2 ring-canvas transition-colors {isSyncing
        ? 'bg-sky-400 animate-pulse'
        : 'bg-emerald-400'}"
      aria-hidden="true"
    ></span>
  </span>

  <span class="header-logo__text flex flex-col leading-tight">
    <span class="header-logo__title flex items-center text-[15px] font-semibold tracking-tight text-primary">
      <span>Job</span><span class="header-logo__title-accent">Feed</span>
    </span>
    <span
      class="header-logo__subtitle font-mono text-[10px] tracking-wide transition-colors {isSyncing
        ? 'text-sky-600 dark:text-sky-400'
        : 'text-text-muted'}"
    >
      {isSyncing ? 'Синхронізація…' : 'IT Radar'}
    </span>
  </span>
</a>

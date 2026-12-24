<script lang="ts">
  import { BriefcaseBusiness } from 'lucide-svelte';
</script>

<a
  href="/"
  class="header-logo group inline-flex items-center gap-2.5 rounded-control focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
>
  <span
    class="header-logo__icon flex h-8 w-8 items-center justify-center rounded-control border border-accent/40 bg-accent-soft text-accent transition-colors group-hover:bg-accent group-hover:text-white"
  >
    <BriefcaseBusiness class="header-logo__svg h-4 w-4" />
  </span>
  <span class="header-logo__text flex flex-col leading-tight">
    <span class="header-logo__title text-sm font-semibold tracking-tight text-primary">JobFeed</span>
    <span class="header-logo__subtitle text-[11px] font-mono text-text-muted">SvelteKit + Cloudflare D1</span>
  </span>
</a>

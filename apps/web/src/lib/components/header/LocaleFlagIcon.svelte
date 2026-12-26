<script lang="ts">
  import type { Locale } from '$lib/i18n';

  interface Props {
    locale: Locale;
    class?: string;
  }

  let { locale, class: className = '' }: Props = $props();
</script>

{#if locale === 'uk'}
  <svg
    viewBox="0 0 20 15"
    width="16"
    height="12"
    aria-hidden="true"
    class="block shrink-0 overflow-hidden rounded-[2.5px] ring-1 ring-black/15 dark:ring-white/15 {className}"
  >
    <rect width="20" height="7.5" y="0" fill="#0057B7" />
    <rect width="20" height="7.5" y="7.5" fill="#FFD700" />
  </svg>
{:else}
  <svg
    viewBox="0 0 20 15"
    width="16"
    height="12"
    aria-hidden="true"
    class="block shrink-0 overflow-hidden rounded-[2.5px] ring-1 ring-black/15 dark:ring-white/15 {className}"
  >
    <rect width="20" height="15" fill="#012169" />
    <path d="M0 0 L20 15 M20 0 L0 15" stroke="#FFFFFF" stroke-width="3" />
    <path d="M0 0 L20 15 M20 0 L0 15" stroke="#C8102E" stroke-width="1.4" />
    <path d="M10 0 V15 M0 7.5 H20" stroke="#FFFFFF" stroke-width="4.6" />
    <path d="M10 0 V15 M0 7.5 H20" stroke="#C8102E" stroke-width="2.6" />
  </svg>
{/if}

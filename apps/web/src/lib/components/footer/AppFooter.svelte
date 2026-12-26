<script lang="ts">
  import { ArrowUpRight } from 'lucide-svelte';
  import { AUTHOR_PROFILE, type AuthorLinkTarget } from '$lib/config/authorProfile';
  import { useI18n } from '$lib/i18n';
  import { trackEvent } from '$lib/pulse/client';
  import AuthorModal from './AuthorModal.svelte';
  import SocialBrandIcon from './SocialBrandIcon.svelte';

  interface Props {
    hideOnDesktop?: boolean;
  }

  let { hideOnDesktop = false }: Props = $props();
  const i18n = useI18n();

  let modalOpen = $state(false);

  function openAuthorModal() {
    modalOpen = true;
    trackEvent('author_modal_opened', { source: 'footer' });
  }

  function trackFooterLink(target: AuthorLinkTarget) {
    trackEvent('author_link_clicked', { target, surface: 'footer' });
  }
</script>

<footer
  aria-label={i18n.m.author.footerAria}
  class="app-footer border-t border-border-subtle bg-canvas/85 {hideOnDesktop ? 'lg:hidden' : ''}"
>
  <div class="app-footer__inner mx-auto flex max-w-9xl flex-wrap items-center justify-between gap-2 px-4 py-2.5 sm:px-6 2xl:px-8">
    <!-- Left: Maker pill + Open to work + stack note -->
    <div class="flex flex-wrap items-center gap-2 text-xs text-text-muted">
      <button
        type="button"
        onclick={openAuthorModal}
        title={i18n.m.author.openToWorkTitle}
        class="app-footer__maker-btn inline-flex items-center gap-2 rounded-control border border-border-subtle bg-surface px-2.5 py-1 text-xs text-secondary transition-colors hover:border-border-strong hover:bg-surface-hover hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 cursor-pointer"
      >
        <span
          class="inline-flex h-4 w-4 items-center justify-center rounded bg-accent/15 font-mono text-[9px] font-semibold text-accent"
          aria-hidden="true"
        >
          {AUTHOR_PROFILE.initials}
        </span>
        <span>
          <span class="text-text-muted">{i18n.m.author.builtBy}</span>
          <strong class="ml-1 font-medium text-primary">{i18n.m.author.name}</strong>
        </span>
        {#if AUTHOR_PROFILE.openToWork}
          <span
            class="inline-flex items-center gap-1 rounded-full border border-emerald-500/35 bg-emerald-500/12 px-1.5 py-0.5 font-mono text-[10px] font-medium leading-none text-emerald-700 dark:text-emerald-300"
          >
            <span class="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true"></span>
            <span class="hidden sm:inline">{i18n.m.author.openToWork}</span>
          </span>
        {/if}
      </button>

      <span class="hidden md:inline-block h-3 w-px bg-border-subtle" aria-hidden="true"></span>
      <span class="hidden md:inline font-mono text-[11px] text-text-muted">
        {i18n.m.author.stackTagline}
      </span>
    </div>

    <!-- Right: Direct CV & social links -->
    <div class="flex items-center gap-1">
      <a
        href={AUTHOR_PROFILE.websiteUrl}
        target="_blank"
        rel="noopener noreferrer"
        onclick={() => trackFooterLink('cv')}
        aria-label={i18n.m.author.cvLinkAria}
        title={i18n.m.author.cvLinkAria}
        class="inline-flex h-7 items-center gap-1 rounded-control border border-border-subtle bg-surface px-2 font-mono text-[11px] font-medium text-secondary transition-colors hover:border-border-strong hover:bg-surface-hover hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
      >
        <span>CV</span>
        <ArrowUpRight class="h-3 w-3 opacity-70" />
      </a>

      <a
        href={AUTHOR_PROFILE.linkedinUrl}
        target="_blank"
        rel="noopener noreferrer"
        onclick={() => trackFooterLink('linkedin')}
        aria-label={i18n.m.author.linkedinAria}
        title={i18n.m.author.linkedinAria}
        class="inline-flex h-7 w-7 items-center justify-center rounded-control border border-border-subtle bg-surface text-secondary transition-colors hover:border-border-strong hover:bg-surface-hover hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
      >
        <SocialBrandIcon brand="linkedin" class="h-3.5 w-3.5" />
      </a>

      <a
        href={AUTHOR_PROFILE.telegramUrl}
        target="_blank"
        rel="noopener noreferrer"
        onclick={() => trackFooterLink('telegram')}
        aria-label={i18n.m.author.telegramAria}
        title={i18n.m.author.telegramAria}
        class="inline-flex h-7 w-7 items-center justify-center rounded-control border border-border-subtle bg-surface text-secondary transition-colors hover:border-border-strong hover:bg-surface-hover hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
      >
        <SocialBrandIcon brand="telegram" class="h-3.5 w-3.5" />
      </a>

      <a
        href={AUTHOR_PROFILE.githubUrl}
        target="_blank"
        rel="noopener noreferrer"
        onclick={() => trackFooterLink('github')}
        aria-label={i18n.m.author.githubAria}
        title={i18n.m.author.githubAria}
        class="inline-flex h-7 w-7 items-center justify-center rounded-control border border-border-subtle bg-surface text-secondary transition-colors hover:border-border-strong hover:bg-surface-hover hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
      >
        <SocialBrandIcon brand="github" class="h-3.5 w-3.5" />
      </a>
    </div>
  </div>
</footer>

<AuthorModal open={modalOpen} onClose={() => (modalOpen = false)} />

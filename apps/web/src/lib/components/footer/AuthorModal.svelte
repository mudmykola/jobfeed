<script lang="ts">
  import { ArrowUpRight, Cloud, Cpu, ExternalLink, FileText, KeyRound, Layers, X } from 'lucide-svelte';
  import authorAvatar from '$lib/assets/author/avatar.jpg';
  import { AUTHOR_PROFILE, type AuthorLinkTarget } from '$lib/config/authorProfile';
  import { useI18n } from '$lib/i18n';
  import { trackEvent } from '$lib/pulse/client';
  import SocialBrandIcon from './SocialBrandIcon.svelte';

  interface Props {
    open: boolean;
    onClose: () => void;
  }

  let { open, onClose }: Props = $props();
  const i18n = useI18n();

  let panelEl = $state<HTMLDivElement | null>(null);
  let closeBtnEl = $state<HTMLButtonElement | null>(null);

  const FOCUSABLE_SELECTOR =
    'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';

  $effect(() => {
    if (!open || typeof document === 'undefined') return;

    const previouslyFocused = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    queueMicrotask(() => {
      closeBtnEl?.focus();
    });

    return () => {
      document.body.style.overflow = prevOverflow;
      previouslyFocused?.focus();
    };
  });

  function handleKeydown(event: KeyboardEvent) {
    if (!open) return;

    if (event.key === 'Escape') {
      event.preventDefault();
      onClose();
      return;
    }

    if (event.key === 'Tab' && panelEl) {
      const focusables = Array.from(
        panelEl.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
      ).filter((el) => el.offsetParent !== null);
      if (focusables.length === 0) return;

      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement;

      if (event.shiftKey && (active === first || !panelEl.contains(active))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (active === last || !panelEl.contains(active))) {
        event.preventDefault();
        first.focus();
      }
    }
  }

  function trackOutbound(target: AuthorLinkTarget) {
    trackEvent('author_link_clicked', { target, surface: 'modal' });
  }
</script>

<svelte:window onkeydown={handleKeydown} />

{#if open}
  <div
    class="author-modal fixed inset-0 z-50 flex items-center justify-center p-4"
    role="dialog"
    aria-modal="true"
    aria-labelledby="author-modal-title"
  >
    <button
      type="button"
      tabindex="-1"
      aria-label={i18n.m.author.closeModalAria}
      onclick={onClose}
      class="author-modal__backdrop fixed inset-0 bg-black/60 backdrop-blur-[2px] cursor-pointer"
    ></button>

    <div
      bind:this={panelEl}
      class="author-modal__panel relative z-10 w-full max-w-lg overflow-hidden rounded-card border border-border-strong bg-surface shadow-2xl"
    >
      <!-- Top identity band -->
      <div class="author-modal__header flex items-center justify-between gap-3 border-b border-border-subtle bg-canvas/70 px-5 py-4">
        <div class="flex items-center gap-3.5 min-w-0">
          <img
            src={authorAvatar}
            alt=""
            width="48"
            height="48"
            decoding="async"
            class="h-12 w-12 shrink-0 rounded-full object-cover ring-2 ring-accent/30"
          />

          <div class="min-w-0">
            <div class="flex flex-wrap items-center gap-2">
              <h2 id="author-modal-title" class="text-base font-semibold tracking-tight text-primary">
                {i18n.m.author.name}
              </h2>
              {#if AUTHOR_PROFILE.openToWork}
                <span
                  class="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/12 px-2 py-0.5 font-mono text-[10px] font-medium text-emerald-700 dark:text-emerald-300"
                >
                  <span class="relative flex h-1.5 w-1.5" aria-hidden="true">
                    <span
                      class="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-70 motion-reduce:animate-none"
                    ></span>
                    <span class="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-500"></span>
                  </span>
                  {i18n.m.author.openToWork}
                </span>
              {/if}
            </div>

            <p class="mt-0.5 text-xs font-medium text-secondary">
              {i18n.m.author.role}
            </p>
          </div>
        </div>

        <button
          bind:this={closeBtnEl}
          type="button"
          onclick={onClose}
          aria-label={i18n.m.author.closeModalAria}
          class="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-control border border-border-subtle bg-surface text-secondary transition-colors hover:border-border-strong hover:bg-surface-hover hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 cursor-pointer"
        >
          <X class="h-4 w-4" />
        </button>
      </div>

      <!-- Body -->
      <div class="author-modal__body space-y-4 px-5 py-4">
        <section class="space-y-1.5">
          <h3 class="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
            {i18n.m.author.storyHeading}
          </h3>
          <p class="text-xs leading-relaxed text-secondary">
            {i18n.m.author.storyText}
          </p>
        </section>

        <!-- Engineering highlights Bento 2x2 (zero overlap across cards) -->
        <section class="space-y-2">
          <h3 class="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
            {i18n.m.author.highlightsHeading}
          </h3>
          <div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div class="rounded-control border border-border-subtle bg-canvas/60 px-3 py-2">
              <div class="flex items-center gap-1.5 font-mono text-[11px] font-semibold text-primary">
                <Cloud class="h-3.5 w-3.5 shrink-0 text-accent" />
                <span>{i18n.m.author.highlightEdgeTitle}</span>
              </div>
              <p class="mt-0.5 text-[11px] leading-snug text-text-muted">
                {i18n.m.author.highlightEdgeDesc}
              </p>
            </div>

            <div class="rounded-control border border-border-subtle bg-canvas/60 px-3 py-2">
              <div class="flex items-center gap-1.5 font-mono text-[11px] font-semibold text-primary">
                <Cpu class="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <span>{i18n.m.author.highlightCpuTitle}</span>
              </div>
              <p class="mt-0.5 text-[11px] leading-snug text-text-muted">
                {i18n.m.author.highlightCpuDesc}
              </p>
            </div>

            <div class="rounded-control border border-border-subtle bg-canvas/60 px-3 py-2">
              <div class="flex items-center gap-1.5 font-mono text-[11px] font-semibold text-primary">
                <KeyRound class="h-3.5 w-3.5 shrink-0 text-sky-600 dark:text-sky-400" />
                <span>{i18n.m.author.highlightSyncTitle}</span>
              </div>
              <p class="mt-0.5 text-[11px] leading-snug text-text-muted">
                {i18n.m.author.highlightSyncDesc}
              </p>
            </div>

            <div class="rounded-control border border-border-subtle bg-canvas/60 px-3 py-2">
              <div class="flex items-center gap-1.5 font-mono text-[11px] font-semibold text-primary">
                <Layers class="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                <span>{i18n.m.author.highlightStackTitle}</span>
              </div>
              <p class="mt-0.5 text-[11px] leading-snug text-text-muted">
                {i18n.m.author.highlightStackDesc}
              </p>
            </div>
          </div>
        </section>

        <!-- Primary CV + Social Links -->
        <section class="space-y-2 pt-0.5">
          <h3 class="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
            {i18n.m.author.contactsHeading}
          </h3>

          <a
            href={AUTHOR_PROFILE.websiteUrl}
            target="_blank"
            rel="noopener noreferrer me"
            onclick={() => trackOutbound('cv')}
            class="flex items-center justify-between gap-2 rounded-control border border-accent/40 bg-accent/12 px-3.5 py-2.5 text-xs font-medium text-primary transition-colors hover:border-accent/70 hover:bg-accent/18 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
          >
            <span class="inline-flex items-center gap-2">
              <FileText class="h-3.5 w-3.5 text-accent" />
              <span>{i18n.m.author.cvBtn}</span>
              <span class="font-mono text-[11px] text-secondary">{AUTHOR_PROFILE.websiteLabel}</span>
            </span>
            <ArrowUpRight class="h-3.5 w-3.5 text-accent" />
          </a>

          <div class="grid grid-cols-3 gap-2">
            <a
              href={AUTHOR_PROFILE.linkedinUrl}
              target="_blank"
              rel="noopener noreferrer me"
              onclick={() => trackOutbound('linkedin')}
              aria-label={i18n.m.author.linkedinAria}
              class="inline-flex h-9 items-center justify-center gap-1.5 rounded-control border border-border-subtle bg-canvas/60 px-2.5 text-xs font-medium text-secondary transition-colors hover:border-border-strong hover:bg-surface-hover hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
            >
              <SocialBrandIcon brand="linkedin" class="h-3.5 w-3.5 shrink-0 text-[#0A66C2] dark:text-[#60a5fa]" />
              <span>{i18n.m.author.linkedinBtn}</span>
            </a>

            <a
              href={AUTHOR_PROFILE.telegramUrl}
              target="_blank"
              rel="noopener noreferrer me"
              onclick={() => trackOutbound('telegram')}
              aria-label={i18n.m.author.telegramAria}
              class="inline-flex h-9 items-center justify-center gap-1.5 rounded-control border border-border-subtle bg-canvas/60 px-2.5 text-xs font-medium text-secondary transition-colors hover:border-border-strong hover:bg-surface-hover hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
            >
              <SocialBrandIcon brand="telegram" class="h-3.5 w-3.5 shrink-0 text-sky-600 dark:text-sky-400" />
              <span>{i18n.m.author.telegramBtn}</span>
            </a>

            <a
              href={AUTHOR_PROFILE.githubUrl}
              target="_blank"
              rel="noopener noreferrer me"
              onclick={() => trackOutbound('github')}
              aria-label={i18n.m.author.githubAria}
              class="inline-flex h-9 items-center justify-center gap-1.5 rounded-control border border-border-subtle bg-canvas/60 px-2.5 text-xs font-medium text-secondary transition-colors hover:border-border-strong hover:bg-surface-hover hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
            >
              <SocialBrandIcon brand="github" class="h-3.5 w-3.5 shrink-0 text-primary" />
              <span>{i18n.m.author.githubBtn}</span>
            </a>
          </div>
        </section>
      </div>

      <!-- Footer repo link (single unique action, no duplicate Telegram handle) -->
      <div class="author-modal__footer flex items-center justify-between gap-2 border-t border-border-subtle bg-canvas/60 px-5 py-2.5 text-[11px] text-text-muted">
        <a
          href={AUTHOR_PROFILE.repoUrl}
          target="_blank"
          rel="noopener noreferrer"
          onclick={() => trackOutbound('repo')}
          class="inline-flex items-center gap-1.5 rounded text-secondary transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
        >
          <SocialBrandIcon brand="github" class="h-3 w-3 shrink-0" />
          <span>{i18n.m.author.repoLink}</span>
          <ExternalLink class="h-2.5 w-2.5 opacity-70" />
        </a>

        <kbd class="rounded border border-border-subtle bg-surface px-1.5 py-0.5 font-mono text-[10px] text-text-muted">
          Esc
        </kbd>
      </div>
    </div>
  </div>
{/if}

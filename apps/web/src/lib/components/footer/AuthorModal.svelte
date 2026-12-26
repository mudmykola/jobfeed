<script lang="ts">
  import { ArrowUpRight, Cloud, Cpu, ExternalLink, FileText, KeyRound, ShieldCheck, X } from 'lucide-svelte';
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

  function handleKeydown(event: KeyboardEvent) {
    if (open && event.key === 'Escape') {
      event.preventDefault();
      onClose();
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
    aria-label={i18n.m.author.modalAria}
  >
    <button
      type="button"
      aria-label={i18n.m.author.closeModalAria}
      onclick={onClose}
      class="author-modal__backdrop fixed inset-0 bg-black/60 backdrop-blur-[2px] cursor-pointer"
    ></button>

    <div
      class="author-modal__panel relative z-10 w-full max-w-lg overflow-hidden rounded-card border border-border-strong bg-surface shadow-2xl"
    >
      <!-- Top identity band -->
      <div class="author-modal__header flex items-start justify-between gap-3 border-b border-border-subtle bg-canvas/70 px-5 py-4">
        <div class="flex items-center gap-3.5 min-w-0">
          <div
            class="author-modal__avatar flex h-11 w-11 shrink-0 items-center justify-center rounded-control border border-accent/35 bg-accent/15 font-mono text-sm font-semibold tracking-tight text-accent"
            aria-hidden="true"
          >
            {AUTHOR_PROFILE.initials}
          </div>

          <div class="min-w-0">
            <div class="flex flex-wrap items-center gap-2">
              <h2 class="text-base font-semibold tracking-tight text-primary">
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
            <p class="mt-0.5 font-mono text-[11px] text-text-muted">
              {i18n.m.author.skillsLine}
            </p>
          </div>
        </div>

        <button
          type="button"
          onclick={onClose}
          aria-label={i18n.m.author.closeModalAria}
          class="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-control border border-border-subtle bg-surface text-secondary transition-colors hover:border-border-strong hover:bg-surface-hover hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 cursor-pointer"
        >
          <X class="h-3.5 w-3.5" />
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

        <!-- Engineering highlights Bento 2x2 -->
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
                <ShieldCheck class="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                <span>{i18n.m.author.highlightQualityTitle}</span>
              </div>
              <p class="mt-0.5 text-[11px] leading-snug text-text-muted">
                {i18n.m.author.highlightQualityDesc}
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
            rel="noopener noreferrer"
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
              rel="noopener noreferrer"
              onclick={() => trackOutbound('linkedin')}
              aria-label={i18n.m.author.linkedinAria}
              class="inline-flex items-center justify-center gap-1.5 rounded-control border border-border-subtle bg-canvas/60 px-2.5 py-2 text-xs font-medium text-secondary transition-colors hover:border-border-strong hover:bg-surface-hover hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
            >
              <SocialBrandIcon brand="linkedin" class="h-3.5 w-3.5 shrink-0 text-[#0A66C2] dark:text-[#38bdf8]" />
              <span>{i18n.m.author.linkedinBtn}</span>
            </a>

            <a
              href={AUTHOR_PROFILE.telegramUrl}
              target="_blank"
              rel="noopener noreferrer"
              onclick={() => trackOutbound('telegram')}
              aria-label={i18n.m.author.telegramAria}
              class="inline-flex items-center justify-center gap-1.5 rounded-control border border-border-subtle bg-canvas/60 px-2.5 py-2 text-xs font-medium text-secondary transition-colors hover:border-border-strong hover:bg-surface-hover hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
            >
              <SocialBrandIcon brand="telegram" class="h-3.5 w-3.5 shrink-0 text-sky-600 dark:text-sky-400" />
              <span>{i18n.m.author.telegramBtn}</span>
            </a>

            <a
              href={AUTHOR_PROFILE.githubUrl}
              target="_blank"
              rel="noopener noreferrer"
              onclick={() => trackOutbound('github')}
              aria-label={i18n.m.author.githubAria}
              class="inline-flex items-center justify-center gap-1.5 rounded-control border border-border-subtle bg-canvas/60 px-2.5 py-2 text-xs font-medium text-secondary transition-colors hover:border-border-strong hover:bg-surface-hover hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
            >
              <SocialBrandIcon brand="github" class="h-3.5 w-3.5 shrink-0 text-primary" />
              <span>{i18n.m.author.githubBtn}</span>
            </a>
          </div>
        </section>
      </div>

      <!-- Footer repo link -->
      <div class="author-modal__footer flex items-center justify-between gap-2 border-t border-border-subtle bg-canvas/60 px-5 py-2.5 text-[11px] text-text-muted">
        <a
          href={AUTHOR_PROFILE.repoUrl}
          target="_blank"
          rel="noopener noreferrer"
          onclick={() => trackOutbound('repo')}
          class="inline-flex items-center gap-1.5 text-secondary transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 rounded"
        >
          <SocialBrandIcon brand="github" class="h-3 w-3 shrink-0" />
          <span>{i18n.m.author.repoLink}</span>
          <ExternalLink class="h-2.5 w-2.5 opacity-70" />
        </a>

        <span class="font-mono text-[10px] text-text-muted">{AUTHOR_PROFILE.telegramHandle}</span>
      </div>
    </div>
  </div>
{/if}

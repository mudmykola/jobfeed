<script lang="ts">
  import { ArrowLeft, ArrowRight, Check, Sliders, X } from 'lucide-svelte';
  import { useI18n } from '$lib/i18n';

  interface Props {
    open: boolean;
    onClose: () => void;
    onOpenProfile?: () => void;
  }

  let { open, onClose, onOpenProfile }: Props = $props();

  const i18n = useI18n();

  interface TourStepDef {
    id: 'profile' | 'card' | 'sync';
    selector: string;
    title: string;
    desc: string;
    actionLabel?: string;
  }

  const steps = $derived<TourStepDef[]>([
    {
      id: 'profile',
      selector: '.app-header__profile-btn',
      title: i18n.m.onboarding.tourStep1Title,
      desc: i18n.m.onboarding.tourStep1Desc,
      actionLabel: i18n.m.onboarding.step1Btn
    },
    {
      id: 'card',
      selector: '.job-card, .compact-job-row, #jobs-feed-top',
      title: i18n.m.onboarding.tourStep2Title,
      desc: i18n.m.onboarding.tourStep2Desc
    },
    {
      id: 'sync',
      selector: '.header-sync-cta',
      title: i18n.m.onboarding.tourStep3Title,
      desc: i18n.m.onboarding.tourStep3Desc
    }
  ]);

  let stepIndex = $state(0);
  let targetRect = $state<{ top: number; left: number; width: number; height: number } | null>(null);
  let popoverPos = $state<{ top: number; left: number }>({ top: 96, left: 16 });

  const currentStep = $derived(steps[stepIndex] ?? steps[0]!);
  const isFirst = $derived(stepIndex === 0);
  const isLast = $derived(stepIndex === steps.length - 1);

  function updateSpotlightPosition(scrollIntoTarget = false) {
    if (typeof window === 'undefined' || !open) return;

    const el = document.querySelector<HTMLElement>(currentStep.selector);
    if (!el) {
      targetRect = null;
      popoverPos = {
        top: Math.max(88, Math.round(window.innerHeight / 2 - 110)),
        left: Math.max(16, Math.round(window.innerWidth / 2 - 165))
      };
      return;
    }

    if (scrollIntoTarget) {
      const rectCheck = el.getBoundingClientRect();
      const outOfView = rectCheck.top < 72 || rectCheck.bottom > window.innerHeight - 60;
      if (outOfView) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }

    const r = el.getBoundingClientRect();
    const pad = 6;
    const box = {
      top: Math.max(4, Math.round(r.top - pad)),
      left: Math.max(4, Math.round(r.left - pad)),
      width: Math.min(window.innerWidth - 8, Math.round(r.width + pad * 2)),
      height: Math.min(window.innerHeight - 8, Math.round(r.height + pad * 2))
    };
    targetRect = box;

    const cardWidth = Math.min(336, window.innerWidth - 32);
    const estCardHeight = 196;
    const spaceBelow = window.innerHeight - (box.top + box.height);
    const top =
      spaceBelow >= estCardHeight + 20
        ? box.top + box.height + 14
        : Math.max(16, box.top - estCardHeight - 14);
    const idealLeft = box.left + box.width / 2 - cardWidth / 2;
    const left = Math.max(16, Math.min(window.innerWidth - cardWidth - 16, Math.round(idealLeft)));

    popoverPos = { top, left };
  }

  $effect(() => {
    if (!open) {
      stepIndex = 0;
      targetRect = null;
      return;
    }

    // Track currentStep reactively
    void currentStep.id;
    updateSpotlightPosition(true);
    const settleTimer = setTimeout(() => updateSpotlightPosition(false), 320);

    const handleReposition = () => updateSpotlightPosition(false);
    const handleKeydown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      } else if (event.key === 'ArrowRight' || event.key === 'Enter') {
        event.preventDefault();
        handleNext();
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        if (stepIndex > 0) stepIndex -= 1;
      }
    };

    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);
    window.addEventListener('keydown', handleKeydown);

    return () => {
      clearTimeout(settleTimer);
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
      window.removeEventListener('keydown', handleKeydown);
    };
  });

  function handleNext() {
    if (isLast) {
      onClose();
    } else {
      stepIndex += 1;
    }
  }

  function handleStepAction() {
    onClose();
    if (currentStep.id === 'profile') {
      onOpenProfile?.();
    }
  }
</script>

{#if open}
  <div class="onboarding-tour fixed inset-0 z-50" aria-live="polite">
    <!-- Clickable transparent scrim to close tour -->
    <button
      type="button"
      onclick={onClose}
      aria-label={i18n.m.onboarding.tourCloseAria}
      class="fixed inset-0 cursor-default {targetRect ? 'bg-transparent' : 'bg-black/70 backdrop-blur-[2px]'}"
    ></button>

    <!-- Spotlight cutout around target element -->
    {#if targetRect}
      <div
        class="pointer-events-none fixed rounded-lg border-2 border-accent transition-all duration-200 ease-out"
        style:top={`${targetRect.top}px`}
        style:left={`${targetRect.left}px`}
        style:width={`${targetRect.width}px`}
        style:height={`${targetRect.height}px`}
        style:box-shadow="0 0 0 9999px rgba(9, 9, 11, 0.72), 0 0 26px rgba(59, 130, 246, 0.45)"
        aria-hidden="true"
      ></div>
    {/if}

    <!-- Floating Popover Card -->
    <div
      role="dialog"
      tabindex="-1"
      aria-modal="true"
      aria-label={currentStep.title}
      class="fixed z-10 w-[336px] max-w-[calc(100vw-2rem)] rounded-card border border-accent/45 bg-surface p-4 shadow-2xl transition-all duration-200 ease-out"
      style:top={`${popoverPos.top}px`}
      style:left={`${popoverPos.left}px`}
    >
      <div class="flex items-start justify-between gap-2">
        <div class="space-y-0.5">
          <div class="font-mono text-[10.5px] font-medium text-accent">
            {i18n.fmt(i18n.m.onboarding.tourStepCounter, {
              current: stepIndex + 1,
              total: steps.length
            })}
          </div>
          <h3 class="text-sm font-semibold text-primary">{currentStep.title}</h3>
        </div>

        <button
          type="button"
          onclick={onClose}
          aria-label={i18n.m.common.close}
          class="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-text-muted transition-colors hover:bg-surface-hover hover:text-primary cursor-pointer"
        >
          <X class="h-3.5 w-3.5" />
        </button>
      </div>

      <p class="mt-2 text-xs leading-relaxed text-secondary">
        {currentStep.desc}
      </p>

      {#if currentStep.actionLabel && onOpenProfile}
        <button
          type="button"
          onclick={handleStepAction}
          class="mt-2.5 inline-flex h-7 items-center gap-1.5 rounded-control border border-accent/40 bg-accent/12 px-2.5 text-[11px] font-medium text-accent transition-colors hover:bg-accent/20 cursor-pointer"
        >
          <Sliders class="h-3 w-3" />
          <span>{currentStep.actionLabel}</span>
        </button>
      {/if}

      <div class="mt-3.5 flex items-center justify-between gap-2 border-t border-border-subtle/80 pt-2.5">
        <div class="flex items-center gap-1">
          {#each steps as step, idx (step.id)}
            <span
              class="h-1.5 rounded-full transition-all {idx === stepIndex
                ? 'w-4 bg-accent'
                : 'w-1.5 bg-border-strong'}"
              aria-hidden="true"
            ></span>
          {/each}
        </div>

        <div class="flex items-center gap-1.5">
          {#if !isFirst}
            <button
              type="button"
              onclick={() => (stepIndex -= 1)}
              class="inline-flex h-7 items-center gap-1 rounded-control border border-border-subtle bg-canvas px-2 text-[11px] font-medium text-secondary transition-colors hover:border-border-strong hover:text-primary cursor-pointer"
            >
              <ArrowLeft class="h-3 w-3" />
              <span>{i18n.m.onboarding.tourPrevBtn}</span>
            </button>
          {/if}

          <button
            type="button"
            onclick={handleNext}
            class="inline-flex h-7 items-center gap-1 rounded-control bg-accent px-2.5 text-[11px] font-semibold text-white transition-colors hover:bg-accent-hover cursor-pointer"
          >
            {#if isLast}
              <Check class="h-3 w-3" />
              <span>{i18n.m.onboarding.tourFinishBtn}</span>
            {:else}
              <span>{i18n.m.onboarding.tourNextBtn}</span>
              <ArrowRight class="h-3 w-3" />
            {/if}
          </button>
        </div>
      </div>
    </div>
  </div>
{/if}

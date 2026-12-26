<script lang="ts">
  import {
    ArrowRight,
    Check,
    Cloud,
    Compass,
    MousePointerClick,
    Sliders,
    Sparkles,
    X
  } from 'lucide-svelte';
  import { useI18n } from '$lib/i18n';

  interface Props {
    hasProfile: boolean;
    hasFirstAction: boolean;
    hasSyncVisited: boolean;
    onOpenProfile: () => void;
    onFocusFirstJob: () => void;
    onOpenSync: () => void;
    onStartTour: () => void;
    onDismiss: () => void;
  }

  let {
    hasProfile,
    hasFirstAction,
    hasSyncVisited,
    onOpenProfile,
    onFocusFirstJob,
    onOpenSync,
    onStartTour,
    onDismiss
  }: Props = $props();

  const i18n = useI18n();

  const completedCount = $derived(
    (hasProfile ? 1 : 0) + (hasFirstAction ? 1 : 0) + (hasSyncVisited ? 1 : 0)
  );
  const allDone = $derived(completedCount === 3);
  const progressPct = $derived(Math.round((completedCount / 3) * 100));
</script>

<section
  class="quick-start rounded-card border p-3.5 transition-colors {allDone
    ? 'border-emerald-500/35 bg-emerald-500/[0.06]'
    : 'border-accent/30 bg-gradient-to-br from-accent/[0.06] via-surface to-surface'}"
  aria-label={i18n.m.onboarding.checklistAria}
>
  <div class="flex flex-wrap items-center justify-between gap-2 pb-2.5">
    <div class="flex min-w-0 items-center gap-2">
      <span
        class="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md border {allDone
          ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
          : 'border-accent/40 bg-accent/15 text-accent'}"
      >
        {#if allDone}
          <Check class="h-3.5 w-3.5" />
        {:else}
          <Sparkles class="h-3.5 w-3.5" />
        {/if}
      </span>

      <div class="flex flex-wrap items-center gap-2">
        <h2 class="text-xs font-semibold text-primary">
          {allDone ? i18n.m.onboarding.allDoneTitle : i18n.m.onboarding.title}
        </h2>
        <span class="inline-flex items-center gap-1.5 rounded-full border border-border-subtle bg-canvas/80 px-2 py-0.5 font-mono tabular-nums text-[10.5px] text-secondary">
          <span class="h-1.5 w-8 overflow-hidden rounded-full bg-border-subtle">
            <span
              class="block h-full rounded-full transition-[width] duration-300 {allDone ? 'bg-emerald-400' : 'bg-accent'}"
              style:width={`${progressPct}%`}
            ></span>
          </span>
          <span>{completedCount}/3</span>
        </span>
      </div>
    </div>

    <div class="flex shrink-0 items-center gap-1.5">
      <button
        type="button"
        onclick={onStartTour}
        class="inline-flex h-7 items-center gap-1.5 rounded-control border border-border-subtle bg-surface px-2.5 text-[11px] font-medium text-secondary transition-colors hover:border-accent/50 hover:text-primary cursor-pointer"
      >
        <Compass class="h-3 w-3 text-accent" />
        <span>{i18n.m.onboarding.startTourBtn}</span>
      </button>

      <button
        type="button"
        onclick={onDismiss}
        title={allDone ? i18n.m.common.done : i18n.m.onboarding.dismissBtn}
        aria-label={i18n.m.onboarding.dismissBtn}
        class="inline-flex h-7 items-center gap-1 rounded-control border border-transparent px-2 text-[11px] text-text-muted transition-colors hover:border-border-subtle hover:bg-surface hover:text-primary cursor-pointer"
      >
        <span class="hidden sm:inline">
          {allDone ? i18n.m.onboarding.hideDoneBtn : i18n.m.onboarding.dismissBtn}
        </span>
        <X class="h-3.5 w-3.5" />
      </button>
    </div>
  </div>

  <div class="grid grid-cols-1 gap-2 md:grid-cols-3">
    <!-- Step 1: Stack / CV -->
    <div
      class="flex flex-col justify-between gap-2.5 rounded-control border p-2.5 transition-colors {hasProfile
        ? 'border-emerald-500/25 bg-emerald-500/[0.04]'
        : 'border-border-subtle bg-surface/90'}"
    >
      <div class="space-y-1">
        <div class="flex items-center gap-2">
          <span
            class="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono text-[10.5px] font-semibold {hasProfile
              ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-400'
              : 'bg-accent/15 text-accent'}"
          >
            {#if hasProfile}
              <Check class="h-3 w-3" />
            {:else}
              1
            {/if}
          </span>
          <span class="text-xs font-semibold text-primary">
            {i18n.m.onboarding.step1Title}
          </span>
        </div>
        <p class="text-[11px] leading-relaxed text-secondary">
          {i18n.m.onboarding.step1Desc}
        </p>
      </div>

      <button
        type="button"
        onclick={onOpenProfile}
        class="inline-flex h-7 w-full items-center justify-between gap-1.5 rounded-md border px-2.5 text-[11px] font-medium transition-colors cursor-pointer {hasProfile
          ? 'border-border-subtle bg-canvas/70 text-secondary hover:text-primary'
          : 'border-accent/40 bg-accent/12 text-accent hover:bg-accent/20'}"
      >
        <span class="inline-flex items-center gap-1.5">
          <Sliders class="h-3 w-3" />
          <span>{hasProfile ? i18n.m.onboarding.step1DoneBtn : i18n.m.onboarding.step1Btn}</span>
        </span>
        <ArrowRight class="h-3 w-3" />
      </button>
    </div>

    <!-- Step 2: Triage First Job -->
    <div
      class="flex flex-col justify-between gap-2.5 rounded-control border p-2.5 transition-colors {hasFirstAction
        ? 'border-emerald-500/25 bg-emerald-500/[0.04]'
        : 'border-border-subtle bg-surface/90'}"
    >
      <div class="space-y-1">
        <div class="flex items-center gap-2">
          <span
            class="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono text-[10.5px] font-semibold {hasFirstAction
              ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-400'
              : 'bg-accent/15 text-accent'}"
          >
            {#if hasFirstAction}
              <Check class="h-3 w-3" />
            {:else}
              2
            {/if}
          </span>
          <span class="text-xs font-semibold text-primary">
            {i18n.m.onboarding.step2Title}
          </span>
        </div>
        <p class="text-[11px] leading-relaxed text-secondary">
          {i18n.m.onboarding.step2Desc}
        </p>
      </div>

      <button
        type="button"
        onclick={onFocusFirstJob}
        class="inline-flex h-7 w-full items-center justify-between gap-1.5 rounded-md border px-2.5 text-[11px] font-medium transition-colors cursor-pointer {hasFirstAction
          ? 'border-border-subtle bg-canvas/70 text-secondary hover:text-primary'
          : 'border-border-subtle bg-canvas/80 text-primary hover:border-border-strong hover:bg-surface-hover'}"
      >
        <span class="inline-flex items-center gap-1.5">
          <MousePointerClick class="h-3 w-3 text-sky-600 dark:text-sky-400" />
          <span>{hasFirstAction ? i18n.m.onboarding.step2DoneBtn : i18n.m.onboarding.step2Btn}</span>
        </span>
        <ArrowRight class="h-3 w-3" />
      </button>
    </div>

    <!-- Step 3: Cloud Magic Link -->
    <div
      class="flex flex-col justify-between gap-2.5 rounded-control border p-2.5 transition-colors {hasSyncVisited
        ? 'border-emerald-500/25 bg-emerald-500/[0.04]'
        : 'border-border-subtle bg-surface/90'}"
    >
      <div class="space-y-1">
        <div class="flex items-center gap-2">
          <span
            class="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono text-[10.5px] font-semibold {hasSyncVisited
              ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-400'
              : 'bg-accent/15 text-accent'}"
          >
            {#if hasSyncVisited}
              <Check class="h-3 w-3" />
            {:else}
              3
            {/if}
          </span>
          <span class="text-xs font-semibold text-primary">
            {i18n.m.onboarding.step3Title}
          </span>
        </div>
        <p class="text-[11px] leading-relaxed text-secondary">
          {i18n.m.onboarding.step3Desc}
        </p>
      </div>

      <button
        type="button"
        onclick={onOpenSync}
        class="inline-flex h-7 w-full items-center justify-between gap-1.5 rounded-md border px-2.5 text-[11px] font-medium transition-colors cursor-pointer {hasSyncVisited
          ? 'border-border-subtle bg-canvas/70 text-secondary hover:text-primary'
          : 'border-border-subtle bg-canvas/80 text-primary hover:border-border-strong hover:bg-surface-hover'}"
      >
        <span class="inline-flex items-center gap-1.5">
          <Cloud class="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
          <span>{hasSyncVisited ? i18n.m.onboarding.step3DoneBtn : i18n.m.onboarding.step3Btn}</span>
        </span>
        <ArrowRight class="h-3 w-3" />
      </button>
    </div>
  </div>
</section>

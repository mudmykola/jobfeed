<script lang="ts">
  import {
    POST_APPLY_SKIP_REASONS,
    PRE_APPLY_SKIP_REASONS,
    type JobStatus,
    type ProfileShields,
    type ShieldKey,
    type SkipReason
  } from '@jobfeed/shared';
  import { Ban, Check, EyeOff, ShieldAlert, Undo2, X } from 'lucide-svelte';
  import { useI18n } from '$lib/i18n';

  export interface SkipToastState {
    jobId: number;
    relatedJobIds?: number[];
    title: string;
    company: string;
    previousStatus: JobStatus;
    targetStatus: JobStatus;
    context: 'pre-apply' | 'post-apply';
    actionVerb?: string;
    selectedReason: SkipReason | null;
    companyMuted?: boolean;
    shieldEnabled?: ShieldKey | null;
    durationMs: number;
    token: number;
  }

  interface Props {
    toast: SkipToastState | null;
    paused?: boolean;
    shields?: ProfileShields;
    onUndo: (jobId: number) => void;
    onConfirm: (jobId: number) => void;
    onSelectReason: (jobId: number, reason: SkipReason) => void;
    onMuteCompany?: (company: string) => void;
    onEnableShield?: (shield: ShieldKey) => void;
    onPauseChange: (paused: boolean) => void;
  }

  let {
    toast,
    paused = false,
    shields,
    onUndo,
    onConfirm,
    onSelectReason,
    onMuteCompany,
    onEnableShield,
    onPauseChange
  }: Props = $props();

  const i18n = useI18n();

  const availableReasons = $derived<readonly SkipReason[]>(
    toast?.context === 'post-apply' ? POST_APPLY_SKIP_REASONS : PRE_APPLY_SKIP_REASONS
  );

  const showCompanyMutePrompt = $derived(
    Boolean(
      toast &&
        toast.company &&
        onMuteCompany &&
        (toast.selectedReason === 'toxic' || toast.selectedReason === 'gambling_scam')
    )
  );

  const suggestedShield = $derived.by<{
    key: ShieldKey;
    label: string;
  } | null>(() => {
    if (!toast || !onEnableShield) return null;
    if (toast.selectedReason === 'gambling_scam' && shields?.gamblingScam !== 'hide') {
      return {
        key: 'gamblingScam',
        label: i18n.m.skipToast.shieldGamblingLabel
      };
    }
    if (toast.selectedReason === 'level' && shields?.excludeLead !== 'hide') {
      return {
        key: 'excludeLead',
        label: i18n.m.skipToast.shieldLeadLabel
      };
    }
    if (toast.selectedReason === 'language' && shields?.languageMismatch !== 'hide') {
      return {
        key: 'languageMismatch',
        label: i18n.m.skipToast.shieldLangLabel
      };
    }
    return null;
  });
</script>

{#if toast}
  <div
    class="skip-toast fixed bottom-5 left-1/2 z-40 w-[min(95vw,660px)] -translate-x-1/2 overflow-hidden rounded-card border border-border-strong bg-surface/95 shadow-2xl backdrop-blur-md"
    role="status"
    aria-live="polite"
    onmouseenter={() => onPauseChange(true)}
    onmouseleave={() => onPauseChange(false)}
  >
    <div class="skip-toast__body space-y-2 px-3.5 py-2.5">
      <div class="skip-toast__header flex items-center justify-between gap-2">
        <div class="skip-toast__summary flex min-w-0 items-center gap-2 text-xs">
          <span class="skip-toast__icon-wrap inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-rose-500/15 text-rose-700 dark:text-rose-400">
            <Ban class="h-3 w-3" />
          </span>
          <span class="truncate text-secondary">
            {toast.actionVerb ?? i18n.m.skipToast.defaultVerb}
            <strong class="font-medium text-primary">«{toast.title}»</strong>
            <span class="text-text-muted">· {toast.company}</span>
          </span>
        </div>

        <div class="skip-toast__actions flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onclick={() => onConfirm(toast.jobId)}
            title={i18n.m.skipToast.confirmTitle}
            class="skip-toast__confirm inline-flex h-7 items-center gap-1 rounded-control border px-2 text-[11px] font-medium transition-colors cursor-pointer {toast.selectedReason
              ? 'border-emerald-500/45 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/25'
              : 'border-border-subtle bg-canvas/80 text-secondary hover:border-border-strong hover:text-primary'}"
          >
            <Check class="h-3 w-3" />
            <span>{i18n.m.common.done}</span>
          </button>

          <button
            type="button"
            onclick={() => onUndo(toast.jobId)}
            title={i18n.m.skipToast.undoTitle}
            class="skip-toast__undo inline-flex h-7 items-center gap-1 rounded-control border border-accent/45 bg-accent/15 px-2.5 text-[11px] font-medium text-accent transition-colors hover:bg-accent/25 cursor-pointer"
          >
            <Undo2 class="h-3 w-3" />
            <span>{i18n.m.common.cancel}</span>
            <kbd class="hidden rounded bg-canvas/70 px-1 font-mono text-[9.5px] text-text-muted sm:inline">
              ⌘Z
            </kbd>
          </button>

          <button
            type="button"
            onclick={() => onUndo(toast.jobId)}
            title={i18n.m.skipToast.closeTitle}
            aria-label={i18n.m.skipToast.closeAria}
            class="skip-toast__close inline-flex h-7 w-7 items-center justify-center rounded-control text-text-muted transition-colors hover:bg-rose-500/15 hover:text-rose-700 dark:hover:text-rose-300 cursor-pointer"
          >
            <X class="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div class="skip-toast__reasons flex flex-wrap items-center gap-1.5 border-t border-border-subtle/70 pt-2">
        <span class="text-[11px] text-text-muted">
          {toast.context === 'post-apply' ? i18n.m.skipToast.reasonPost : i18n.m.skipToast.reasonPre}
        </span>
        {#each availableReasons as reason (reason)}
          <button
            type="button"
            onclick={() => onSelectReason(toast.jobId, reason)}
            aria-pressed={toast.selectedReason === reason}
            class="skip-toast__reason-chip {toast.selectedReason === reason ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' : reason === 'toxic' || reason === 'gambling_scam' ? 'border-rose-500/30 bg-rose-500/8 text-rose-700 dark:text-rose-300 hover:border-rose-400 hover:bg-rose-500/15' : 'border-border-subtle bg-canvas/70 text-secondary hover:border-border-strong hover:text-primary'} inline-flex h-6 items-center gap-1 rounded-full border px-2.5 text-[11px] font-medium transition-colors cursor-pointer"
          >
            {#if toast.selectedReason === reason}
              <Check class="h-3 w-3" />
            {/if}
            <span>{i18n.m.skipToast.reasons[reason]}</span>
          </button>
        {/each}
      </div>

      {#if showCompanyMutePrompt || suggestedShield || toast.shieldEnabled}
        <div class="flex flex-wrap items-center justify-between gap-2 rounded-control border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-[11px]">
          <span class="text-rose-800 dark:text-rose-200">
            {#if toast.shieldEnabled}
              {i18n.m.skipToast.shieldEnabledBanner}
            {:else if toast.companyMuted}
              {i18n.m.skipToast.companyMutedPrefix} <strong>{toast.company}</strong> {i18n.m.skipToast.companyMutedSuffix}
            {:else if showCompanyMutePrompt}
              {i18n.m.skipToast.promptMuteOrShieldPrefix} <strong>{toast.company}</strong> {i18n.m.skipToast.promptMuteOrShieldSuffix}
            {:else if suggestedShield}
              {i18n.m.skipToast.promptShieldOnly}
            {/if}
          </span>

          <div class="flex flex-wrap items-center gap-1.5">
            {#if showCompanyMutePrompt && !toast.companyMuted && onMuteCompany}
              <button
                type="button"
                onclick={() => onMuteCompany(toast.company)}
                class="inline-flex h-6 shrink-0 items-center gap-1 rounded-control border border-rose-500/45 bg-rose-500/18 px-2 text-[10.5px] font-medium text-rose-900 dark:border-rose-400/50 dark:bg-rose-500/20 dark:text-rose-100 hover:bg-rose-500/30 cursor-pointer"
              >
                <EyeOff class="h-3 w-3" />
                <span>{i18n.fmt(i18n.m.skipToast.muteCompanyBtn, { company: toast.company })}</span>
              </button>
            {/if}

            {#if suggestedShield && !toast.shieldEnabled && onEnableShield}
              <button
                type="button"
                onclick={() => onEnableShield(suggestedShield.key)}
                class="inline-flex h-6 shrink-0 items-center gap-1 rounded-control border border-amber-500/45 bg-amber-500/18 px-2 text-[10.5px] font-medium text-amber-900 dark:border-amber-400/50 dark:bg-amber-500/20 dark:text-amber-100 hover:bg-amber-500/30 cursor-pointer"
              >
                <ShieldAlert class="h-3 w-3" />
                <span>{suggestedShield.label}</span>
              </button>
            {/if}
          </div>
        </div>
      {/if}
    </div>

    {#key toast.token}
      <div class="skip-toast__progress-track h-0.5 w-full bg-border-subtle/60">
        <div
          class="skip-toast__progress-bar h-full bg-accent/80 {paused ? 'skip-toast__progress-bar--paused' : ''}"
          style="animation-duration: {toast.durationMs}ms"
        ></div>
      </div>
    {/key}
  </div>
{/if}

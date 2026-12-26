<script lang="ts">
  import { Compass, Keyboard, Sparkles, X } from 'lucide-svelte';
  import { useI18n } from '$lib/i18n';

  interface Props {
    open: boolean;
    onClose: () => void;
    onStartTour?: () => void;
    onShowChecklist?: () => void;
  }

  let { open, onClose, onStartTour, onShowChecklist }: Props = $props();
  const i18n = useI18n();

  const shortcuts = $derived<ReadonlyArray<{ keys: string; label: string }>>([
    { keys: 'J / ↓', label: i18n.m.shortcuts.nextJob },
    { keys: 'K / ↑', label: i18n.m.shortcuts.prevJob },
    { keys: 'Enter', label: i18n.m.shortcuts.openDetails },
    { keys: 'S', label: i18n.m.shortcuts.toggleSave },
    { keys: 'A', label: i18n.m.shortcuts.toggleApplied },
    { keys: 'X / H', label: i18n.m.shortcuts.toggleSkip },
    { keys: '⌘Z / Ctrl+Z', label: i18n.m.shortcuts.undoSkip },
    { keys: '[ / ]', label: i18n.m.shortcuts.prevNextPage },
    { keys: '/', label: i18n.m.shortcuts.focusSearch },
    { keys: 'Esc', label: i18n.m.shortcuts.escapeAction },
    { keys: '?', label: i18n.m.shortcuts.toggleHelp }
  ]);
</script>

{#if open}
  <div class="shortcuts-modal fixed inset-0 z-50 flex items-center justify-center p-4">
    <button
      type="button"
      aria-label={i18n.m.shortcuts.closeBackdropAria}
      onclick={onClose}
      class="shortcuts-modal__backdrop fixed inset-0 bg-black/65 backdrop-blur-[2px] cursor-pointer"
    ></button>

    <div
      role="dialog"
      tabindex="-1"
      aria-modal="true"
      aria-label={i18n.m.shortcuts.title}
      class="shortcuts-modal__dialog relative z-10 w-full max-w-md rounded-card border border-border-subtle bg-surface p-5 shadow-2xl"
    >
      <div class="shortcuts-modal__header flex items-center justify-between border-b border-border-subtle pb-3">
        <div class="flex items-center gap-2">
          <Keyboard class="h-4 w-4 text-accent" />
          <h2 class="text-sm font-semibold text-primary">{i18n.m.shortcuts.title}</h2>
        </div>
        <button
          type="button"
          onclick={onClose}
          aria-label={i18n.m.common.close}
          class="inline-flex h-7 w-7 items-center justify-center rounded-control text-secondary hover:bg-surface-hover hover:text-primary cursor-pointer"
        >
          <X class="h-4 w-4" />
        </button>
      </div>

      <ul class="shortcuts-modal__list mt-3 space-y-2">
        {#each shortcuts as item}
          <li class="shortcuts-modal__item flex items-center justify-between text-xs">
            <span class="text-secondary">{item.label}</span>
            <kbd class="rounded-md border border-border-strong bg-canvas px-2 py-0.5 font-mono text-[11px] text-primary">
              {item.keys}
            </kbd>
          </li>
        {/each}
      </ul>

      {#if onStartTour || onShowChecklist}
        <div class="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle pt-3">
          <span class="text-[11px] font-medium text-text-muted">
            {i18n.m.onboarding.helpSectionLabel}
          </span>
          <div class="flex items-center gap-1.5">
            {#if onShowChecklist}
              <button
                type="button"
                onclick={() => {
                  onClose();
                  onShowChecklist();
                }}
                class="inline-flex h-7 items-center gap-1.5 rounded-control border border-border-subtle bg-canvas px-2.5 text-[11px] font-medium text-secondary transition-colors hover:border-border-strong hover:text-primary cursor-pointer"
              >
                <Sparkles class="h-3 w-3 text-accent" />
                <span>{i18n.m.onboarding.showChecklistBtn}</span>
              </button>
            {/if}
            {#if onStartTour}
              <button
                type="button"
                onclick={() => {
                  onClose();
                  onStartTour();
                }}
                class="inline-flex h-7 items-center gap-1.5 rounded-control border border-accent/40 bg-accent/12 px-2.5 text-[11px] font-medium text-accent transition-colors hover:bg-accent/20 cursor-pointer"
              >
                <Compass class="h-3 w-3" />
                <span>{i18n.m.onboarding.startTourBtn}</span>
              </button>
            {/if}
          </div>
        </div>
      {/if}
    </div>
  </div>
{/if}

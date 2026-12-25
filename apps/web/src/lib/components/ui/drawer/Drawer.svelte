<script lang="ts">
  import { X } from 'lucide-svelte';
  import type { Snippet } from 'svelte';
  import { useI18n } from '$lib/i18n';

  interface Props {
    open: boolean;
    title: string;
    subtitle?: string;
    size?: 'md' | 'lg';
    onClose: () => void;
    children: Snippet;
    footer?: Snippet;
  }

  let { open, title, subtitle, size = 'md', onClose, children, footer }: Props = $props();
  const i18n = useI18n();

  const sizeClass = $derived(size === 'lg' ? 'max-w-xl' : 'max-w-lg');

  const uid = $props.id();
  let panelEl = $state<HTMLDivElement | null>(null);

  $effect(() => {
    if (!open) return;

    const previouslyFocused = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    queueMicrotask(() => {
      panelEl?.focus();
    });

    return () => {
      document.body.style.overflow = prevOverflow;
      previouslyFocused?.focus?.();
    };
  });

  function handleKeydown(event: KeyboardEvent) {
    if (event.key === 'Escape' && open) {
      onClose();
    }
  }
</script>

<svelte:window onkeydown={handleKeydown} />

{#if open}
  <div class="ui-drawer fixed inset-0 z-50 flex justify-end">
    <button
      type="button"
      tabindex="-1"
      aria-label={i18n.m.ui.closePanel}
      class="ui-drawer__backdrop fixed inset-0 bg-black/60 backdrop-blur-[2px] cursor-pointer"
      onclick={onClose}
    ></button>

    <div
      bind:this={panelEl}
      tabindex="-1"
      role="dialog"
      aria-modal="true"
      aria-labelledby="{uid}-title"
      aria-describedby={subtitle ? `${uid}-subtitle` : undefined}
      class="ui-drawer__panel ui-drawer__panel--{size} relative z-10 flex h-full w-full {sizeClass} flex-col border-l border-border-subtle bg-surface shadow-2xl focus:outline-none"
    >
      <header class="ui-drawer__header flex shrink-0 items-start justify-between gap-4 border-b border-border-subtle px-5 py-4">
        <div class="ui-drawer__title-group min-w-0">
          <h2 id="{uid}-title" class="ui-drawer__title truncate text-base font-semibold text-primary">
            {title}
          </h2>
          {#if subtitle}
            <p id="{uid}-subtitle" class="ui-drawer__subtitle mt-0.5 truncate text-xs text-secondary">
              {subtitle}
            </p>
          {/if}
        </div>
        <button
          type="button"
          onclick={onClose}
          aria-label={i18n.m.common.close}
          class="ui-drawer__close inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-control text-secondary hover:bg-surface-hover hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 cursor-pointer"
        >
          <X class="ui-drawer__close-icon h-4 w-4" />
        </button>
      </header>

      <div class="ui-drawer__body flex-1 overflow-y-auto px-5 py-4">
        {@render children()}
      </div>

      {#if footer}
        <footer class="ui-drawer__footer shrink-0 border-t border-border-subtle bg-surface px-5 py-3.5">
          {@render footer()}
        </footer>
      {/if}
    </div>
  </div>
{/if}

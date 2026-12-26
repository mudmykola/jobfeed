<script lang="ts">
  import { invalidateAll } from '$app/navigation';
  import type { WorkspaceSummary } from '@jobfeed/shared';
  import {
    Check,
    Cloud,
    Copy,
    Eye,
    EyeOff,
    KeyRound,
    Link2,
    LogOut,
    Smartphone
  } from 'lucide-svelte';
  import Button from '$lib/components/ui/button/Button.svelte';
  import Input from '$lib/components/ui/input/Input.svelte';
  import { useI18n } from '$lib/i18n';
  import { trackEvent } from '$lib/analytics/amplitude';

  interface Props {
    workspace: WorkspaceSummary | null;
    onWorkspaceChanged?: () => void;
  }

  let { workspace, onWorkspaceChanged }: Props = $props();
  const i18n = useI18n();

  let revealKey = $state(false);
  let copiedKind = $state<'key' | 'link' | null>(null);
  let linkKeyInput = $state('');
  let busyAction = $state<'create' | 'attach' | 'disconnect' | null>(null);
  let feedback = $state<{ tone: 'success' | 'error'; message: string } | null>(null);

  const maskedKey = $derived.by(() => {
    if (!workspace) return '';
    const parts = workspace.syncKey.split('-');
    if (parts.length !== 4) return 'JF-••••-••••-••••';
    return `${parts[0]}-••••-••••-${parts[3]}`;
  });

  async function copyText(text: string, kind: 'key' | 'link') {
    try {
      await navigator.clipboard.writeText(text);
      copiedKind = kind;
      setTimeout(() => {
        if (copiedKind === kind) copiedKind = null;
      }, 2000);
    } catch {
      feedback = { tone: 'error', message: i18n.m.profile.sync.errCopy };
    }
  }

  function handleCopyKey() {
    if (!workspace) return;
    trackEvent('workspace_synced', { method: 'key_copy' });
    void copyText(workspace.syncKey, 'key');
  }

  function handleCopyMagicLink() {
    if (!workspace || typeof window === 'undefined') return;
    trackEvent('workspace_synced', { method: 'magic_link_copy' });
    const magicUrl = `${window.location.origin}/?syncKey=${encodeURIComponent(workspace.syncKey)}`;
    void copyText(magicUrl, 'link');
  }

  async function handleCreateWorkspace() {
    busyAction = 'create';
    feedback = null;
    try {
      const res = await fetch('/api/workspace', { method: 'POST' });
      if (!res.ok) {
        feedback = { tone: 'error', message: i18n.m.profile.sync.errCreate };
        return;
      }
      await invalidateAll();
      trackEvent('workspace_synced', { method: 'create' });
      feedback = {
        tone: 'success',
        message: i18n.m.profile.sync.okCreate
      };
      onWorkspaceChanged?.();
    } finally {
      busyAction = null;
    }
  }

  async function handleAttachWorkspace() {
    const cleaned = linkKeyInput.trim();
    if (!cleaned) return;
    busyAction = 'attach';
    feedback = null;
    try {
      const res = await fetch('/api/workspace', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ syncKey: cleaned })
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => null)) as { message?: string } | null;
        feedback = {
          tone: 'error',
          message: err?.message ?? i18n.m.profile.sync.errAttachNotFound
        };
        return;
      }
      linkKeyInput = '';
      await invalidateAll();
      trackEvent('workspace_synced', { method: 'attach' });
      feedback = {
        tone: 'success',
        message: i18n.m.profile.sync.okAttach
      };
      onWorkspaceChanged?.();
    } finally {
      busyAction = null;
    }
  }

  async function handleDisconnect() {
    busyAction = 'disconnect';
    feedback = null;
    try {
      await fetch('/api/workspace', { method: 'DELETE' });
      revealKey = false;
      await invalidateAll();
      trackEvent('workspace_synced', { method: 'disconnect' });
      feedback = {
        tone: 'success',
        message: i18n.m.profile.sync.okDisconnect
      };
      onWorkspaceChanged?.();
    } finally {
      busyAction = null;
    }
  }
</script>

<div class="workspace-sync space-y-4">
  {#if feedback}
    <div
      role="status"
      class="rounded-control border px-3 py-2 text-xs {feedback.tone === 'success'
        ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
        : 'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300'}"
    >
      {feedback.message}
    </div>
  {/if}

  {#if workspace}
    <div class="workspace-sync__status rounded-card border border-emerald-500/35 bg-emerald-500/8 p-3 space-y-2.5">
      <div class="flex items-center justify-between gap-2">
        <div class="flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
          <Cloud class="h-4 w-4 shrink-0" />
          <span>{i18n.m.profile.sync.statusTitle}</span>
        </div>
        <span class="rounded bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[10px] text-emerald-700 dark:text-emerald-200">
          {i18n.m.profile.sync.noPasswordBadge}
        </span>
      </div>

      <p class="text-[11px] leading-relaxed text-secondary">
        {i18n.m.profile.sync.statusDesc}
      </p>

      <div class="grid grid-cols-3 gap-2 pt-0.5">
        <div class="rounded-control border border-border-subtle/70 bg-canvas/80 px-2.5 py-1.5 text-center">
          <div class="font-mono text-sm font-semibold tabular-nums text-primary">
            {workspace.trackerCount}
          </div>
          <div class="text-[10px] text-text-muted">{i18n.m.profile.sync.inTracker}</div>
        </div>
        <div class="rounded-control border border-border-subtle/70 bg-canvas/80 px-2.5 py-1.5 text-center">
          <div class="font-mono text-sm font-semibold tabular-nums text-primary">
            {workspace.skippedCount}
          </div>
          <div class="text-[10px] text-text-muted">{i18n.m.profile.sync.skips}</div>
        </div>
        <div class="rounded-control border border-border-subtle/70 bg-canvas/80 px-2.5 py-1.5 text-center">
          <div class="font-mono text-sm font-semibold tabular-nums text-primary">
            {workspace.notesCount}
          </div>
          <div class="text-[10px] text-text-muted">{i18n.m.profile.sync.notes}</div>
        </div>
      </div>
    </div>

    <div class="workspace-sync__key-box space-y-2 rounded-card border border-border-subtle bg-canvas/70 p-3">
      <div class="flex items-center justify-between gap-2">
        <span class="flex items-center gap-1.5 text-xs font-medium text-primary">
          <KeyRound class="h-3.5 w-3.5 text-accent" />
          <span>{i18n.m.profile.sync.keyTitle}</span>
        </span>
        <button
          type="button"
          onclick={() => (revealKey = !revealKey)}
          class="inline-flex items-center gap-1 text-[11px] text-secondary hover:text-primary cursor-pointer"
        >
          {#if revealKey}
            <EyeOff class="h-3 w-3" />
            <span>{i18n.m.profile.sync.hide}</span>
          {:else}
            <Eye class="h-3 w-3" />
            <span>{i18n.m.profile.sync.show}</span>
          {/if}
        </button>
      </div>

      <div class="flex items-center gap-2" data-clarity-mask="true">
        <code class="flex-1 rounded-control border border-border-subtle bg-surface px-2.5 py-1.5 font-mono text-xs tracking-wider text-primary select-all">
          {revealKey ? workspace.syncKey : maskedKey}
        </code>
        <Button variant="secondary" size="sm" onclick={handleCopyKey}>
          {#if copiedKind === 'key'}
            <Check class="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>{i18n.m.profile.sync.copied}</span>
          {:else}
            <Copy class="h-3.5 w-3.5" />
            <span>{i18n.m.profile.sync.copyKey}</span>
          {/if}
        </Button>
      </div>

      <div class="pt-1">
        <button
          type="button"
          onclick={handleCopyMagicLink}
          class="inline-flex w-full items-center justify-center gap-1.5 rounded-control border border-accent/40 bg-accent/12 px-3 py-1.5 text-xs font-medium text-accent transition-colors hover:bg-accent/20 cursor-pointer"
        >
          {#if copiedKind === 'link'}
            <Check class="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
            <span class="text-emerald-700 dark:text-emerald-300">{i18n.m.profile.sync.magicLinkCopied}</span>
          {:else}
            <Smartphone class="h-3.5 w-3.5" />
            <span>{i18n.m.profile.sync.magicLinkBtn}</span>
          {/if}
        </button>
        <p class="mt-1.5 text-[10.5px] leading-snug text-text-muted">
          {i18n.m.profile.sync.magicLinkHint}
        </p>
      </div>
    </div>
  {:else}
    <div class="workspace-sync__empty space-y-3 rounded-card border border-border-subtle bg-canvas/70 p-3.5">
      <div class="flex items-center gap-2 text-xs font-semibold text-primary">
        <Cloud class="h-4 w-4 text-accent" />
        <span>{i18n.m.profile.sync.emptyTitle}</span>
      </div>
      <p class="text-[11.5px] leading-relaxed text-secondary">
        {i18n.m.profile.sync.emptyDesc}
      </p>
      <Button
        variant="primary"
        size="sm"
        disabled={busyAction !== null}
        onclick={handleCreateWorkspace}
      >
        <KeyRound class="h-3.5 w-3.5" />
        <span>{busyAction === 'create' ? i18n.m.profile.sync.creating : i18n.m.profile.sync.createBtn}</span>
      </Button>
    </div>
  {/if}

  <div class="workspace-sync__attach space-y-2 border-t border-border-subtle pt-4">
    <label for="workspace-sync-key-input" class="flex items-center gap-1.5 text-xs font-medium text-primary">
      <Link2 class="h-3.5 w-3.5 text-secondary" />
      <span>{workspace ? i18n.m.profile.sync.attachTitleSwitch : i18n.m.profile.sync.attachTitleExisting}</span>
    </label>
    <div class="flex items-center gap-2" data-clarity-mask="true">
      <Input
        id="workspace-sync-key-input"
        bind:value={linkKeyInput}
        placeholder="JF-XXXX-XXXX-XXXX"
        class="h-8 flex-1 font-mono text-xs uppercase"
      />
      <Button
        variant="secondary"
        size="sm"
        disabled={!linkKeyInput.trim() || busyAction !== null}
        onclick={handleAttachWorkspace}
      >
        {busyAction === 'attach' ? i18n.m.profile.sync.searching : i18n.m.profile.sync.connectBtn}
      </Button>
    </div>
  </div>

  {#if workspace}
    <div class="border-t border-border-subtle pt-3">
      <button
        type="button"
        disabled={busyAction !== null}
        onclick={handleDisconnect}
        class="inline-flex items-center gap-1.5 text-[11px] text-text-muted transition-colors hover:text-rose-600 dark:hover:text-rose-300 cursor-pointer disabled:opacity-50"
      >
        <LogOut class="h-3 w-3" />
        <span>{i18n.m.profile.sync.disconnectBtn}</span>
      </button>
    </div>
  {/if}
</div>

<script lang="ts">
  interface Props {
    active: boolean;
  }

  let { active }: Props = $props();

  let progress = $state(0);
  let visible = $state(false);
  let trickleTimer: ReturnType<typeof setInterval> | null = null;
  let hideTimer: ReturnType<typeof setTimeout> | null = null;

  function clearTimers() {
    if (trickleTimer !== null) {
      clearInterval(trickleTimer);
      trickleTimer = null;
    }
    if (hideTimer !== null) {
      clearTimeout(hideTimer);
      hideTimer = null;
    }
  }

  $effect(() => {
    if (active) {
      clearTimers();
      visible = true;
      progress = 18;
      requestAnimationFrame(() => {
        if (active) progress = 54;
      });
      trickleTimer = setInterval(() => {
        if (progress < 92) {
          const step = Math.max(1.2, (92 - progress) * 0.16);
          progress = Math.min(92, progress + step);
        }
      }, 160);
    } else if (visible) {
      clearTimers();
      progress = 100;
      hideTimer = setTimeout(() => {
        visible = false;
        progress = 0;
        hideTimer = null;
      }, 240);
    }
  });

  $effect(() => {
    return () => clearTimers();
  });
</script>

{#if visible}
  <div
    class="route-progress pointer-events-none absolute inset-x-0 bottom-0 z-40 h-[2px] overflow-hidden"
    aria-hidden="true"
  >
    <div
      class="route-progress__bar relative h-full transition-[width,opacity] duration-200 ease-out"
      style="width: {progress}%; opacity: {progress >= 100 ? 0 : 1}"
    >
      <span class="route-progress__spark"></span>
    </div>
  </div>
{/if}

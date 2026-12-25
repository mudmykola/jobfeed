/**
 * Anti-flicker reactive loader (Linear / Vercel pattern):
 * - Не показує скелетон, якщо запит завершився швидше за `delayMs` (120ms).
 * - Якщо скелетон вже з’явився, тримає його мінімум `minDisplayMs` (200ms), щоб не було миготіння.
 */
export function createDelayedLoading(
  getSourceLoading: () => boolean,
  options: { delayMs?: number; minDisplayMs?: number } = {}
) {
  const delayMs = options.delayMs ?? 120;
  const minDisplayMs = options.minDisplayMs ?? 200;

  let visible = $state(false);
  let shownAt = 0;
  let showTimer: ReturnType<typeof setTimeout> | null = null;
  let hideTimer: ReturnType<typeof setTimeout> | null = null;

  function clearTimers() {
    if (showTimer !== null) {
      clearTimeout(showTimer);
      showTimer = null;
    }
    if (hideTimer !== null) {
      clearTimeout(hideTimer);
      hideTimer = null;
    }
  }

  $effect(() => {
    const active = getSourceLoading();

    if (active) {
      if (hideTimer !== null) {
        clearTimeout(hideTimer);
        hideTimer = null;
      }
      if (!visible && showTimer === null) {
        showTimer = setTimeout(() => {
          showTimer = null;
          shownAt = Date.now();
          visible = true;
        }, delayMs);
      }
    } else {
      if (showTimer !== null) {
        clearTimeout(showTimer);
        showTimer = null;
      }
      if (visible && hideTimer === null) {
        const elapsed = Date.now() - shownAt;
        const remaining = Math.max(0, minDisplayMs - elapsed);
        if (remaining === 0) {
          visible = false;
        } else {
          hideTimer = setTimeout(() => {
            hideTimer = null;
            visible = false;
          }, remaining);
        }
      }
    }
  });

  $effect(() => {
    return () => {
      clearTimers();
    };
  });

  return {
    get visible() {
      return visible;
    }
  };
}

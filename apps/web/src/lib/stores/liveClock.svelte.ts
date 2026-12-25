let currentNowMs = $state(Date.now());
let subscribers = 0;
let intervalId: ReturnType<typeof setInterval> | null = null;

function startIfNeeded() {
  if (typeof window === 'undefined') return;
  subscribers += 1;
  if (intervalId === null) {
    currentNowMs = Date.now();
    intervalId = setInterval(() => {
      currentNowMs = Date.now();
    }, 60_000);
  }
}

function stopIfUnused() {
  subscribers = Math.max(0, subscribers - 1);
  if (subscribers === 0 && intervalId !== null) {
    clearInterval(intervalId);
    intervalId = null;
  }
}

/**
 * Єдиний спільний реактивний годинник (тік кожні 60с) для всіх карток у стрічці й трекері.
 * Уникає створення десятків окремих setInterval на кожну картку.
 */
export function useLiveClock() {
  $effect(() => {
    startIfNeeded();
    return () => stopIfUnused();
  });

  return {
    get nowMs() {
      return currentNowMs;
    }
  };
}

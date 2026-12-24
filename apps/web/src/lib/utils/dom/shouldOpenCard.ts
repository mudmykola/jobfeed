const INTERACTIVE_SELECTOR =
  'a, button, select, input, textarea, label, [role="button"], [data-no-card-open]';

/**
 * Повертає true, якщо клік по картці має відкрити панель деталей:
 * ігнорує вкладені інтерактивні елементи, модифікатори клавіш та виділення тексту.
 */
export function shouldOpenCardFromClick(event: MouseEvent): boolean {
  if (event.defaultPrevented) return false;
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
    return false;
  }

  const target = event.target as HTMLElement | null;
  if (target?.closest(INTERACTIVE_SELECTOR)) {
    return false;
  }

  const selection = window.getSelection?.()?.toString().trim();
  if (selection && selection.length > 0) {
    return false;
  }

  return true;
}

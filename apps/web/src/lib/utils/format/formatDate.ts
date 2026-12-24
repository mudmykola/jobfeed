export function formatRelativeDate(dateInput: Date | string | number | null | undefined): string {
  if (!dateInput) return '—';
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(date.getTime())) return '—';

  const diffMs = Date.now() - date.getTime();
  const diffMin = Math.max(0, Math.floor(diffMs / 60_000));

  if (diffMin < 1) return 'щойно';
  if (diffMin < 60) return `${diffMin} хв тому`;

  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours} год тому`;

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'вчора';
  if (diffDays < 7) return `${diffDays} дн тому`;

  return new Intl.DateTimeFormat('uk-UA', {
    day: '2-digit',
    month: 'short'
  }).format(date);
}

export function formatShortTime(dateInput: Date | string | number | null | undefined): string {
  if (!dateInput) return 'Ніколи';
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(date.getTime())) return 'Ніколи';

  return new Intl.DateTimeFormat('uk-UA', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  }).format(date);
}

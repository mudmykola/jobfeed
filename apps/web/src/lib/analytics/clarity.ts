type ClarityFn = ((...args: unknown[]) => void) & { q?: unknown[][] };

interface WindowWithClarity extends Window {
  clarity?: ClarityFn;
}

export interface ClarityTags {
  locale?: 'uk' | 'en';
  theme?: 'dark' | 'light';
  has_profile?: boolean;
  route?: string;
}

const CLARITY_ID_RE = /^[a-z0-9]{6,24}$/i;

let bootedProjectId: string | null = null;
let scriptScheduled = false;

export function isValidClarityProjectId(raw: string | null | undefined): raw is string {
  if (!raw) return false;
  return CLARITY_ID_RE.test(raw.trim());
}

function isLocalDevelopmentHost(): boolean {
  if (typeof window === 'undefined') return true;
  const host = window.location.hostname;
  return host === 'localhost' || host === '127.0.0.1' || host.endsWith('.local');
}

function ensureClarityStub(): ClarityFn | null {
  if (typeof window === 'undefined') return null;
  const win = window as WindowWithClarity;
  if (!win.clarity) {
    const stub: ClarityFn = (...args: unknown[]) => {
      stub.q = stub.q ?? [];
      stub.q.push(args);
    };
    win.clarity = stub;
  }
  return win.clarity;
}

function injectClarityScript(projectId: string) {
  if (typeof document === 'undefined') return;
  const src = `https://www.clarity.ms/tag/${encodeURIComponent(projectId)}`;
  if (document.querySelector(`script[src="${src}"]`)) return;

  const script = document.createElement('script');
  script.async = true;
  script.src = src;
  const firstScript = document.getElementsByTagName('script')[0];
  if (firstScript?.parentNode) {
    firstScript.parentNode.insertBefore(script, firstScript);
  } else {
    document.head.appendChild(script);
  }
}

export function setClarityUser(userId: string | null | undefined) {
  if (!bootedProjectId || !userId || typeof window === 'undefined') return;
  const clarity = ensureClarityStub();
  clarity?.('identify', userId);
}

export function setClarityTags(tags: ClarityTags) {
  if (!bootedProjectId || typeof window === 'undefined') return;
  const clarity = ensureClarityStub();
  if (!clarity) return;

  if (tags.locale) clarity('set', 'locale', tags.locale);
  if (tags.theme) clarity('set', 'theme', tags.theme);
  if (typeof tags.has_profile === 'boolean') {
    clarity('set', 'has_profile', tags.has_profile ? 'yes' : 'no');
  }
  if (tags.route) clarity('set', 'route', tags.route);
}

export function initClarity(options: {
  projectId: string | null | undefined;
  userId?: string | null;
  tags?: ClarityTags;
}) {
  if (typeof window === 'undefined' || isLocalDevelopmentHost()) return;
  if (!isValidClarityProjectId(options.projectId)) return;

  const cleanId = options.projectId.trim();
  bootedProjectId = cleanId;

  // Створюємо буферну чергу одразу, щоб теги й identify не загубилися до завантаження clarity.js
  ensureClarityStub();

  if (options.userId) {
    setClarityUser(options.userId);
  }
  if (options.tags) {
    setClarityTags(options.tags);
  }

  if (scriptScheduled) return;
  scriptScheduled = true;

  // Лінива інжекція в idle-вікні: 0ms впливу на FCP / LCP / TBT
  if (typeof window.requestIdleCallback === 'function') {
    window.requestIdleCallback(() => {
      injectClarityScript(cleanId);
    }, { timeout: 2500 });
  } else {
    window.setTimeout(() => {
      injectClarityScript(cleanId);
    }, 900);
  }
}

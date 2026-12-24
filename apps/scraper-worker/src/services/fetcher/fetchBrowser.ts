import type { BrowserWorker } from '@cloudflare/puppeteer';
import puppeteer from '@cloudflare/puppeteer';
import { HttpFetchError } from './fetchHtml.ts';

export interface FetchBrowserOptions {
  waitUntil?: 'load' | 'domcontentloaded' | 'networkidle0' | 'networkidle2';
  timeoutMs?: number;
}

/**
 * Завантажує сторінку або RSS через Cloudflare Browser Rendering (`env.BROWSER`).
 * Кидає HttpFetchError при 4xx/5xx або антибот-захисті (без спроб обходу).
 */
export async function fetchBrowser(
  browserBinding: BrowserWorker | undefined,
  url: string,
  options: FetchBrowserOptions = {}
): Promise<string> {
  if (!browserBinding) {
    throw new Error('BROWSER binding is not configured in wrangler.toml');
  }

  const browser = await puppeteer.launch(browserBinding);
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 900 });
    const response = await page.goto(url, {
      waitUntil: options.waitUntil ?? 'domcontentloaded',
      timeout: options.timeoutMs ?? 25_000
    });

    if (!response) {
      throw new Error(`No response while loading ${url} via Browser Rendering`);
    }

    const status = response.status();
    const headers = response.headers();
    const cfMitigated = headers['cf-mitigated'];

    if (cfMitigated || status >= 400) {
      const detail = [headers['server'], cfMitigated].filter(Boolean).join(', ') || undefined;
      throw new HttpFetchError(status, url, detail);
    }

    const contentType = (headers['content-type'] ?? '').toLowerCase();
    if (contentType.includes('xml') || contentType.includes('rss')) {
      return await response.text();
    }

    return await page.content();
  } finally {
    await browser.close();
  }
}

import os from 'node:os';
import adapter from '@sveltejs/adapter-cloudflare';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

function supportsWorkerdLocally() {
  if (process.platform !== 'darwin') return true;
  const [major = 0, minor = 0] = os.release().split('.').map(Number);
  // macOS 13.5+ відповідає Darwin 22.6+
  return major > 22 || (major === 22 && minor >= 6);
}

const cloudflareAdapter = adapter({
  platformProxy: {
    configPath: 'wrangler.toml',
    persist: {
      path: '../../.wrangler/state'
    }
  }
});

if (!supportsWorkerdLocally()) {
  delete cloudflareAdapter.emulate;
}

/** @type {import('@sveltejs/kit').Config} */
const config = {
  preprocess: vitePreprocess(),
  kit: {
    adapter: cloudflareAdapter
  }
};

export default config;

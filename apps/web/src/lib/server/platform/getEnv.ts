import { error } from '@sveltejs/kit';

export function getEnv(platform: App.Platform | undefined): App.Platform['env'] {
  if (!platform?.env?.DB) {
    throw error(
      500,
      'Cloudflare D1 біндинг (DB) недоступний. Перевірте wrangler.toml та локальну міграцію D1.'
    );
  }
  return platform.env;
}

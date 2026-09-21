import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';

/**
 * Drop `crossorigin` from the tags vite writes into index.html.
 *
 * Vite marks the entry script and the stylesheet `crossorigin` so that assets
 * served from a separate CDN origin report real errors instead of an opaque
 * "Script error". franker serves its assets from its own origin, so the
 * attribute buys nothing — and it costs: `crossorigin` turns a same-origin
 * fetch into a CORS one, and the whole app then depends on every cached
 * response for /assets/* carrying an Access-Control-Allow-Origin header.
 *
 * On 2026-09-21 one stopped. A `<script type="module" crossorigin>` fired
 * `error` and never ran, so `createRoot().render()` was never reached and
 * every page on franker.club was a blank grey rectangle — while the same
 * bundle ran fine from a dynamic import (no crossorigin), and a `fetch` with
 * `cache: 'no-store'` of the same url came back 200 with the header present.
 * A cached variant missing the header is enough to take the site down.
 *
 * Without the attribute the tags are ordinary same-origin loads and there is
 * no CORS check to fail. `public/_headers` also pins the header, so the
 * cached-variant case cannot come back.
 */
function noCrossorigin(): Plugin {
  return {
    name: 'franker-no-crossorigin',
    enforce: 'post',
    transformIndexHtml(html) {
      /* only our own assets — the gstatic preconnect is cross-origin for real
         and has to keep the attribute to be worth anything */
      return html.replace(/<(script|link)\b[^>]*>/g, (tag) =>
        tag.includes('/assets/') ? tag.replace(/\s+crossorigin(?==|\s|(?=>))/g, '') : tag,
      );
    },
  };
}

export default defineConfig({
  plugins: [react(), noCrossorigin()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
});

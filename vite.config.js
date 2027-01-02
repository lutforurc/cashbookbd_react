import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'path';

// Not `__dirname`: this package is "type": "module", and from Vite 5 the
// config is loaded as real ESM, where `__dirname` does not exist. Vite 4 only
// tolerated it by bundling the config to CJS first. `import.meta.dirname`
// needs Node 20.11+, which Vite 8 requires anyway.
const projectRoot = import.meta.dirname;

// The paths the API and its uploads answer on.
const API_PATHS = ['/api', '/sanctum', '/images', '/company_image', '/emp_image', '/user_profile', '/project_voucher', '/sale_document', '/site_media', '/uploads', '/storage'];

// `npm run dev:live` (owner, 31 Dec 2026): this local screen on the LIVE data of
// my.cashbookbd.com. The live API refuses a localhost page (CORS), so the dev
// server forwards those paths itself, as my.cashbookbd.com. `npm run dev` stays local.
// Another site: LIVE_API=https://ppd.cashbookbd.com npm run dev:live
const LIVE_API = process.env.LIVE_API || 'https://ppd.cashbookbd.com';

export default defineConfig(({ mode }) => ({
    plugins: [react(), tailwindcss()],
    // dev and dev:live each keep their own pre-bundled libraries. Shared, starting one
    // rebuilt the other's and its open page broke (no styles, "Outdated Optimize Dep").
    ...(mode === 'live' && { cacheDir: 'node_modules/.vite-live' }),
    optimizeDeps: {
        include: ['jquery'], // Ensure jQuery is pre-bundled
    },
    resolve: {
        alias: {
            'jsvectormap': path.resolve(projectRoot, 'node_modules/jsvectormap'),
        },
    },
    server: {
      sourcemapIgnoreList: () => true, // Ignore missing source maps
      // Local test of the one-install setup: API_PROXY=http://127.0.0.1:8099
      // sends the API and upload paths to that server with the browser's own
      // host (a.localhost), which is what picks the client's database.
      ...(process.env.API_PROXY && mode !== 'live' && {
        proxy: Object.fromEntries(API_PATHS.map((p) => [p, { target: process.env.API_PROXY, changeOrigin: false }])),
      }),
      ...(mode === 'live' && {
        proxy: Object.fromEntries(API_PATHS.map((p) => [p, { target: LIVE_API, changeOrigin: true, secure: true, cookieDomainRewrite: '' }])),
      }),
    }, 
    build: {
      chunkSizeWarningLimit: 1500,
        rollupOptions: {
          output: {
            // ⚠️ "-b2" renames every file once (owner, 31 Dec 2026). A deploy that
            // deleted files mid-upload left browsers and Cloudflare holding
            // nginx's index.html under script names (cached 4h, max-age=14400);
            // files whose content did not change kept those names, so those
            // machines stayed blank. New names are fetched fresh. Bump the token
            // only for the same reason.
            entryFileNames: 'assets/[name]-[hash]-b2.js',
            chunkFileNames: 'assets/[name]-[hash]-b2.js',
            assetFileNames: 'assets/[name]-[hash]-b2[extname]',
            manualChunks(id) {
              if (id.includes('node_modules')) {
                if (id.includes('react')) {
                  return 'react-vendors'; // Separate React-related libraries
                }
                if (id.includes('jquery')) {
                  return 'jquery'; // Separate jQuery
                }
                return 'vendor'; // All other vendor libraries
              }
            },
          },
        },
      },
}));

import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/**
 * The Android app's voucher papers: one script and one stylesheet, built from
 * src/paper-bundle/paperEntry.tsx and copied into the app's assets/paper/.
 *
 *   npx vite build --config vite.paper.config.ts
 *
 * Separate from vite.config.ts on purpose: the web build does not see this.
 */
export default defineConfig({
  plugins: [react(), tailwindcss()],
  define: {
    'process.env.NODE_ENV': JSON.stringify('production'),
    // No tenant host baked in: the app serves this page under the API's own
    // origin, so window.location.origin is the API, as in the one-install build.
    'import.meta.env.VITE_API_URL': JSON.stringify(''),
  },
  build: {
    // PAPER_OUT=<app>/app/src/main/assets/paper writes straight into the app.
    outDir: process.env.PAPER_OUT ?? 'dist-paper',
    // The app's folder also holds paper.html, so nothing is emptied, and the
    // web's public/ files are not copied in.
    emptyOutDir: false,
    copyPublicDir: false,
    cssCodeSplit: false,
    lib: {
      entry: 'src/paper-bundle/paperEntry.tsx',
      name: 'CashbookPaperBundle',
      formats: ['iife'],
      fileName: () => 'paper.js',
      cssFileName: 'paper',
    },
  },
});

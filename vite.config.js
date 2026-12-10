import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'path';

// Not `__dirname`: this package is "type": "module", and from Vite 5 the
// config is loaded as real ESM, where `__dirname` does not exist. Vite 4 only
// tolerated it by bundling the config to CJS first. `import.meta.dirname`
// needs Node 20.11+, which Vite 8 requires anyway.
const projectRoot = import.meta.dirname;

export default defineConfig({
    plugins: [react(), tailwindcss()],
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
      ...(process.env.API_PROXY && {
        proxy: Object.fromEntries(
          ['/api', '/sanctum', '/images', '/company_image', '/emp_image', '/user_profile', '/project_voucher', '/sale_document', '/site_media', '/uploads', '/storage']
            .map((p) => [p, { target: process.env.API_PROXY, changeOrigin: false }]),
        ),
      }),
    }, 
    build: {
      chunkSizeWarningLimit: 1500,
        rollupOptions: {
          output: {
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
});
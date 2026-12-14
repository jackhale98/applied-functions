import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

// Relative base so the build runs from any static host or sub-folder.
export default defineConfig({
  base: './',
  build: { target: 'es2022', sourcemap: true },
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: null, // registered manually in src/main.ts (skipped where SW is unavailable)
      manifest: {
        name: 'Applied Functions',
        short_name: 'Applied Fn',
        description: 'Interactive mathematical reference for engineers, organised around applications.',
        theme_color: '#0b4f8a',
        background_color: '#fcfcfa',
        display: 'standalone',
        start_url: './',
        icons: [{ src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }],
      },
      workbox: {
        // App shell, code-split widgets, fonts and every content chunk are precached for offline use.
        globPatterns: ['**/*.{js,css,html,svg,woff2,json}'],
        navigateFallback: 'index.html',
      },
    }),
  ],
  // some numerical checks (120 filter designs, fine scans) take several seconds on a slow CI runner
  test: { include: ['src/**/*.test.ts', 'scripts/**/*.test.ts'], environment: 'node', testTimeout: 60_000 },
});

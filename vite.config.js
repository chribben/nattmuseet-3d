import { defineConfig } from 'vite';

// Relative base so the build works from any sub-path (e.g. GitHub Pages).
export default defineConfig({
  base: './',
  // three.js alone is ~650 kB minified.
  build: { chunkSizeWarningLimit: 900 },
});

import { defineConfig } from 'vite';

// The game lives in client/ and builds to dist/, which the Cloudflare Worker serves as static assets
// (see server/wrangler.jsonc).
export default defineConfig({
  root: 'client',
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    target: 'es2020',
    // three.js gets its own file so players' browsers keep it cached between game releases.
    rollupOptions: { output: { manualChunks: { three: ['three'] } } },
    chunkSizeWarningLimit: 700,
  },
  server: { port: 5173 },
});

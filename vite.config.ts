import { readFileSync } from 'node:fs';
import { createServer, defineConfig, type Plugin } from 'vite';

/** Writes the ready-made worlds to dist/ready/, where the room server finds one to publish if the maker has no copy of it. */
const readyWorlds = (): Plugin => ({
  name: 'ready-worlds', apply: 'build',
  async generateBundle() {
    const s = await createServer({ configFile: false, root: 'client', server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
    try { const { READY, readyDoc } = await s.ssrLoadModule('/src/maker/worlds/index.ts'); for (const r of READY) this.emitFile({ type: 'asset', fileName: 'ready/' + r.k + '.json', source: JSON.stringify(await readyDoc(r.k)) }); } finally { await s.close(); }
  },
});

/** The version on the title screen is always the one in package.json. An open page compares it with the live one to know there's an update (verCheck in flow/flow.ts), so it can't be left behind. */
const version = (): Plugin => ({ name: 'version', transformIndexHtml: (html) => html.replace(/(<div id="ver">)[^<]*/, `$1v${JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')).version}`) });

// The game lives in client/ and builds to dist/, which the Cloudflare Worker serves as static assets
// (see server/wrangler.jsonc).
export default defineConfig({
  root: 'client',
  plugins: [readyWorlds(), version()],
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

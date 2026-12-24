import path from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
// « vite build --mode demo » : la démonstration, sans serveur, publiée sous /demo/.
const demo = (): Plugin => ({
  name: 'demo', enforce: 'pre',
  resolveId: (s, d) => s === './client' && d?.endsWith('/src/lib/api.ts') ? path.resolve('src/demo/client.ts') : null,
  transformIndexHtml: { order: 'pre', handler: (h) => h.replace('/src/main.tsx', '/src/demo/main.tsx').replace('<title>Jour J, tournois de hockey sur glace', '<meta name="robots" content="noindex">\n<title>Jour J, démonstration') },
})
// cssMinify coupé : le compresseur réécrit « font-stretch » dans « font », ce que les navigateurs refusent.
export default defineConfig(({ mode }) => mode === 'demo'
  ? { base: '/demo/', publicDir: false, plugins: [demo(), react()], build: { outDir: 'dist/demo', cssMinify: false, assetsInlineLimit: 1e8, chunkSizeWarningLimit: 3000, rolldownOptions: { output: { codeSplitting: false } } } }
  : { plugins: [react()], build: { cssMinify: false, chunkSizeWarningLimit: 700 } })

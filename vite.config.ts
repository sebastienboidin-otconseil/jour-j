import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
// cssMinify coupé : le compresseur réécrit « font-stretch » dans « font », ce que les navigateurs refusent.
export default defineConfig({ plugins: [react()], build: { cssMinify: false, chunkSizeWarningLimit: 700 } })

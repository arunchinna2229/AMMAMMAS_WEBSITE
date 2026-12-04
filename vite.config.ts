import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  base: process.env.VITE_BASE_PATH || '/',
  plugins: [react(), tailwindcss()],
  publicDir: 'public',
  build: {
    assetsInlineLimit: 0,
    rollupOptions: {
      output: { manualChunks: { animations: ['gsap'], icons: ['lucide-react'] } },
    },
  },
})

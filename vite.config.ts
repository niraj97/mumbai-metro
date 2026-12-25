import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  // Relative, so the site also works under a path, as on GitHub Pages.
  base: './',
  plugins: [react(), tailwindcss()],
  worker: { format: 'es' },
  // MapLibre is loaded lazily and is large on its own.
  build: { chunkSizeWarningLimit: 1200 },
})

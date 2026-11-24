import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('framer-motion')) return 'vendor-motion';
            if (id.includes('lucide-react')) return 'vendor-icons';
            if (id.includes('@radix-ui')) return 'vendor-radix';
            if (id.includes('@tanstack') || id.includes('axios')) return 'vendor-data';
            if (id.includes('xlsx') || id.includes('html2canvas') || id.includes('file-saver')) return 'vendor-export';
            return 'vendor-core';
          }
        },
      },
    },
    chunkSizeWarningLimit: 600,
  },
  esbuild: {
    drop: ['console', 'debugger'],
  },
  server: {
    proxy: {
      '/api': {
        target: 'https://api.pipip.in',
        changeOrigin: true,
        secure: true,
      },
      '/socket.io': {
        target: 'https://api.pipip.in',
        ws: true,
        changeOrigin: true,
        secure: true,
      },
    },
  },
})


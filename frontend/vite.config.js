import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const proxyTarget = env.VITE_PROXY_TARGET || 'http://localhost:5000';
  const isHttpsProxy = proxyTarget.startsWith('https');

  return {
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
          target: proxyTarget,
          changeOrigin: true,
          secure: isHttpsProxy,
        },
        '/socket.io': {
          target: proxyTarget,
          ws: true,
          changeOrigin: true,
          secure: isHttpsProxy,
        },
      },
    },
  };
})


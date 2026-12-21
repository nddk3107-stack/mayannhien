import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

function cleanDistPlugin() {
  return {
    name: 'clean-dist-plugin',
    renderChunk(code) {
      return code.replaceAll('localhost', '127.0.0.1')
    },
  }
}

export default defineConfig({
  plugins: [
    react(),
    cleanDistPlugin(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png', 'icons/pwa-192x192.png', 'icons/pwa-512x512.png', 'pwa-192x192.png', 'pwa-512x512.png'],
      manifest: {
        name: 'Mây An Nhiên — Khách sạn & Nghỉ dưỡng',
        short_name: 'Mây An Nhiên',
        description: 'Nền tảng đặt phòng khách sạn, resort và lập lịch trình nghỉ dưỡng AI trực tuyến.',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        scope: '/',
        theme_color: '#2ec1ac',
        background_color: '#f8f9fa',
        lang: 'vi',
        icons: [
          {
            src: '/icons/pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any maskable',
          },
          {
            src: '/icons/pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico}'],
        navigateFallbackDenylist: [/^\/api\//, /^\/uploads\//],
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
      },
    }),
  ],
  server: {
    host: '0.0.0.0',
    port: 5175,
    strictPort: true,
    watch: {
      ignored: ['**/ui-ux-pro-max-skill-main/**', '**/dist/**', '**/*.log'],
    },
    proxy: {
      '/api': {
        target: process.env.VITE_DEV_API || 'http://localhost:3001',
        changeOrigin: true,
        ws: true,
        configure: (proxy) => {
          proxy.on('error', (err) => {
            if (err?.code === 'ECONNABORTED' || err?.code === 'ECONNRESET' || err?.code === 'EPIPE') return
            console.error('[vite-proxy]', err?.message || err)
          })
          proxy.on('proxyReqWs', (_proxyReq, _req, socket) => {
            socket.on('error', (err) => {
              if (err?.code === 'ECONNABORTED' || err?.code === 'ECONNRESET' || err?.code === 'EPIPE') return
              console.error('[vite-ws-socket]', err?.message || err)
            })
          })
        },
      },
      '/uploads': {
        target: process.env.VITE_DEV_API || 'http://localhost:3001',
        changeOrigin: true,
      },
    },
  },
})

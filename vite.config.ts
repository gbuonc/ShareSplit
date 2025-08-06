import { defineConfig } from 'vite'
import type { ServerOptions } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa';
import path from 'path'
import fs from 'fs'

// https://vite.dev/config/
export default defineConfig(({ command }) => {
  const config = {
    plugins: [react(),
      VitePWA({
        registerType: 'autoUpdate',
        injectRegister: 'auto',
        workbox: {
          globPatterns: ['**/*.{js,ts,jsx,tsx,css,html,ico,png,svg,webp,json}'],
          cleanupOutdatedCaches: true,
        },
        devOptions: {
          enabled: true,
        },
      }),
    ],
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks: {
            'react-vendor': ['react', 'react-dom', 'react-router-dom'],
            'admin': [
              '@/components/admin/AdminDashboard',
              '@/components/admin/AdminLogin',
              '@/components/admin/RoomDetail',
            ],
            'query': ['@tanstack/react-query']
          }
        }
      },
      chunkSizeWarningLimit: 500
    },
    server: {
      headers: {
        'Service-Worker-Allowed': '/'
      }
    } as ServerOptions
  }

  // Only add HTTPS configuration in development mode
  if (command === 'serve') {
    try {
      config.server.https = {
        key: fs.readFileSync('./.cert/key.pem'),
        cert: fs.readFileSync('./.cert/cert.pem'),
      }
    } catch (err) {
      console.warn('SSL certificates not found. Run scripts/generate-cert.sh to enable HTTPS in development.', err)
    }
  }

  return config
})


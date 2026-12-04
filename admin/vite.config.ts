import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  return {
    plugins: [react()],
    server: {
      port: 5173,
      // In development, /api is proxied to the backend so the dashboard is same-origin.
      proxy: {
        '/api': { target: env.ADMIN_API_PROXY_TARGET ?? 'http://localhost:4000', changeOrigin: true },
      },
    },
  }
})

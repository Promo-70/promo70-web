import react from '@vitejs/plugin-react'
import { loadEnv } from 'vite'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '')
  const apiTarget = env.VITE_API_URL || 'https://promo70api.amoreno.online'

  return {
    plugins: [react()],
    server: {
      proxy: {
        '/graphql': {
          target: apiTarget,
          changeOrigin: true,
          secure: true,
        },
        '/health': {
          target: apiTarget,
          changeOrigin: true,
          secure: true,
        },
      },
    },
    test: {
      environment: 'jsdom',
      setupFiles: './src/test/setup.ts',
    },
  }
})

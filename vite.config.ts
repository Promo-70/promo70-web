import http from 'node:http'
import https from 'node:https'
import react from '@vitejs/plugin-react'
import { loadEnv } from 'vite'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '')
  const rawTarget = (env.VITE_API_URL || 'https://promo70api.amoreno.online')
    .trim()
    .replace(/\/graphql\/?$/i, '')
    .replace(/\/+$/, '')
  const isHttps = rawTarget.startsWith('https://')
  const keepAliveAgent = isHttps
    ? new https.Agent({ keepAlive: true, maxSockets: 32 })
    : new http.Agent({ keepAlive: true, maxSockets: 32 })

  return {
    plugins: [react()],
    server: {
      proxy: {
        '/graphql': {
          target: rawTarget,
          changeOrigin: true,
          secure: true,
          agent: keepAliveAgent,
        },
        '/health': {
          target: rawTarget,
          changeOrigin: true,
          secure: true,
          agent: keepAliveAgent,
        },
      },
    },
    test: {
      environment: 'jsdom',
      setupFiles: './src/test/setup.ts',
    },
  }
})

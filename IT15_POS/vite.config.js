import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const configDir = path.dirname(fileURLToPath(import.meta.url))
  const envRoot = configDir
  const env = loadEnv(mode || 'development', envRoot, '')
  const devEnv = loadEnv('development', envRoot, '')
  const prodEnv = loadEnv('production', envRoot, '')
  const apiTarget = env.VITE_POSERA_API_URL || 'http://localhost:5019'
  const recaptchaSiteKey =
    env.VITE_RECAPTCHA_SITE_KEY ||
    devEnv.VITE_RECAPTCHA_SITE_KEY ||
    prodEnv.VITE_RECAPTCHA_SITE_KEY ||
    ''

  return {
    // Ensure Vite reads .env files from this project folder even when launched from another cwd.
    envDir: envRoot,
    define: {
      // Explicitly inject key to avoid runtime "disabled" when env loader misses import.meta.env.
      'import.meta.env.VITE_RECAPTCHA_SITE_KEY': JSON.stringify(recaptchaSiteKey),
      'globalThis.__POSERA_RECAPTCHA_SITE_KEY__': JSON.stringify(recaptchaSiteKey),
    },
    plugins: [react()],
    optimizeDeps: {
      include: ['tslib', 'echarts', 'echarts-for-react'],
    },
    server: {
      // Keep dev origin stable so it matches backend CORS allowlist.
      port: 5173,
      strictPort: true,
      proxy: {
        // Keep /api proxy enabled so frontend can use same-origin fallback when
        // direct cross-origin calls fail (e.g., CORS mismatch / transient network).
        '/api': {
          target: apiTarget,
          changeOrigin: true,
        },
      },
    },
  }
})

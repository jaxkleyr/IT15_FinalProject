import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  optimizeDeps: {
    include: ['tslib', 'echarts', 'echarts-for-react'],
  },
  server: {
    proxy: {
      // When VITE_POSERA_API_URL is empty, /api requests are same-origin and proxied here.
      // Point to the ASP.NET backend so frontend and backend stay connected.
      '/api': {
        target: process.env.VITE_POSERA_API_URL || 'http://localhost:5019',
        changeOrigin: true,
      },
    },
  },
})

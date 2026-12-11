import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // Proxy: when the app asks for /api/..., Vite forwards it to the backend on port 3000.
    // For the browser everything comes from the same address (localhost:5173), so the
    // login cookie works without extra CORS settings, and the backend's address lives
    // only here instead of in every page.
    proxy: {
      '/api': 'http://localhost:3000',
    },
  },
})

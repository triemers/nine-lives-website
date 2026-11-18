import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // Checkout API (Cloudflare Pages Functions) runs under `npm run dev:api`
    proxy: { '/api': 'http://localhost:8788' },
  },
})

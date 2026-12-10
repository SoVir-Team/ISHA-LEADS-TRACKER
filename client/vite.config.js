import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // During local development, forward API calls to the Express server.
    proxy: { '/api': 'http://localhost:5000' },
  },
})

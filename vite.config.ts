import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // Mismo criterio que src/config/axios.ts: sin barra final y sin `/api`.
  const api = loadEnv(mode, process.cwd(), 'VITE_').VITE_API_URL?.replace(/\/+$/, '').replace(/\/api$/, '')
  return {
    plugins: [react(), tailwindcss()],
    // En desarrollo, `/api/…` se reenvía al backend: el navegador ve un solo origen y no aplica CORS.
    // En producción el backend debe tener el dominio de la invitación en CORS_ALLOWED_ORIGINS.
    server: api ? { proxy: { '/api': { target: api, changeOrigin: true } } } : undefined,
  }
})

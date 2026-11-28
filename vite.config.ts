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
    // `host: true` escucha en todas las interfaces: se puede abrir desde el celular en la misma red
    // (http://<IP-de-la-PC>:5173). El proxy corre en la PC, así que el backend puede seguir en 127.0.0.1.
    server: {
      host: true,
      proxy: api ? { '/api': { target: api, changeOrigin: true } } : undefined,
    },
    preview: { host: true },
    // Las imágenes van siempre como archivo, aunque sean chicas: cada una existe en AVIF y WebP
    // (src/components/imagenes.ts) e incrustarlas metería ambas versiones en el JS.
    build: { assetsInlineLimit: (archivo: string) => (/\.(avif|webp)$/.test(archivo) ? false : undefined) },
  }
})

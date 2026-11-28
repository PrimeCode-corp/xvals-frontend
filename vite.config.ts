import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Plugin } from 'vite'

/**
 * El CSS no bloquea el primer pintado: la pantalla de carga de index.html trae sus estilos en línea y
 * puede verse antes. Cada hoja se pide como preload y se aplica sola al llegar (onload); App no muestra
 * la entrada hasta que están aplicadas (src/css.ts), así nunca se ve sin estilos. Solo en el build: en
 * desarrollo Vite inyecta el CSS desde el JS.
 */
function cssSinBloquear(): Plugin {
  return {
    name: 'css-sin-bloquear',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler: (html) =>
        html.replace(/<link rel="stylesheet" crossorigin href="([^"]+\.css)">/g, (_, href: string) =>
          `<link rel="preload" as="style" crossorigin href="${href}" data-css-diferido onload="this.onload=null;this.rel='stylesheet'">` +
          `<noscript><link rel="stylesheet" crossorigin href="${href}"></noscript>`),
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // Mismo criterio que src/config/axios.ts: sin barra final y sin `/api`.
  const api = loadEnv(mode, process.cwd(), 'VITE_').VITE_API_URL?.replace(/\/+$/, '').replace(/\/api$/, '')
  return {
    plugins: [react(), tailwindcss(), cssSinBloquear()],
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

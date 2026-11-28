/*
 * Datos de la API que no necesitan Axios: así el JS inicial no lo carga (vea src/api.ts, que trae el
 * cliente de src/config/axios.ts recién en la primera llamada).
 */

/**
 * URL del backend (VITE_API_URL en el .env), sin barra final y sin `/api`: las rutas de src/api.ts ya empiezan con
 * `/api/`. Se acepta también con `/api` al final (así la escribe la documentación del backend).
 */
export const API_URL = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/+$/, '').replace(/\/api$/, '')

/** No hay backend configurado: src/api.ts simula las respuestas y no usa este cliente. */
export const API_SIMULADA = !API_URL

/** Error con respuesta HTTP del backend: su código y su cuerpo JSON. */
export class ErrorApi extends Error {
  status: number
  /** Cuerpo JSON de la respuesta de error (p. ej. intentos_restantes, reenviar_en). */
  datos: Record<string, unknown>
  constructor(status: number, datos: Record<string, unknown> = {}) {
    super(`API respondió ${status}`)
    this.status = status
    this.datos = datos
  }
}

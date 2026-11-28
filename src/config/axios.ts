import axios from 'axios'

/*
 * Configuración de Axios: un solo cliente para hablar con Django (contrato en docs/API-DJANGO.md).
 * Las llamadas a los endpoints están en src/api.ts.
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

/**
 * Bearer de la API (VITE_API_BEARER en el .env). El backend lo exige en toda la API salvo en `POST /api/respuestas/`,
 * que en `Authorization` lleva el permiso del OTP (ver docs/CAMBIOS-IMPLEMENTADOS.md §1).
 * ⚠️ Queda dentro del JS publicado: cualquiera que abra la invitación puede copiarlo. Debe ser de un cliente con acceso
 * `invitacion` (solo los 4 endpoints públicos), nunca `panel`.
 */
const API_BEARER = (import.meta.env.VITE_API_BEARER as string | undefined)?.trim()

export const cliente = axios.create({
  // En desarrollo las rutas van relativas (`/api/…`) y Vite las reenvía al backend (proxy en vite.config.ts):
  // así no hace falta que el backend permita localhost en CORS.
  baseURL: import.meta.env.DEV ? undefined : API_URL,
  /** ms; pasado ese tiempo la llamada falla como "sin conexión". */
  timeout: 15000,
  headers: { Accept: 'application/json' },
})

// Bearer de la API en cada petición, salvo que la llamada ya traiga su propio `Authorization`
// (el permiso del OTP en `POST /api/respuestas/`).
cliente.interceptors.request.use((config) => {
  if (API_BEARER && !config.headers.has('Authorization')) config.headers.set('Authorization', `Bearer ${API_BEARER}`)
  return config
})

// Respuesta HTTP de error → ErrorApi con su cuerpo JSON.
// Sin respuesta (sin conexión, CORS, timeout) se relanza el error de Axios tal cual.
cliente.interceptors.response.use(undefined, (e: unknown) => {
  if (axios.isAxiosError(e) && e.response) {
    const datos = e.response.data
    return Promise.reject(new ErrorApi(e.response.status, datos && typeof datos === 'object' ? (datos as Record<string, unknown>) : {}))
  }
  return Promise.reject(e)
})

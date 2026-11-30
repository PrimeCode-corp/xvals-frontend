/*
 * API de invitaciones (Django). Detalle completo en docs/API-DJANGO.md.
 *
 *   GET  /api/invitacion/<codigo>/                  → nombres + contactos enmascarados (sin datos sensibles) + si ya respondió
 *   POST /api/invitacion/<codigo>/otp/              → envía un código de verificación por WhatsApp o correo
 *   POST /api/invitacion/<codigo>/otp/verificar/    → valida el código: devuelve un permiso (token) y los datos completos
 *   POST /api/respuestas/                           → registra la respuesta (requiere el permiso: Authorization: Bearer <token>)
 *
 * Mientras VITE_API_URL no esté definida, se simulan las respuestas con datos de prueba:
 * solo el código de invitación CODIGO_PRUEBA es válido y el código de verificación es OTP_PRUEBA.
 */

import { API_SIMULADA, ErrorApi } from './config/entorno'

/** El cliente Axios se carga en la primera llamada real (no hace falta para mostrar la invitación). */
const cliente = () => import('./config/axios').then((m) => m.cliente)

export { API_SIMULADA, ErrorApi }

export type Canal = 'whatsapp' | 'correo'

/** Al abrir la invitación: solo nombres y a dónde se puede enviar el código (enmascarado). */
export type InvitacionApi = {
  codigo: string
  invitado: {
    nombres: string
    ap_paterno: string
    ap_materno: string | null
  }
  /** Destinos enmascarados; null si la invitación no tiene ese dato. */
  contacto: {
    whatsapp: string | null
    correo: string | null
  }
  /** Si ya respondió: qué respondió (sin más detalles; esos llegan tras verificar). null si aún no responde. */
  respuesta: { asistencia: 'si' | 'no'; registrada: string } | null
  /**
   * Ya confirmó alguna vez con sus datos (una respuesta "si" con edad); un "no" posterior no lo borra. Con `true`, un
   * "si" sin esos campos reutiliza los de su última confirmación (docs/RESPUESTA-PEDIDOS-INVITACION.md, puntos 1 y 2).
   * Ausente se trata como `false`.
   */
  datos_registrados?: boolean
  /**
   * Medio que eligió para que le escribamos: el último `canal_confirmacion` que envió o, si no hay, el canal con el
   * que verificó su última respuesta (docs/RESPUESTA-PEDIDOS-INVITACION.md, punto 5). Con él, el código sale por ahí
   * sin volver a preguntar, también en otro dispositivo. null = aún no responde (se pregunta).
   */
  canal_preferido?: Canal | null
}

/** Detalle de la respuesta registrada (solo tras verificar). */
export type DetalleRespuesta = {
  asistencia: 'si' | 'no'
  edad: string | null
  alergias: string | null
  mensaje: string | null
}

/** Tras verificar el código: el permiso para responder y los datos completos para revisarlos. */
export type VerificacionApi = {
  token: string
  /** Segundos que dura el permiso. */
  expira_en: number
  datos: {
    /** null si el anfitrión no cargó el documento. */
    tipo_doc: 'DNI' | 'Carné ext.' | 'Pasaporte' | null
    documento: string | null
    correo: string | null
    /** Celular peruano: 9 dígitos sin +51. De otro país: E.164 (`+1…`). */
    telefono: string | null
  }
  /** La respuesta que ya registró (null si aún no responde). */
  respuesta: DetalleRespuesta | null
}

/** Lo que el formulario envía. Los datos de la invitación no se reenvían: Django los tiene por el código. */
export type RespuestaApi = {
  codigo: string | null
  asistencia: 'si' | 'no'
  /**
   * Solo los campos que el invitado completó o eligió (edad, ap_materno, alergias, mensaje, canal_confirmacion,
   * consentimiento, tutor_*…). `canal_confirmacion` ('whatsapp' | 'correo'): por dónde quiere recibir la confirmación
   * (pedido en docs/PEDIDO-BACKEND-CANAL-CONFIRMACION.md; sin él, Django usa el medio del código).
   */
  [campo: string]: string | null
}

/* ── Simulación (hasta tener el backend) ─────────────────────────────── */

/** Único código de invitación válido en la API simulada: http://localhost:5173/i/tuiacE6HW_A2 (o /?i=tuiacE6HW_A2) */
export const CODIGO_PRUEBA = 'tuiacE6HW_A2'
/** Código de verificación que "llega" en la API simulada. */
export const OTP_PRUEBA = '123456'

const esperar = (ms: number) => new Promise((r) => window.setTimeout(r, ms))

/** Datos de prueba (completos, como los tiene Django). */
const PRUEBA = {
  nombres: 'Jhosep Marcelo',
  ap_paterno: 'Gómez',
  ap_materno: null,
  tipo_doc: 'DNI' as const,
  documento: '74526016',
  correo: 'invitado@ejemplo.com',
  telefono: '965938082',
}

/** Enmascarado como lo haría Django: "in*******@ejemplo.com" y "*** *** 082". */
export const enmascararCorreo = (c: string) => {
  const [usuario, dominio] = c.split('@')
  return `${usuario.slice(0, 2)}${'*'.repeat(Math.max(3, usuario.length - 2))}@${dominio}`
}
export const enmascararCelular = (t: string) => `*** *** ${t.slice(-3)}`

/** Como Django: un solo código vigente por invitación (del canal por el que salió); 30 s entre envíos sumando canales. */
const sim = { intentos: 5, enviadoEn: 0, canal: null as Canal | null, anulado: false, permiso: false }

/** La API simulada recuerda la respuesta en este navegador (para probar lo que se ve al volver a abrir el enlace). */
const CLAVE_SIM = `xv-sim-respuesta-${CODIGO_PRUEBA}`
/** Datos de su última confirmación ("si"), como los guarda Django para reutilizarlos. */
const CLAVE_SIM_SI = `xv-sim-ultima-confirmacion-${CODIGO_PRUEBA}`
/** Su `canal_preferido`: el último `canal_confirmacion` que envió (una respuesta sin él no lo cambia). */
const CLAVE_SIM_CANAL = `xv-sim-canal-preferido-${CODIGO_PRUEBA}`
/** Modo debug (VITE_DEBUG=true en el .env): habilita herramientas de prueba como `&reiniciar`. */
export const DEBUG = import.meta.env.VITE_DEBUG === 'true'
// Debug: `&reiniciar` en el enlace borra la respuesta de prueba guardada en este navegador.
if (DEBUG && new URLSearchParams(window.location.search).has('reiniciar')) {
  localStorage.removeItem(CLAVE_SIM)
  localStorage.removeItem(CLAVE_SIM_SI)
  localStorage.removeItem(CLAVE_SIM_CANAL)
}
const leer = (clave: string): RespuestaApi | null => {
  try { return JSON.parse(localStorage.getItem(clave) ?? 'null') as RespuestaApi | null } catch { return null }
}
const respuestaGuardada = () => leer(CLAVE_SIM)

async function simular<T>(metodo: string, ruta: string, cuerpo?: unknown): Promise<T> {
  await esperar(500)
  console.info(`[API simulada] ${metodo} ${ruta}`, cuerpo ?? '')
  const [, , , codigo, paso, accion] = ruta.split('/')
  if (ruta.startsWith('/api/invitacion/') && codigo !== CODIGO_PRUEBA) throw new ErrorApi(404)

  const guardada = respuestaGuardada()
  if (metodo === 'GET') {
    return {
      codigo,
      invitado: { nombres: PRUEBA.nombres, ap_paterno: PRUEBA.ap_paterno, ap_materno: PRUEBA.ap_materno ?? guardada?.ap_materno ?? null },
      contacto: { whatsapp: enmascararCelular(PRUEBA.telefono), correo: enmascararCorreo(PRUEBA.correo) },
      respuesta: guardada ? { asistencia: guardada.asistencia, registrada: String(guardada.registrada ?? '') } : null,
      datos_registrados: !!leer(CLAVE_SIM_SI),
      // Sin preferencia guardada, el canal con el que verificó su última respuesta.
      canal_preferido: guardada ? ((localStorage.getItem(CLAVE_SIM_CANAL) as Canal | null) ?? guardada.verificado_por ?? null) : null,
    } as T
  }
  if (paso === 'otp' && !accion) {
    const espera = 30 - Math.floor((Date.now() - sim.enviadoEn) / 1000)
    if (sim.enviadoEn && espera > 0) throw new ErrorApi(429, { reenviar_en: espera })
    sim.enviadoEn = Date.now()
    sim.intentos = 5
    sim.anulado = false
    sim.canal = (cuerpo as { canal: Canal }).canal
    return { reenviar_en: 30, expira_en: 300 } as T
  }
  if (paso === 'otp' && accion === 'verificar') {
    const { otp, canal } = cuerpo as { otp: string; canal: Canal }
    // Sin código activo para ese canal, ya usado o anulado tras 5 fallos → 410.
    if (sim.anulado || !sim.canal || canal !== sim.canal) throw new ErrorApi(410, { error: 'El código venció o ya no es válido.' })
    if (otp !== OTP_PRUEBA) {
      sim.intentos--
      if (sim.intentos <= 0) {
        sim.anulado = true
        throw new ErrorApi(429, { intentos_restantes: 0 })
      }
      throw new ErrorApi(400, { intentos_restantes: sim.intentos })
    }
    sim.anulado = true // un código verificado ya no sirve otra vez
    sim.permiso = true
    return {
      token: 'token-de-prueba',
      expira_en: 1800,
      datos: { tipo_doc: PRUEBA.tipo_doc, documento: PRUEBA.documento, correo: PRUEBA.correo, telefono: PRUEBA.telefono },
      respuesta: guardada
        ? { asistencia: guardada.asistencia, edad: guardada.edad ?? null, alergias: guardada.alergias ?? null, mensaje: guardada.mensaje ?? null }
        : null,
    } as T
  }
  // POST /api/respuestas/
  // El permiso del código sirve para una sola respuesta: para cambiarla hay que verificar otra vez.
  if (!sim.permiso) {
    throw new ErrorApi(401, {
      pedir_otp: true,
      advertencia: 'Para cambiar tu respuesta necesitamos verificar otra vez que eres tú.',
      contacto: { whatsapp: enmascararCelular(PRUEBA.telefono), correo: enmascararCorreo(PRUEBA.correo) },
    })
  }
  let nueva = cuerpo as RespuestaApi
  if (nueva.asistencia === 'si') {
    if (guardada?.asistencia === 'si') throw new ErrorApi(409, { error: 'Tu asistencia ya está confirmada.' })
    // Un "si" sin edad reutiliza los datos de su última confirmación (lo que se pidió a Django).
    const anterior = leer(CLAVE_SIM_SI)
    if (!nueva.edad) {
      if (!anterior) throw new ErrorApi(400, { edad: ['Ingresa una edad entre 1 y 120.'] })
      // El canal no se hereda de esa confirmación: sigue la regla de abajo (elegido → preferido → código).
      const { canal_confirmacion: _, ...datosAnteriores } = anterior
      nueva = { ...datosAnteriores, ...nueva }
    }
    localStorage.setItem(CLAVE_SIM_SI, JSON.stringify(nueva))
  }
  // Conserva el apellido materno ya escrito si la nueva respuesta no lo trae (p. ej. al cambiar a "no asistiré").
  localStorage.setItem(CLAVE_SIM, JSON.stringify({ ap_materno: guardada?.ap_materno, ...nueva, verificado_por: sim.canal, registrada: new Date().toISOString() }))
  sim.permiso = false
  // Debug: con `xv-sim-sin-otp-vigente` en localStorage no avisa (para probar el camino del 401 con pedir_otp).
  // Confirmación por el medio elegido (queda como preferido); si no eligió, por el preferido y si no, por el del código.
  const elegido = nueva.canal_confirmacion === 'whatsapp' || nueva.canal_confirmacion === 'correo' ? nueva.canal_confirmacion : null
  if (elegido) localStorage.setItem(CLAVE_SIM_CANAL, elegido)
  const canal = elegido ?? (localStorage.getItem(CLAVE_SIM_CANAL) as Canal | null) ?? sim.canal
  const confirmacion = canal ? { canal, enviada: true } : null
  return (localStorage.getItem('xv-sim-sin-otp-vigente') ? { success: true, confirmacion } : { success: true, otp_vigente: false, confirmacion }) as T
}

/* ── Llamadas ────────────────────────────────────────────────────────── */

async function llamar<T>(metodo: 'GET' | 'POST', ruta: string, cuerpo?: unknown, token?: string): Promise<T> {
  if (API_SIMULADA) return simular<T>(metodo, ruta, cuerpo)
  const r = await (await cliente()).request<T>({
    method: metodo,
    url: ruta,
    data: cuerpo,
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  })
  return r.data
}

const ruta = (codigo: string) => `/api/invitacion/${encodeURIComponent(codigo)}`

declare global {
  interface Window {
    /** `GET /api/invitacion/<codigo>/` adelantado por el script de index.html, mientras bajaba este JS. */
    __xvInvitacion?: { codigo: string; respuesta: Promise<{ status: number; datos: unknown }> }
  }
}

/**
 * Datos de la invitación. La primera vez usa la petición que index.html ya lanzó al abrir la página
 * (mismo endpoint, mismas cabeceras): si respondió, se trata igual que una respuesta de Axios; si no
 * llegó (red, CORS, tiempo agotado), se pide de nuevo con el cliente normal.
 */
export async function obtenerInvitacion(codigo: string): Promise<InvitacionApi> {
  const temprana = window.__xvInvitacion
  window.__xvInvitacion = undefined
  if (!API_SIMULADA && temprana?.codigo === codigo) {
    const r = await temprana.respuesta.catch(() => null)
    if (r) {
      if (r.status >= 200 && r.status < 300) return r.datos as InvitacionApi
      throw new ErrorApi(r.status, r.datos && typeof r.datos === 'object' ? (r.datos as Record<string, unknown>) : {})
    }
  }
  return llamar<InvitacionApi>('GET', `${ruta(codigo)}/`)
}

/** Envía (o reenvía) el código de verificación. 429 con `reenviar_en` si se pidió hace muy poco. */
export const enviarOtp = (codigo: string, canal: Canal) =>
  llamar<{ reenviar_en: number; expira_en: number }>('POST', `${ruta(codigo)}/otp/`, { canal })

/** 400 con `intentos_restantes` si el código es incorrecto; 410 si venció; 429 si se agotaron los intentos. */
export const verificarOtp = (codigo: string, canal: Canal, otp: string) =>
  llamar<VerificacionApi>('POST', `${ruta(codigo)}/otp/verificar/`, { canal, otp })

/**
 * `otp_vigente: false` en la respuesta: el permiso ya se usó y un cambio de respuesta pide otro código.
 * 401 si el permiso falta, venció o ya se usó; trae `pedir_otp: true`, un aviso (`advertencia`, o `error`) y `contacto`
 * (a dónde se puede enviar el código, enmascarado).
 */
/** Por dónde salió la confirmación al invitado (`enviada: false` si no se pudo enviar). Pedido a Django. */
export type ConfirmacionEnviada = { canal: Canal; enviada: boolean }

export const enviarRespuesta = (respuesta: RespuestaApi, token: string) =>
  llamar<{ success?: boolean; otp_vigente?: boolean; confirmacion?: ConfirmacionEnviada | null }>('POST', '/api/respuestas/', respuesta, token)

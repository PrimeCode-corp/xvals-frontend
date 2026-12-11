import { create } from 'zustand'
import { datosFaltantes, obtenerInvitacion } from '../api'
import { lectura, type DatosInvitado, type EstadoInvitado } from '../invitacion'

/** Estado global del invitado (Zustand): empieza en "cargando" y se reemplaza cuando termina la lectura del enlace. */
const useInvitadoStore = create<EstadoInvitado>()(() => ({ estado: 'cargando' }))
void lectura.then((e) => {
  useInvitadoStore.setState(e, true)
  if (e.estado === 'listo' && !e.datos.respuestasCerradas) programarRevisionPlazo(e.codigo, e.datos.fechaLimiteRespuesta)
})

/** setTimeout no admite más de ~24,8 días: más lejos que eso, no se programa (nadie deja la página abierta tanto). */
const ESPERA_MAXIMA_TIMER = 2 ** 31 - 1
let revisionPlazo = 0
/**
 * Si la fecha límite llega con la página abierta, se vuelve a pedir la invitación para que el servidor diga si cerró
 * (`respuestas_cerradas`): el reloj del teléfono solo decide cuándo preguntar, no el cierre. Si el teléfono ya ve la
 * hora pasada pero el servidor la dio abierta, no se pregunta: manda el servidor (y su 410 al responder).
 */
function programarRevisionPlazo(codigo: string, fecha: string | undefined) {
  window.clearTimeout(revisionPlazo)
  const falta = fecha ? Date.parse(fecha) - Date.now() : NaN
  if (!(falta > 0) || falta > ESPERA_MAXIMA_TIMER) return
  revisionPlazo = window.setTimeout(() => {
    obtenerInvitacion(codigo).then((r) => {
      const fechaNueva = typeof r.fecha_limite_respuesta === 'string' && r.fecha_limite_respuesta ? r.fecha_limite_respuesta : undefined
      actualizarPlazo({ fecha_limite_respuesta: fechaNueva ?? null, respuestas_cerradas: r.respuestas_cerradas === true })
      if (r.respuestas_cerradas !== true) programarRevisionPlazo(codigo, fechaNueva)
    }, () => {})
  }, falta + 1500)
}

/** Estado completo de la invitación (cargando / sin-datos / listo). */
export const useEstadoInvitado = () => useInvitadoStore((e) => e)

/** Referencia estable: un `{}` nuevo en el selector haría re-renderizar sin fin. */
const SIN_DATOS: DatosInvitado = {}

/** Datos del invitado (vacío mientras carga o si no hay invitación válida). */
export const useInvitado = (): DatosInvitado => useInvitadoStore((e) => (e.estado === 'listo' ? e.datos : SIN_DATOS))

/**
 * La invitación se bloqueó (409 `datos_incompletos` al responder) o se desbloqueó (completó sus datos en /datos):
 * App pasa al aviso "Tu invitación aún no está lista" o vuelve a dejarla abrir.
 */
export function marcarBloqueo(bloqueada: boolean) {
  const e = useInvitadoStore.getState()
  if (e.estado !== 'listo' || !!e.datos.bloqueada === bloqueada) return
  useInvitadoStore.setState({ ...e, datos: { ...e.datos, bloqueada: bloqueada || undefined } }, true)
}

/**
 * Listas de datos que llegan después del GET (al verificar el código o en `…/datos/`): reemplazan las de la invitación,
 * así el formulario pide lo que Django exige ahora aunque el anfitrión haya cambiado Ajustes con la página abierta.
 * Solo se toca lo que viene; `datos_faltantes_si_asiste` ausente (backend anterior) = `datos_faltantes`.
 */
export function actualizarFaltantes(r: {
  datos_faltantes?: unknown
  datos_faltantes_si_asiste?: unknown
  datos_opcionales?: unknown
  bloqueada?: boolean
  fecha_limite_respuesta?: unknown
  respuestas_cerradas?: unknown
}) {
  const e = useInvitadoStore.getState()
  if (e.estado !== 'listo') return
  const datos = { ...e.datos }
  if (Array.isArray(r.datos_faltantes)) datos.datosFaltantes = datosFaltantes(r.datos_faltantes)
  const siAsiste = Array.isArray(r.datos_faltantes_si_asiste) ? r.datos_faltantes_si_asiste : r.datos_faltantes
  if (Array.isArray(siAsiste)) datos.datosFaltantesSiAsiste = datosFaltantes(siAsiste)
  if (Array.isArray(r.datos_opcionales)) datos.datosOpcionales = datosFaltantes(r.datos_opcionales)
  if (typeof r.bloqueada === 'boolean') datos.bloqueada = r.bloqueada || undefined
  useInvitadoStore.setState({ ...e, datos }, true)
  // La verificación también trae la fecha límite y si cerró.
  actualizarPlazo(r)
}

/**
 * Fecha límite y cierre según el servidor (GET, verificación, o el cuerpo de un 410 `plazo_vencido`). Solo se toca lo
 * que viene: un backend anterior no manda estas claves.
 */
export function actualizarPlazo(r: { fecha_limite_respuesta?: unknown; respuestas_cerradas?: unknown }) {
  const e = useInvitadoStore.getState()
  if (e.estado !== 'listo') return
  const datos = { ...e.datos }
  if ('fecha_limite_respuesta' in r) {
    const f = r.fecha_limite_respuesta
    datos.fechaLimiteRespuesta = typeof f === 'string' && f ? f : undefined
  }
  if (typeof r.respuestas_cerradas === 'boolean') datos.respuestasCerradas = r.respuestas_cerradas || undefined
  if (datos.fechaLimiteRespuesta === e.datos.fechaLimiteRespuesta && datos.respuestasCerradas === e.datos.respuestasCerradas) return
  useInvitadoStore.setState({ ...e, datos }, true)
}

/**
 * 410 `plazo_vencido` al responder o al pedir el código: el servidor cerró las respuestas (venció con la página
 * abierta). Sin respuesta, App pasa al aviso "Tu invitación expiró"; con respuesta, la tarjeta deja de ofrecer cambiarla.
 * La fecha es la del error (si no la trae, la que ya se conocía).
 */
export function marcarPlazoVencido(cuerpo: Record<string, unknown>) {
  const f = cuerpo.fecha_limite_respuesta
  actualizarPlazo({ respuestas_cerradas: true, ...(typeof f === 'string' && f ? { fecha_limite_respuesta: f } : {}) })
}

/**
 * Respuesta registrada en esta visita (o la que Django informa en su 409 "ya confirmada"): pasado el plazo, quien
 * respondió sigue viendo su respuesta en lugar del aviso de invitación expirada.
 */
export function marcarRespuesta(asistencia: 'si' | 'no') {
  const e = useInvitadoStore.getState()
  if (e.estado !== 'listo' || e.datos.respuesta?.asistencia === asistencia) return
  useInvitadoStore.setState({ ...e, datos: { ...e.datos, respuesta: { asistencia } } }, true)
}

/** Código del enlace (null si no hay invitación válida). */
export const useCodigoInvitacion = (): string | null => useInvitadoStore((e) => (e.estado === 'listo' ? e.codigo : null))

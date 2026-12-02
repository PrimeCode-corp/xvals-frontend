import { create } from 'zustand'
import { datosFaltantes } from '../api'
import { lectura, type DatosInvitado, type EstadoInvitado } from '../invitacion'

/** Estado global del invitado (Zustand): empieza en "cargando" y se reemplaza cuando termina la lectura del enlace. */
const useInvitadoStore = create<EstadoInvitado>()(() => ({ estado: 'cargando' }))
void lectura.then((e) => useInvitadoStore.setState(e, true))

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
}

/** Código del enlace (null si no hay invitación válida). */
export const useCodigoInvitacion = (): string | null => useInvitadoStore((e) => (e.estado === 'listo' ? e.codigo : null))

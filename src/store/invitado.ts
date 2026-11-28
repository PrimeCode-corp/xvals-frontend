import { create } from 'zustand'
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

/** Código del enlace (null si no hay invitación válida). */
export const useCodigoInvitacion = (): string | null => useInvitadoStore((e) => (e.estado === 'listo' ? e.codigo : null))

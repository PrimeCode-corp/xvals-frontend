import type { DatoFaltante } from '../../api'

/*
 * Datos de registro que el invitado puede tener vacíos: nombres, apellidos y DNI (el correo y el celular los registra
 * el anfitrión en el panel: aquí no se piden). Obligatorios
 * (`datos_faltantes`) u opcionales (`datos_opcionales`): las reglas son las mismas; al opcional solo se le perdona estar vacío.
 * Los usan el formulario de confirmación y la página /i/<token>/datos (CompletarDatos). Va fuera de los modales y de
 * ConfirmarAsistencia para que esa página no los arrastre.
 */

export const LETRAS = /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ' -]+$/

/** Nombre o apellido: solo letras (con tildes, ñ, espacios, ' y -), al menos 2 letras. */
const apellido = (v: string, falta: string) => {
  if (!v) return falta
  if (!LETRAS.test(v)) return 'Usa solo letras'
  return v.replace(/[^A-Za-zÁÉÍÓÚÜÑáéíóúüñ]/g, '').length >= 2 ? null : 'Escribe al menos 2 letras'
}

/** Reglas como las de Django: devuelven el mensaje si falta o no es válido. */
export const REGLAS_DATOS: Record<DatoFaltante, (v: string) => string | null> = {
  dni: (v) => (!v ? 'Escribe tu DNI' : /^\d{8}$/.test(v) ? null : 'El DNI tiene 8 dígitos'),
  nombres: (v) => apellido(v, 'Escribe tus nombres'),
  ap_paterno: (v) => apellido(v, 'Falta tu apellido paterno'),
  ap_materno: (v) => apellido(v, 'Falta tu apellido materno'),
}

export const ETIQUETA_DATO: Record<DatoFaltante, string> = {
  dni: 'DNI',
  nombres: 'Nombres',
  ap_paterno: 'Apellido paterno',
  ap_materno: 'Apellido materno',
}

/**
 * Errores por campo de un 400 de Django: `{"errores": {"dni": ["Ingresa tu DNI."]}}` (o los campos en la raíz, como
 * responde /respuestas/ en otros casos). Solo el primer mensaje de cada uno. Sin `campos`, todos los que traiga.
 */
export function erroresDeApi(datos: Record<string, unknown>, campos?: readonly string[]): Record<string, string> {
  const fuente = datos.errores && typeof datos.errores === 'object' ? (datos.errores as Record<string, unknown>) : datos
  const errores: Record<string, string> = {}
  for (const c of campos ?? Object.keys(fuente)) {
    const v = fuente[c]
    const texto = Array.isArray(v) ? v.find((t) => typeof t === 'string') : typeof v === 'string' ? v : undefined
    if (texto) errores[c] = texto
  }
  return errores
}

/**
 * Texto de un 400 que el formulario no puede marcar en un campo: el primer error por campo de Django o su `error`.
 * Nunca "revisa tu conexión": el envío llegó y Django lo rechazó.
 */
export function textoDeApi(datos: Record<string, unknown>, errores: Record<string, string>) {
  return Object.values(errores)[0] ?? (typeof datos.error === 'string' && datos.error.trim() ? datos.error : 'Revisa tus datos e inténtalo de nuevo.')
}

import type { DatoFaltante } from '../../api'

/*
 * Datos obligatorios que le pueden faltar al invitado (`datos_faltantes`): DNI, apellido materno, correo y celular.
 * Los usan el formulario de confirmación y la página /i/<token>/datos (CompletarDatos). Va fuera de los modales y de
 * ConfirmarAsistencia para que esa página no los arrastre.
 */

export const LETRAS = /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ' -]+$/
/** Celular peruano: 9 dígitos que empiezan con 9 (Django le agrega +51). Se aceptan espacios y guiones al escribirlo. */
export const soloCelular = (v: string) => v.replace(/[\s-]/g, '').replace(/^\+?51(?=9\d{8}$)/, '')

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
  correo: (v) => (!v ? 'Escribe tu correo' : /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? null : 'Revisa tu correo'),
  telefono: (v) => (!v ? 'Escribe tu celular' : /^9\d{8}$/.test(soloCelular(v)) ? null : 'Escribe tus 9 dígitos (empieza con 9)'),
}

export const ETIQUETA_DATO: Record<DatoFaltante, string> = {
  dni: 'DNI',
  nombres: 'Nombres',
  ap_paterno: 'Apellido paterno',
  ap_materno: 'Apellido materno',
  correo: 'Correo electrónico',
  telefono: 'Celular',
}

/** Valor tal como se envía: el celular sin espacios ni +51. */
export const valorDato = (campo: DatoFaltante, v: string) => (campo === 'telefono' ? soloCelular(v.trim()) : v.trim())

/**
 * Errores por campo de un 400 de Django: `{"errores": {"dni": ["Ingresa tu DNI."]}}` (o los campos en la raíz, como
 * responde /respuestas/ en otros casos). Solo el primer mensaje de cada uno.
 */
export function erroresDeApi(datos: Record<string, unknown>, campos: readonly string[]): Record<string, string> {
  const fuente = datos.errores && typeof datos.errores === 'object' ? (datos.errores as Record<string, unknown>) : datos
  const errores: Record<string, string> = {}
  for (const c of campos) {
    const v = fuente[c]
    const texto = Array.isArray(v) ? v.find((t) => typeof t === 'string') : typeof v === 'string' ? v : undefined
    if (texto) errores[c] = texto
  }
  return errores
}

import type { Canal } from '../../api'

/*
 * Medio elegido para recibir el código y la confirmación, recordado por invitación en este navegador
 * (`xv-canal:<codigo>`). Lo usan el formulario de confirmación y la página /i/<token>/datos.
 */

const CLAVE_CANAL = 'xv-canal:'

export function leerCanal(codigo: string | null) {
  try { return codigo ? localStorage.getItem(CLAVE_CANAL + codigo) : null } catch { return null }
}

export function guardarCanal(codigo: string | null, c: Canal) {
  try { if (codigo) localStorage.setItem(CLAVE_CANAL + codigo, c) } catch { /* sin almacenamiento: dura esta visita */ }
}

/** Medios con dato (enmascarado) en la invitación: solo esos se ofrecen. */
export const canalesDe = (contacto?: { whatsapp?: string | null; correo?: string | null }) =>
  (['correo', 'whatsapp'] as const).filter((c) => contacto?.[c])

/**
 * Medio con el que se abre la verificación: el recordado aquí, si no el preferido del backend y, con un solo medio,
 * ese. Siempre uno de `canales` (un medio que el anfitrión borró o desactivó se ignora). null: se pregunta.
 */
export const canalInicial = (codigo: string | null, canales: readonly Canal[], preferido?: Canal) => {
  const guardado = leerCanal(codigo)
  return canales.find((c) => c === guardado) ?? canales.find((c) => c === preferido) ?? (canales.length === 1 ? canales[0] : null)
}

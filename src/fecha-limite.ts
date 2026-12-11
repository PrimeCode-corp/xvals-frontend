/*
 * Fecha límite para responder (`fecha_limite_respuesta`, configurable en el panel). Llega en ISO 8601 con el desfase
 * de la zona del evento ("2026-12-20T18:00:00-05:00"). Se muestra en la hora del evento, no en la del teléfono: el
 * texto sale de la fecha y la hora tal como vienen escritas, sin pasar por `new Date()` ni por la zona local.
 * Va en su propio módulo (sin dependencias) porque lo usan la pantalla de aviso, la sección de confirmar y el simulador.
 */

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']

/**
 * "20 de diciembre de 2026 a las 6:00 p. m." (español de Perú; "a la 1:00 p. m." para la una). Sin espacios que
 * corten "p. m." ni la hora de su sufijo. null si no es una fecha ISO legible.
 */
export function textoFechaLimite(iso: unknown): string | null {
  if (typeof iso !== 'string') return null
  const m = iso.trim().match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/)
  if (!m) return null
  const [, anio, mes, dia, h, min] = m
  const hora = Number(h)
  const nMes = Number(mes)
  if (nMes < 1 || nMes > 12 || hora > 23) return null
  const h12 = hora % 12 || 12
  const sufijo = hora < 12 ? 'a. m.' : 'p. m.'
  return `${Number(dia)} de ${MESES[nMes - 1]} de ${anio} ${h12 === 1 ? 'a la' : 'a las'} ${h12}:${min} ${sufijo}`
}

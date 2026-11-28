const suave = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)

/** Pide montar ya las secciones de abajo (Secciones las monta un poco después de abrirse el libro). */
export const EVENTO_MONTAR_SECCIONES = 'xv:montar-secciones'

/**
 * Desplaza la página hasta el elemento con `id`, con aceleración y frenado suaves.
 * Con "reducir movimiento" activado salta directo. Si la sección aún no está montada, pide montarla y
 * lo vuelve a intentar en los cuadros siguientes (hasta ~1 s). Devuelve false si no existe.
 */
export function desplazarA(id: string, duracion = 1200, intentos = 60): boolean {
  const el = document.getElementById(id)
  if (!el) {
    if (intentos <= 0) return false
    window.dispatchEvent(new Event(EVENTO_MONTAR_SECCIONES))
    requestAnimationFrame(() => desplazarA(id, duracion, intentos - 1))
    return true
  }
  const desde = window.scrollY
  const hasta = el.getBoundingClientRect().top + window.scrollY
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    window.scrollTo(0, hasta)
    return true
  }
  const t0 = performance.now()
  const paso = (ahora: number) => {
    const p = Math.min(1, (ahora - t0) / duracion)
    window.scrollTo(0, desde + (hasta - desde) * suave(p))
    if (p < 1) requestAnimationFrame(paso)
  }
  requestAnimationFrame(paso)
  return true
}

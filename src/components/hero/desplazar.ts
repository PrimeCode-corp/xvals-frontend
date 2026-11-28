const suave = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)

/**
 * Desplaza la página hasta el elemento con `id`, con aceleración y frenado suaves.
 * Con "reducir movimiento" activado salta directo. Devuelve false si no existe.
 */
export function desplazarA(id: string, duracion = 1200) {
  const el = document.getElementById(id)
  if (!el) return false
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

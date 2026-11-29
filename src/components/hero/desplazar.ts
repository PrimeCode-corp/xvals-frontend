import { irAPosicion, posicionScroll } from '../../desplazamiento'

const suave = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)

/** Pide montar ya las secciones de abajo (Secciones las monta un poco después de abrirse el libro). */
export const EVENTO_MONTAR_SECCIONES = 'xv:montar-secciones'

/** Correcciones después de llegar: la barra del visor puede terminar de ocultarse un poco más tarde. */
const REVISAR_MS = [150, 450]

/**
 * Desplaza la página hasta el elemento con `id`, con aceleración y frenado suaves.
 * Con "reducir movimiento" activado salta directo. Si la sección aún no está montada, pide montarla y
 * lo vuelve a intentar en los cuadros siguientes (hasta ~1 s). Devuelve false si no existe.
 *
 * El destino se vuelve a medir en cada cuadro y se corrige al llegar: en visores como el de WhatsApp la
 * barra de arriba se oculta al desplazarse y la pantalla útil crece ~110 px a mitad de camino; medido
 * una sola vez al principio, la página quedaba corta y se veía el final de la sección anterior.
 * Si el invitado toca o desplaza la página mientras tanto, se le deja hacer (no se corrige más).
 */
export function desplazarA(id: string, duracion = 1200, intentos = 60): boolean {
  const el = document.getElementById(id)
  if (!el) {
    if (intentos <= 0) return false
    window.dispatchEvent(new Event(EVENTO_MONTAR_SECCIONES))
    requestAnimationFrame(() => desplazarA(id, duracion, intentos - 1))
    return true
  }
  const destino = () => el.getBoundingClientRect().top + posicionScroll()
  let interrumpido = false
  const interrumpir = () => {
    interrumpido = true
  }
  const opciones = { passive: true, once: true } as const
  window.addEventListener('wheel', interrumpir, opciones)
  window.addEventListener('touchstart', interrumpir, opciones)
  const corregir = () => {
    if (interrumpido) return
    const falta = el.getBoundingClientRect().top
    if (Math.abs(falta) > 1) irAPosicion(posicionScroll() + falta)
  }
  const terminar = () => {
    corregir()
    for (const ms of REVISAR_MS) window.setTimeout(corregir, ms)
    window.setTimeout(() => {
      window.removeEventListener('wheel', interrumpir)
      window.removeEventListener('touchstart', interrumpir)
    }, REVISAR_MS[REVISAR_MS.length - 1] + 50)
  }

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    irAPosicion(destino())
    terminar()
    return true
  }
  const desde = posicionScroll()
  const t0 = performance.now()
  const paso = (ahora: number) => {
    if (interrumpido) return
    const p = Math.min(1, (ahora - t0) / duracion)
    irAPosicion(desde + (destino() - desde) * suave(p))
    if (p < 1) requestAnimationFrame(paso)
    else terminar()
  }
  requestAnimationFrame(paso)
  return true
}

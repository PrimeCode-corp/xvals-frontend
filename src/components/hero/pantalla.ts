import { useCallback, useSyncExternalStore } from 'react'

/**
 * Si al cargar la página la ventana es de celular (menos de 700px, el mismo corte del hero).
 * Decide qué versión de algunas imágenes se descarga (las de `assets/<sección>/movil/`, más
 * chicas). Se evalúa una sola vez: al girar el teléfono no se vuelven a descargar.
 */
export const ES_MOVIL = window.matchMedia('(max-width: 699px)').matches

/**
 * Si la ventana mide al menos `px` de ancho (se actualiza al cambiar de tamaño).
 * Sirve para no montar en el celular la decoración que quedaría fuera de pantalla.
 */
export function useAnchoMinimo(px: number) {
  const consulta = `(min-width: ${px}px)`
  const suscribir = useCallback((avisar: () => void) => {
    const mq = window.matchMedia(consulta)
    mq.addEventListener('change', avisar)
    return () => mq.removeEventListener('change', avisar)
  }, [consulta])
  return useSyncExternalStore(suscribir, () => window.matchMedia(consulta).matches)
}

/**
 * Alto de la pantalla, fijo en px (variable CSS `--alto-pantalla`, que las secciones usan en vez de
 * `100svh`). En el visor de WhatsApp (una WebView) la barra de arriba se oculta al desplazarse y la página
 * cambia de alto de verdad: con `svh` las tres secciones se recalculaban y se volvían a pintar enteras a
 * mitad del desplazamiento (cuadros de 200–350 ms). En una pantalla táctil solo se actualiza si cambia el
 * ancho (al girar el teléfono); tampoco al abrir el teclado. En PC, con cada cambio de tamaño.
 */
let altoFijo = window.innerHeight
export const altoPantalla = () => altoFijo
export function fijarAltoPantalla() {
  const raiz = document.documentElement
  const tactil = window.matchMedia('(pointer: coarse)').matches
  let ancho = window.innerWidth
  const aplicar = () => raiz.style.setProperty('--alto-pantalla', `${altoFijo}px`)
  aplicar()
  window.addEventListener('resize', () => {
    if (tactil && window.innerWidth === ancho) return
    ancho = window.innerWidth
    altoFijo = window.innerHeight
    aplicar()
  })
}

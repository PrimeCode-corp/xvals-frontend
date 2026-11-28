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

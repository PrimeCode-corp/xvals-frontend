import { useCallback, useSyncExternalStore } from 'react'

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

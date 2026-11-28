import { useEffect, useRef, useState, type RefObject } from 'react'

/*
 * Piezas de animación compartidas por las secciones (Código de vestimenta y Confirmar asistencia).
 * Van aparte de los componentes para que Fast Refresh (HMR) funcione al editar esos archivos.
 */

/** Mariposas que revolotean a los lados: tamaño, trayecto (keyframes de hero.css), duración, retraso y aleteo. */
export type Vuelo = { w: number; h: number; path: string; dur: string; delay: string; flap: string }
export const VUELOS_IZQ: Vuelo[] = [
  { w: 42, h: 28, path: 'hFlyL0', dur: '14s', delay: '0s', flap: '0.42s' },
  { w: 34, h: 22, path: 'hFlyL1', dur: '19s', delay: '-6s', flap: '0.5s' },
  { w: 38, h: 25, path: 'hFlyL2', dur: '16s', delay: '-3s', flap: '0.38s' },
  { w: 30, h: 20, path: 'hFlyL3', dur: '22s', delay: '-11s', flap: '0.46s' },
  { w: 36, h: 24, path: 'hFlyL4', dur: '18s', delay: '-8s', flap: '0.44s' },
  { w: 32, h: 21, path: 'hFlyL5', dur: '25s', delay: '-15s', flap: '0.4s' },
]
export const VUELOS_DER: Vuelo[] = [
  { w: 42, h: 28, path: 'hFlyR0', dur: '14s', delay: '0s', flap: '0.42s' },
  { w: 34, h: 22, path: 'hFlyR1', dur: '19s', delay: '-6s', flap: '0.5s' },
  { w: 38, h: 25, path: 'hFlyR2', dur: '16s', delay: '-3s', flap: '0.38s' },
  { w: 30, h: 20, path: 'hFlyR3', dur: '22s', delay: '-11s', flap: '0.46s' },
  { w: 36, h: 24, path: 'hFlyR4', dur: '18s', delay: '-8s', flap: '0.44s' },
  { w: 32, h: 21, path: 'hFlyR5', dur: '25s', delay: '-15s', flap: '0.4s' },
]

/** Activa la sección una sola vez, cuando entra en pantalla. */
export function useVisto<T extends Element>() {
  const ref = useRef<T>(null)
  const [visto, setVisto] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el || visto) return
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setVisto(true), { threshold: 0.35 })
    io.observe(el)
    return () => io.disconnect()
  }, [visto])
  return [ref, visto] as const
}

/** Si la sección está en pantalla ahora mismo (para no sonar cuando no se ve). */
export function useEnPantalla(ref: RefObject<HTMLElement | null>) {
  const enPantalla = useRef(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => { enPantalla.current = e.isIntersecting }, { threshold: 0.25 })
    io.observe(el)
    return () => io.disconnect()
  }, [ref])
  return enPantalla
}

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

/** Cuánto debe estar fuera de pantalla (más el margen) una zona antes de pausar sus animaciones. */
const PAUSA_TRAS_MS = 2000
/** Margen para reanudar antes de que la zona entre a la vista (y pausarla después de que salga). */
const MARGEN_REANUDAR = '50% 0px'

/**
 * Pausa las animaciones de un elemento y de todo lo que tiene dentro mientras no está en pantalla
 * (atributo `data-pausa`, regla en index.css). Fuera de pantalla el navegador no delega estas animaciones
 * a la tarjeta gráfica: las calcula en cada cuadro y, en celulares lentos (p. ej. el visor de
 * WhatsApp), la página se traba aunque no se vean. Solo para decoración en bucle (nubes, ramos,
 * destellos, mariposas): lo que va sincronizado con sonidos (prendas, sellos, la intro) no se pausa.
 */
export function usePausaFueraDePantalla<T extends HTMLElement>(activa = true) {
  const ref = useRef<T>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    // Inactiva (p. ej. el hero mientras dura su apertura, sincronizada con sonidos): no pausa nada.
    if (!activa) {
      el.removeAttribute('data-pausa')
      return
    }
    // Se reanuda media pantalla antes de que se vea (reactivar sus animaciones cuesta un cuadro largo:
    // mejor que no caiga cuando aparece) y se pausa solo tras PAUSA_TRAS_MS fuera: en un desplazamiento
    // rápido de ida y vuelta ya no se pausa y reanuda varias veces (se notaba como tirones).
    let espera = 0
    const io = new IntersectionObserver(([e]) => {
      clearTimeout(espera)
      if (e.isIntersecting) el.removeAttribute('data-pausa')
      else espera = window.setTimeout(() => el.setAttribute('data-pausa', ''), PAUSA_TRAS_MS)
    }, { rootMargin: MARGEN_REANUDAR })
    io.observe(el)
    return () => {
      clearTimeout(espera)
      io.disconnect()
      el.removeAttribute('data-pausa')
    }
  }, [activa])
  return ref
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

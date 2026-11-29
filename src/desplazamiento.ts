/*
 * Quién se desplaza: el documento (lo normal) o, en los visores dentro de apps, el <body>.
 *
 * En el visor de WhatsApp (una WebView de Android) la barra de arriba se oculta y reaparece al desplazar
 * el documento, y la página cambia de tamaño en varios pasos (692 → 704 → 717 → … → 752 px): cada paso
 * obliga a volver a pintar toda la pantalla y daba tirones de 130–320 ms a mitad del desplazamiento.
 * Si lo que se desplaza es el <body> (con <html> sin desplazamiento), la app no se entera, la barra se
 * queda quieta y la página nunca cambia de tamaño. CSS en index.css (`html.desplaza-dentro`).
 * En Chrome, Safari, etc. no se toca nada: allí ocultar la barra es barato y se espera que pase.
 *
 * Todo lo que lea o mueva el desplazamiento de la página pasa por aquí (no por window.scrollY/scrollTo).
 * Para bloquearlo (modales, la entrada) basta `document.body.style.overflow = 'hidden'` en los dos modos.
 */

/** Visor dentro de una app: WhatsApp (WA4A), cualquier WebView de Android ("; wv)"), Facebook, Instagram. */
export const DESPLAZA_DENTRO = /WA4A\/|; wv\)|FBAN|FBAV|Instagram/i.test(navigator.userAgent)

/** Activa el modo (llamar una vez, al arrancar). */
export function prepararDesplazamiento() {
  if (DESPLAZA_DENTRO) document.documentElement.classList.add('desplaza-dentro')
}

/** El elemento que se desplaza. */
export const desplazable = (): Element =>
  DESPLAZA_DENTRO ? document.body : (document.scrollingElement ?? document.documentElement)

/** Cuánto se ha desplazado la página (px). */
export const posicionScroll = () => desplazable().scrollTop

/** Lleva la página a `top` (px). */
export const irAPosicion = (top: number, behavior: ScrollBehavior = 'auto') => desplazable().scrollTo({ top, behavior })

/** Escucha el desplazamiento de la página; devuelve cómo dejar de escuchar. */
export function alDesplazar(fn: () => void) {
  const blanco: EventTarget = DESPLAZA_DENTRO ? document.body : window
  blanco.addEventListener('scroll', fn, { passive: true })
  return () => blanco.removeEventListener('scroll', fn)
}

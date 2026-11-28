/*
 * Las hojas de estilo del build no bloquean el primer pintado (vea cssSinBloquear en vite.config.ts): se
 * aplican solas al llegar. Hasta entonces App muestra la pantalla de carga, que tiene sus estilos en
 * index.html; así la entrada nunca se ve sin estilos. En desarrollo no hay hojas diferidas.
 */

const diferidas = [...document.querySelectorAll<HTMLLinkElement>('link[data-css-diferido]')]

/** Si las hojas ya están aplicadas (rel="stylesheet" y con sus reglas). */
const aplicada = (l: HTMLLinkElement) => l.rel === 'stylesheet' && !!l.sheet

let listo = diferidas.every(aplicada)
/** Si el CSS ya está aplicado. */
export const cssCargado = () => listo

/**
 * Se cumple cuando todas están aplicadas. Al llegar el preload, su onload (en el HTML) la cambia a
 * stylesheet; aplicarla toma unos milisegundos y no hay otro evento que lo avise, así que se mira en cada
 * cuadro. Si una falla, o pasan 10 s, sigue igual (mejor que quedarse en la pantalla de carga).
 */
const esperar = (l: HTMLLinkElement) =>
  new Promise<void>((ok) => {
    const mirar = () => (aplicada(l) ? ok() : requestAnimationFrame(mirar))
    if (l.rel === 'stylesheet') return mirar()
    l.addEventListener('load', () => requestAnimationFrame(mirar), { once: true })
    l.addEventListener('error', () => ok(), { once: true })
  })

export const cssListo: Promise<void> = Promise.race([
  Promise.all(diferidas.map(esperar)).then(() => undefined),
  new Promise<void>((ok) => window.setTimeout(ok, 10000)),
]).then(() => {
  listo = true
})

/*
 * Las hojas de estilo del build no bloquean el primer pintado (vea cssSinBloquear en vite.config.ts): se
 * aplican solas al llegar. Hasta entonces App muestra la pantalla de carga, que tiene sus estilos en
 * index.html; así la entrada nunca se ve sin estilos. En desarrollo no hay hojas diferidas.
 *
 * Para saber si ya se aplicaron se mira el resultado, no los eventos de los <link>: cada hoja define una
 * marca en :root (--xv-css en index.css, --xv-css-hero en hero.css) y se revisa cada 40 ms con
 * temporizadores (no con requestAnimationFrame, que algunos visores pausan). Si algo fallara, a los
 * ESPERA_MAXIMA_MS se sigue igual: más vale ver la entrada que quedarse en la pantalla de carga.
 */

const ESPERA_MAXIMA_MS = 3000
const MARCAS = ['--xv-css', '--xv-css-hero']

const hayDiferidas = !!document.querySelector('link[data-css-diferido]')
const aplicadas = () => {
  const estilo = getComputedStyle(document.documentElement)
  return MARCAS.every((m) => estilo.getPropertyValue(m).trim() !== '')
}

let listo = !hayDiferidas || aplicadas()
/** Si el CSS ya está aplicado. */
export const cssCargado = () => listo

/** Se cumple cuando el CSS está aplicado (o a los ESPERA_MAXIMA_MS). */
export const cssListo: Promise<void> = new Promise<void>((ok) => {
  if (listo) return ok()
  const desde = performance.now()
  const mirar = () => (aplicadas() || performance.now() - desde > ESPERA_MAXIMA_MS ? ok() : window.setTimeout(mirar, 40))
  mirar()
}).then(() => {
  listo = true
  window.__xvTiempos?.marcar('css aplicado')
})

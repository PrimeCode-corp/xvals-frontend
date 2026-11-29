/**
 * Descarga y decodifica imágenes por adelantado, en ratos libres y de a una (para no competir con lo que se
 * está animando). Las secciones montan parte de su contenido recién al entrar en pantalla: sin esto, sus
 * imágenes grandes se decodificaban y rasterizaban justo en medio del desplazamiento, con cuadros de hasta
 * 350 ms en el visor de WhatsApp aunque el hilo principal estuviera libre (medido con el panel de rendimiento).
 * Cada URL se procesa una sola vez por página.
 */
const hechas = new Set<string>()
const cola: string[] = []
let trabajando = false

const enReposo = (f: () => void) =>
  window.requestIdleCallback ? window.requestIdleCallback(f, { timeout: 1500 }) : window.setTimeout(f, 120)

function siguiente() {
  const src = cola.shift()
  if (!src) {
    trabajando = false
    return
  }
  enReposo(() => {
    const i = new Image()
    i.decoding = 'async'
    i.src = src
    const listo = () => siguiente()
    if (i.decode) i.decode().then(listo, listo)
    else {
      i.onload = listo
      i.onerror = listo
    }
  })
}

export function predecodificar(urls: string[]) {
  for (const u of urls) {
    if (!u || hechas.has(u)) continue
    hechas.add(u)
    cola.push(u)
  }
  if (!trabajando && cola.length) {
    trabajando = true
    siguiente()
  }
}

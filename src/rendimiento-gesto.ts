/*
 * Activación del panel de rendimiento (src/rendimiento.ts) sin tocar el enlace: `perf` en la URL, o el gesto
 * secreto (5 toques seguidos al botón de sonido), que queda guardado en este navegador hasta repetirlo.
 * Archivo aparte y mínimo: el panel en sí se descarga solo cuando se activa.
 */
const CLAVE = 'xv-perf'

const guardado = () => {
  try { return localStorage.getItem(CLAVE) === '1' } catch { return false }
}

let iniciado = false
function mostrar() {
  if (iniciado) return
  iniciado = true
  void import('./rendimiento').then((m) => m.iniciarRendimiento())
}

/** Al cargar: muestra el panel si el enlace trae `perf` o si se activó antes con el gesto. */
export function iniciarRendimientoSiCorresponde() {
  if (new URLSearchParams(window.location.search).has('perf') || guardado()) mostrar()
  // El botón de sonido avisa con este evento tras los 5 toques.
  window.addEventListener('xv:rendimiento', alternarRendimiento)
}

/** El gesto: lo activa (y lo recuerda) o lo quita (recargando la página). */
function alternarRendimiento() {
  if (guardado() || iniciado) {
    try { localStorage.removeItem(CLAVE) } catch { /* sin almacenamiento */ }
    window.location.reload()
    return
  }
  try { localStorage.setItem(CLAVE, '1') } catch { /* sin almacenamiento: dura hasta recargar */ }
  mostrar()
}

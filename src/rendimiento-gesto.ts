/*
 * Activación del panel de rendimiento (src/rendimiento.ts) con el gesto secreto: 5 toques (o clics) seguidos
 * al botón de sonido, en celular o en PC. Queda guardado en este navegador hasta repetir el gesto.
 * Archivo aparte y mínimo: el panel en sí se descarga solo cuando se activa.
 * Solo con VITE_DEBUG=true: sin eso, el build ni siquiera incluye el panel (la condición es constante y
 * el import dinámico se elimina).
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

/** Al cargar: muestra el panel si se activó antes con el gesto. */
export function iniciarRendimientoSiCorresponde() {
  if (import.meta.env.VITE_DEBUG !== 'true') return
  if (guardado()) mostrar()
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

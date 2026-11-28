/*
 * Diagnóstico de la carga (solo con VITE_DEBUG=true): con `?diag` en el enlace se muestra en una esquina cuándo ocurrió cada paso
 * (ms desde que se abrió la página). Sirve para saber, si alguna vez la carga tarda, si fue el backend
 * (datos), el CSS o el JS. Los pasos los marca window.__xvTiempos (definido en index.html).
 */

declare global {
  interface Window {
    __xvTiempos?: { lista: [string, number][]; marcar: (que: string) => void }
  }
}

export function iniciarDiagnostico() {
  window.__xvTiempos?.marcar('JS de la app listo')
  if (import.meta.env.VITE_DEBUG !== 'true' || !new URLSearchParams(window.location.search).has('diag')) return
  const panel = document.createElement('pre')
  panel.style.cssText =
    'position:fixed;left:6px;bottom:6px;z-index:9999;margin:0;padding:6px 8px;border-radius:6px;' +
    'background:rgba(0,0,0,.75);color:#fff;font:11px/1.35 monospace;pointer-events:none;white-space:pre'
  document.body.append(panel)
  const pintar = () => {
    panel.textContent = (window.__xvTiempos?.lista ?? []).map(([que, ms]) => `${String(ms).padStart(6)} ms  ${que}`).join(String.fromCharCode(10))
  }
  pintar()
  window.setInterval(pintar, 500)
}

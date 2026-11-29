/*
 * Diagnóstico de rendimiento: tras el gesto secreto (5 toques o clics seguidos al botón de sonido; vea
 * rendimiento-gesto.ts) se muestra un panel con datos del dispositivo (hilos, memoria, GPU, red) y, en vivo,
 * los cuadros por segundo, los cuadros perdidos, las tareas largas y en qué se fue el tiempo de los cuadros
 * lentos. Sirve para ver por qué se entrecorta en un teléfono concreto (p. ej. en el visor de WhatsApp) sin
 * conectarlo a un computador. Se carga aparte (import dinámico): si no se activa, no se descarga.
 * TODO: limitarlo a VITE_DEBUG=true cuando termine el diagnóstico.
 */

const SALTO = String.fromCharCode(10)
/** Un cuadro más largo que esto ya se nota (a 60 Hz cada cuadro dura ~16.7 ms). */
const CUADRO_LENTO_MS = 34

type CuadroLargo = { inicio: number; duracion: number; bloqueo: number; estiloYLayout: number; scripts: string }

function datosDelDispositivo(): string[] {
  const n = navigator as Navigator & {
    deviceMemory?: number
    connection?: { effectiveType?: string; downlink?: number; rtt?: number; saveData?: boolean }
    userAgentData?: { brands?: { brand: string; version: string }[]; mobile?: boolean; platform?: string }
  }
  let gpu = 'sin WebGL'
  try {
    const c = document.createElement('canvas')
    const gl = (c.getContext('webgl') ?? c.getContext('experimental-webgl')) as WebGLRenderingContext | null
    if (gl) {
      const ext = gl.getExtension('WEBGL_debug_renderer_info')
      gpu = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER))
      if (/swiftshader|llvmpipe|software|microsoft basic/i.test(gpu)) gpu += '  ⚠ SIN ACELERACIÓN (dibuja la CPU)'
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    }
  } catch {
    gpu = 'error al consultar'
  }
  const ua = navigator.userAgent
  // El visor de WhatsApp en Android se identifica con "WA4A/<versión>" al final del user agent.
  const visor = /WhatsApp|WA4A\//i.test(ua) ? 'visor de WhatsApp' : /; wv\)/.test(ua) ? 'WebView (visor de una app)' : /FBAN|FBAV|Instagram/i.test(ua) ? 'Facebook/Instagram' : 'navegador'
  const red = n.connection
  const marcas = n.userAgentData?.brands?.filter((b) => !/not.a.brand/i.test(b.brand)).map((b) => `${b.brand} ${b.version}`).join(', ')
  return [
    'DISPOSITIVO',
    `hilos de CPU: ${navigator.hardwareConcurrency ?? '?'} · memoria: ${n.deviceMemory ?? '?'} GB`,
    `pantalla ${screen.width}×${screen.height} · ventana ${innerWidth}×${innerHeight} · densidad ${devicePixelRatio}`,
    `abierto en: ${visor}${marcas ? ` (${marcas})` : ''}`,
    `GPU: ${gpu}`,
    `red: ${red ? `${red.effectiveType ?? '?'} · ${red.downlink ?? '?'} Mb/s · latencia ${red.rtt ?? '?'} ms${red.saveData ? ' · ahorro de datos' : ''}` : 'sin datos'}`,
    `movimiento reducido: ${matchMedia('(prefers-reduced-motion: reduce)').matches ? 'sí' : 'no'}`,
    `UA: ${ua}`,
  ]
}

export function iniciarRendimiento() {
  // Cuadros: medidos con requestAnimationFrame; se separan los que caen mientras se desplaza.
  let ultimo = performance.now()
  let ultimoScroll = -1e9
  let enVentana = { cuadros: 0, lentos: 0, peor: 0 }
  const total = { cuadros: 0, lentos: 0, peor: 0, lentosScroll: 0, cuadrosScroll: 0, peorScroll: 0 }
  addEventListener('scroll', () => { ultimoScroll = performance.now() }, { passive: true })
  const cuadro = (t: number) => {
    const d = t - ultimo
    ultimo = t
    const desplazando = t - ultimoScroll < 200
    enVentana.cuadros++
    total.cuadros++
    if (desplazando) total.cuadrosScroll++
    if (d > CUADRO_LENTO_MS && !document.hidden) {
      enVentana.lentos++
      total.lentos++
      if (desplazando) total.lentosScroll++
    }
    enVentana.peor = Math.max(enVentana.peor, d)
    if (d < 1000) total.peor = Math.max(total.peor, d)
    if (desplazando && d < 1000) total.peorScroll = Math.max(total.peorScroll, d)
    requestAnimationFrame(cuadro)
  }
  requestAnimationFrame(cuadro)

  // Tareas largas (>50 ms en el hilo principal) y cuadros largos con su desglose (Chrome 123+).
  const tareas = { n: 0, ms: 0 }
  const cuadrosLargos: CuadroLargo[] = []
  try {
    new PerformanceObserver((l) => {
      for (const e of l.getEntries()) { tareas.n++; tareas.ms += e.duration }
    }).observe({ type: 'longtask', buffered: true })
  } catch { /* no disponible */ }
  let hayLoaf = false
  try {
    new PerformanceObserver((l) => {
      for (const e of l.getEntries() as (PerformanceEntry & { blockingDuration: number; styleAndLayoutStart: number; renderStart: number; scripts: { invoker?: string; sourceURL?: string; sourceFunctionName?: string; duration: number }[] })[]) {
        const scripts = [...e.scripts].sort((a, b) => b.duration - a.duration).slice(0, 2)
          .map((s) => `${s.sourceFunctionName || s.invoker || '?'}@${(s.sourceURL || '').split('/').pop()?.slice(0, 24)} ${Math.round(s.duration)}ms`).join(', ')
        cuadrosLargos.push({
          inicio: e.startTime,
          duracion: e.duration,
          bloqueo: e.blockingDuration,
          estiloYLayout: e.styleAndLayoutStart ? e.startTime + e.duration - e.styleAndLayoutStart : 0,
          scripts,
        })
      }
    }).observe({ type: 'long-animation-frame', buffered: true })
    hayLoaf = true
  } catch { /* no disponible */ }

  // Panel
  const panel = document.createElement('div')
  panel.style.cssText =
    'position:fixed;left:4px;right:4px;bottom:4px;z-index:99999;max-height:46vh;overflow:auto;padding:6px 8px;border-radius:8px;' +
    'background:rgba(0,0,0,.82);color:#fff;font:10.5px/1.35 monospace;white-space:pre-wrap;word-break:break-all'
  const barra = document.createElement('div')
  barra.style.cssText = 'display:flex;gap:6px;margin-bottom:4px'
  const boton = (texto: string, accion: () => void) => {
    const b = document.createElement('button')
    b.textContent = texto
    b.style.cssText = 'font:11px monospace;padding:3px 8px;border-radius:5px;border:0;background:#f0a7be;color:#000'
    b.addEventListener('click', accion)
    barra.append(b)
    return b
  }
  const texto = document.createElement('div')
  let minimizado = false
  const copiar = boton('Copiar', async () => {
    const t = texto.textContent ?? ''
    try {
      await navigator.clipboard.writeText(t)
    } catch {
      const a = document.createElement('textarea')
      a.value = t
      document.body.append(a)
      a.select()
      document.execCommand('copy')
      a.remove()
    }
    copiar.textContent = '¡Copiado!'
    setTimeout(() => { copiar.textContent = 'Copiar' }, 1500)
  })
  boton('Reiniciar', () => {
    Object.assign(total, { cuadros: 0, lentos: 0, peor: 0, lentosScroll: 0, cuadrosScroll: 0, peorScroll: 0 })
    tareas.n = 0
    tareas.ms = 0
    cuadrosLargos.length = 0
  })
  boton('–', () => { minimizado = !minimizado; texto.style.display = minimizado ? 'none' : '' })
  panel.append(barra, texto)
  document.body.append(panel)

  const dispositivo = datosDelDispositivo()
  const inicio = performance.now()
  const pintar = () => {
    const mem = (performance as Performance & { memory?: { usedJSHeapSize: number; jsHeapSizeLimit: number } }).memory
    const peores = [...cuadrosLargos].sort((a, b) => b.duracion - a.duracion).slice(0, 4)
    const lineas = [
      `EN VIVO (último segundo) · ${Math.round((performance.now() - inicio) / 1000)} s desde que se abrió`,
      `fps ${enVentana.cuadros} · cuadros lentos (>${CUADRO_LENTO_MS} ms) ${enVentana.lentos} · peor ${Math.round(enVentana.peor)} ms`,
      'ACUMULADO (Reiniciar lo pone en cero)',
      `cuadros lentos ${total.lentos} de ${total.cuadros} · peor ${Math.round(total.peor)} ms`,
      `al desplazar: lentos ${total.lentosScroll} de ${total.cuadrosScroll} · peor ${Math.round(total.peorScroll)} ms`,
      `tareas largas (>50 ms): ${tareas.n} · ${Math.round(tareas.ms)} ms en total`,
      hayLoaf ? `cuadros largos registrados: ${cuadrosLargos.length}${peores.length ? ' · los peores:' : ''}` : 'desglose de cuadros largos: no disponible en este navegador',
      ...peores.map((c) => `  ${Math.round(c.inicio / 1000)}s: ${Math.round(c.duracion)} ms (bloqueo ${Math.round(c.bloqueo)}, estilo+layout+pintado ${Math.round(c.estiloYLayout)})${c.scripts ? ' · ' + c.scripts : ''}`),
      `memoria JS: ${mem ? `${Math.round(mem.usedJSHeapSize / 1048576)} de ${Math.round(mem.jsHeapSizeLimit / 1048576)} MB` : 'sin datos'}`,
      '',
      ...dispositivo,
    ]
    texto.textContent = lineas.join(SALTO)
    enVentana = { cuadros: 0, lentos: 0, peor: 0 }
  }
  pintar()
  setInterval(pintar, 1000)
}

/**
 * Efectos de sonido sintetizados con Web Audio (sin archivos).
 *
 * Los navegadores sólo dejan sonar audio después de un gesto del usuario, así que
 * `iniciarAudio()` debe llamarse dentro de un click (la pantalla de entrada).
 * `prepararAudio()` crea antes el contexto (nace en pausa) y genera la reverb y el ruido, mientras se
 * ve la entrada: así el toque solo reanuda el audio y no se traba la escena que arranca con él.
 * Antes del toque, o si el navegador no tiene Web Audio, todas las funciones son mudas.
 */
import { ES_MOVIL } from './pantalla'

let ctx: AudioContext | null = null
let salida: GainNode | null = null
let ruido: AudioBuffer | null = null
let maestro: GainNode | null = null
let reverb: ConvolverNode | null = null
let silenciado = false

/** Contexto y bus de salida (con reverb), para la música de fondo. Nulos antes de `iniciarAudio()`. */
export const audio = () => (ctx && salida ? { ctx, salida } : null)
/** Contexto y bus maestro (sin reverb, respeta el silencio), para música grabada. */
export const audioMaestro = () => (ctx && maestro ? { ctx, maestro } : null)

export const estaSilenciado = () => silenciado

/** Silencia o reactiva todo el audio (efectos y música) con un fundido corto. */
export function silenciar(valor: boolean) {
  silenciado = valor
  if (!ctx || !maestro) return
  const t = ctx.currentTime
  maestro.gain.cancelScheduledValues(t)
  maestro.gain.setValueAtTime(maestro.gain.value, t)
  maestro.gain.linearRampToValueAtTime(valor ? 0 : 1, t + 0.25)
}

/** Volumen general (0–1). */
const VOLUMEN = 0.55
/** En el celular todo (música y efectos) sale a este nivel: con el volumen del teléfono alto, su altavoz saturaba. */
const NIVEL_MOVIL = 0.4
/** En el celular los efectos además suenan a esta proporción (respecto a la música): eran lo que más saturaba. */
const EFECTOS_MOVIL = 0.5
/** En el celular a los efectos se les quitan los agudos sobre esta frecuencia (Hz): las campanitas llegan a ~19 kHz y un altavoz pequeño los rasga. */
const AGUDOS_MOVIL = 6500

/** Escala pentatónica aguda (Do mayor): suena "mágica" en cualquier combinación. */
const ESCALA = [1046.5, 1174.66, 1318.51, 1567.98, 1760, 2093, 2349.32, 2637.02, 3135.96, 3520]

/**
 * Crea el contexto y la cadena de audio, una sola vez. Puede llamarse antes del gesto del usuario: el
 * contexto queda en pausa hasta `iniciarAudio()`. Con `conBuferes` también genera la reverb y el ruido
 * (lo pesado, ~100 ms o más en un celular): para hacerlo en un rato libre de la entrada.
 */
export function prepararAudio(conBuferes = true): AudioContext | null {
  if (ctx) {
    if (conBuferes) generarBuferes()
    return ctx
  }
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!AC) return null
  ctx = new AC()

  // Cadena: sonidos → salida → (seco + reverb) → [celular: sin agudos extremos] → maestro (silencio)
  //   → [celular: sin graves y más bajo] → altavoces. La música entra directo al maestro.
  // (Sin DynamicsCompressor: aplica su propia ganancia de compensación y el resultado sonaba más fuerte.)
  maestro = ctx.createGain()
  maestro.gain.value = silenciado ? 0 : 1
  if (ES_MOVIL) {
    // El altavoz de un teléfono no reproduce los graves: solo lo hacen vibrar de más y se distorsiona con el
    // volumen alto. Se cortan por debajo de ~220 Hz (dos filtros: caída más firme) y todo sale más bajo.
    const corte = () => {
      const f = ctx!.createBiquadFilter()
      f.type = 'highpass'
      f.frequency.value = 220
      f.Q.value = 0.7
      return f
    }
    const nivel = ctx.createGain()
    nivel.gain.value = NIVEL_MOVIL
    maestro.connect(corte()).connect(corte()).connect(nivel).connect(ctx.destination)
  } else maestro.connect(ctx.destination)
  salida = ctx.createGain()
  salida.gain.value = ES_MOVIL ? VOLUMEN * EFECTOS_MOVIL : VOLUMEN
  reverb = ctx.createConvolver()
  const mojado = ctx.createGain()
  mojado.gain.value = 0.45
  // Los efectos (con su reverb) llegan al maestro; en el celular, antes, sin los agudos más altos
  let efectos: AudioNode = maestro
  if (ES_MOVIL) {
    const f = ctx.createBiquadFilter()
    f.type = 'lowpass'
    f.frequency.value = AGUDOS_MOVIL
    f.Q.value = 0.7
    f.connect(maestro)
    efectos = f
  }
  salida.connect(efectos)
  salida.connect(reverb).connect(mojado).connect(efectos)

  // Si la pestaña queda oculta, se pausa todo (incluida la música) y se reanuda al volver.
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return
    if (document.hidden) void ctx.suspend()
    else void ctx.resume()
  })

  if (conBuferes) generarBuferes()
  return ctx
}

/** Reverb y ruido (una vez). Sin ellos la reverb no suena y los efectos con ruido se omiten. */
function generarBuferes() {
  if (!ctx || !reverb || ruido) return
  reverb.buffer = impulsoReverb(ctx, 2.6)
  ruido = bufferRuido(ctx, 2)
}

/**
 * Habilita el sonido. Debe llamarse dentro del gesto del usuario (el toque de la entrada). Aquí solo se
 * hace lo liviano: si los búferes no se generaron antes, se generan después de pintar la respuesta al
 * toque (si no, retrasarían esa respuesta: INP).
 */
export function iniciarAudio() {
  const c = prepararAudio(false)
  if (!c) return
  if (!ruido) requestAnimationFrame(() => window.setTimeout(generarBuferes, 0))
  // Desbloqueo en iOS: reproducir algo (silencioso) dentro del gesto.
  const s = c.createBufferSource()
  s.buffer = c.createBuffer(1, 1, c.sampleRate)
  s.connect(c.destination)
  s.start()
  void c.resume()
}

function impulsoReverb(c: AudioContext, segundos: number) {
  const n = Math.floor(c.sampleRate * segundos)
  const b = c.createBuffer(2, n, c.sampleRate)
  for (let canal = 0; canal < 2; canal++) {
    const d = b.getChannelData(canal)
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3
  }
  return b
}

function bufferRuido(c: AudioContext, segundos: number) {
  const n = Math.floor(c.sampleRate * segundos)
  const b = c.createBuffer(1, n, c.sampleRate)
  const d = b.getChannelData(0)
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1
  return b
}

function panear(c: AudioContext, pan: number) {
  if (typeof c.createStereoPanner !== 'function') return c.createGain()
  const p = c.createStereoPanner()
  p.pan.value = Math.max(-1, Math.min(1, pan))
  return p
}

/** Campanita: seno + parcial inarmónico, con caída exponencial. */
function campana(t: number, freq: number, { dur = 1.2, vol = 0.12, pan = 0 } = {}) {
  if (!ctx || ctx.state !== 'running' || !salida) return
  const p = panear(ctx, pan)
  p.connect(salida)
  for (const [mult, peso] of [[1, 1], [2.76, 0.35], [5.4, 0.12]] as const) {
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.type = 'sine'
    o.frequency.value = freq * mult
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(vol * peso, t + 0.006)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur / mult ** 0.5)
    o.connect(g).connect(p)
    o.start(t)
    o.stop(t + dur + 0.05)
  }
}

/** Ruido filtrado con envolvente (brillo, soplo, roce). */
function soplo(
  t: number,
  dur: number,
  { tipo = 'bandpass' as BiquadFilterType, desde = 6000, hasta = 6000, q = 1, vol = 0.05, ataque = 0.3, panDesde = 0, panHasta = 0 } = {},
) {
  if (!ctx || ctx.state !== 'running' || !salida || !ruido) return
  const s = ctx.createBufferSource()
  s.buffer = ruido
  s.loop = true
  const f = ctx.createBiquadFilter()
  f.type = tipo
  f.Q.value = q
  f.frequency.setValueAtTime(desde, t)
  f.frequency.exponentialRampToValueAtTime(hasta, t + dur)
  const g = ctx.createGain()
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(vol, t + dur * ataque)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  const p = panear(ctx, panDesde)
  if (p instanceof StereoPannerNode) {
    p.pan.setValueAtTime(panDesde, t)
    p.pan.linearRampToValueAtTime(panHasta, t + dur)
  }
  s.connect(f).connect(g).connect(p).connect(salida)
  s.start(t, Math.random())
  s.stop(t + dur + 0.05)
}

const ahora = (retraso = 0) => (ctx ? ctx.currentTime + retraso : 0)
const azar = <T,>(xs: readonly T[]) => xs[Math.floor(Math.random() * xs.length)]

/**
 * Estela de polvo de hada: un soplo brillante que cruza el estéreo y un
 * reguero de campanitas que van subiendo mientras se dibuja el trayecto.
 */
export function polvoDeHada({ retraso = 0, dur = 1.2, panDesde = -0.7, panHasta = 0.6 } = {}) {
  if (!ctx || ctx.state !== 'running') return
  const t0 = ahora(retraso)
  soplo(t0, dur + 0.3, { desde: 4500, hasta: 9000, q: 0.8, vol: 0.035, ataque: 0.35, panDesde, panHasta })
  const n = 16
  for (let i = 0; i < n; i++) {
    const avance = i / (n - 1)
    const t = Math.max(0, t0 + avance * dur + (Math.random() - 0.5) * 0.05)
    const tramo = Math.floor(avance * (ESCALA.length - 4))
    const freq = ESCALA[tramo + Math.floor(Math.random() * 4)]
    campana(t, freq, { dur: 0.9, vol: 0.05 + Math.random() * 0.03, pan: panDesde + (panHasta - panDesde) * avance })
  }
}

/** Destellito suelto (estrellas que aparecen). */
export function centelleo({ retraso = 0, pan = 0.4 } = {}) {
  if (!ctx || ctx.state !== 'running') return
  const t = ahora(retraso)
  campana(t, azar(ESCALA.slice(6)), { dur: 1, vol: 0.07, pan })
  campana(t + 0.07, azar(ESCALA.slice(7)), { dur: 0.8, vol: 0.05, pan })
}

/** Ráfaga mágica: arpegio ascendente rápido + chispa de ruido. */
export function rafaga({ retraso = 0, pan = 0.5 } = {}) {
  if (!ctx || ctx.state !== 'running') return
  const t = ahora(retraso)
  soplo(t, 0.7, { tipo: 'highpass', desde: 5000, hasta: 9000, vol: 0.05, ataque: 0.1, panDesde: pan, panHasta: pan })
  ESCALA.slice(3).forEach((f, i) => campana(t + i * 0.035, f, { dur: 1.4, vol: 0.07, pan: pan + (Math.random() - 0.5) * 0.3 }))
}

/** El candado se suelta: "clac" metálico corto + campanita. */
export function candado({ retraso = 0 } = {}) {
  if (!ctx || ctx.state !== 'running' || !salida) return
  const t = ahora(retraso)
  soplo(t, 0.05, { tipo: 'highpass', desde: 2500, hasta: 2500, vol: 0.16, ataque: 0.05, panDesde: 0.5, panHasta: 0.5 })
  soplo(t + 0.07, 0.04, { tipo: 'bandpass', desde: 3800, hasta: 3800, q: 4, vol: 0.12, ataque: 0.05, panDesde: 0.5, panHasta: 0.5 })
  campana(t + 0.08, 1567.98, { dur: 1.1, vol: 0.06, pan: 0.5 })
}

/** La tapa del libro gira: soplo grave que se abre y se desplaza a la izquierda. */
export function abrirLibro({ retraso = 0 } = {}) {
  if (!ctx || ctx.state !== 'running') return
  const t = ahora(retraso)
  soplo(t, 1.3, { tipo: 'lowpass', desde: 350, hasta: 2200, q: 0.7, vol: 0.13, ataque: 0.45, panDesde: 0.4, panHasta: -0.5 })
  soplo(t + 0.35, 1.2, { tipo: 'lowpass', desde: 500, hasta: 2600, q: 0.7, vol: 0.06, ataque: 0.45, panDesde: 0.4, panHasta: -0.4 })
}

/** Aparece el botón: acorde suave de dos campanas. */
export function campanitaBoton({ retraso = 0 } = {}) {
  if (!ctx || ctx.state !== 'running') return
  const t = ahora(retraso)
  campana(t, 783.99, { dur: 1.8, vol: 0.06 })
  campana(t + 0.09, 1174.66, { dur: 1.8, vol: 0.05 })
  campana(t + 0.18, 1567.98, { dur: 1.6, vol: 0.04 })
}

/* ───────────── Pájaros ───────────── */

/**
 * Una nota de pájaro: silbido senoidal con barrido de frecuencia (`puntos`: pares
 * [segundos desde t, Hz]) y un vibrato rápido opcional que lo vuelve trino.
 */
function silbido(t: number, puntos: [number, number][], { vol = 0.035, pan = 0, vibrato = 0 } = {}) {
  if (!ctx || ctx.state !== 'running' || !salida) return
  const dur = puntos[puntos.length - 1][0]
  const o = ctx.createOscillator()
  o.type = 'sine'
  o.frequency.setValueAtTime(puntos[0][1], t)
  for (const [dt, f] of puntos.slice(1)) o.frequency.exponentialRampToValueAtTime(f, t + dt)

  if (vibrato > 0) {
    const lfo = ctx.createOscillator()
    const prof = ctx.createGain()
    lfo.frequency.value = 32 + Math.random() * 10
    prof.gain.value = vibrato
    lfo.connect(prof).connect(o.frequency)
    lfo.start(t)
    lfo.stop(t + dur + 0.02)
  }

  const g = ctx.createGain()
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.015, dur * 0.25))
  g.gain.setValueAtTime(vol, t + dur * 0.6)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  const p = panear(ctx, pan)
  o.connect(g).connect(p).connect(salida)
  o.start(t)
  o.stop(t + dur + 0.02)
}

const varia = (x: number, cuanto = 0.06) => x * (1 + (Math.random() - 0.5) * 2 * cuanto)

/** Frases de canto: cada una agenda sus notas desde `t` y devuelve cuánto dura. */
const FRASES: ((t: number, pan: number, tono: number) => number)[] = [
  // "tuit-tuit-tuit": silbidos cortos ascendentes
  (t, pan, k) => {
    const n = 2 + Math.floor(Math.random() * 2)
    for (let i = 0; i < n; i++) {
      const ti = t + i * varia(0.16)
      silbido(ti, [[0, 2600 * k], [0.035, 4100 * k], [0.075, 3500 * k]], { pan, vol: 0.03 })
    }
    return n * 0.16
  },
  // trino: notas muy rápidas que bajan un poco
  (t, pan, k) => {
    const n = 7 + Math.floor(Math.random() * 5)
    for (let i = 0; i < n; i++) {
      const f = (4300 - i * 60) * k
      silbido(t + i * 0.05, [[0, f], [0.018, f * 1.12], [0.038, f * 0.95]], { pan, vol: 0.022 })
    }
    return n * 0.05
  },
  // "fiu-fi": silbido largo que cae y un pío final
  (t, pan, k) => {
    silbido(t, [[0, 4200 * k], [0.22, 2500 * k]], { pan, vol: 0.028 })
    silbido(t + 0.3, [[0, 3000 * k], [0.06, 4300 * k]], { pan, vol: 0.026 })
    return 0.38
  },
  // gorjeo: una nota ondulante con vibrato
  (t, pan, k) => {
    silbido(t, [[0, 3200 * k], [0.12, 3800 * k], [0.32, 3400 * k]], { pan, vol: 0.022, vibrato: 260 * k })
    return 0.32
  },
]

/** Un pájaro canta una frase; a veces repite o le responde otro desde el lado opuesto. */
function canto() {
  if (!ctx || ctx.state !== 'running' || document.hidden) return
  const pan = (Math.random() < 0.5 ? -1 : 1) * (0.35 + Math.random() * 0.4)
  const tono = varia(1, 0.08)
  let t = ahora(0.02)
  const dur = azar(FRASES)(t, pan, tono)
  if (Math.random() < 0.35) azar(FRASES)(t + dur + varia(0.25, 0.3), pan, tono)
  if (Math.random() < 0.4) {
    t += dur + 0.5 + Math.random() * 0.6
    azar(FRASES)(t, -pan * varia(1, 0.2), varia(1, 0.1))
  }
}

let timerPajaros: number | undefined

/** Empieza el canto ambiental: un canto cada 3.5–8 s, el primero tras `retraso` ms. */
export function iniciarPajaros(retraso = 0) {
  detenerPajaros()
  const siguiente = (ms: number) => {
    timerPajaros = window.setTimeout(() => {
      canto()
      siguiente(3500 + Math.random() * 4500)
    }, ms)
  }
  siguiente(retraso)
}

export function detenerPajaros() {
  window.clearTimeout(timerPajaros)
  timerPajaros = undefined
}

/* ───────────── Ardilla ───────────── */

/** La ardilla está un poco a la izquierda del centro de la card. */
const PAN_ARDILLA = -0.12

/** "chk": chasquido corto (ruido filtrado) con un tono que sube, como el parloteo de una ardilla. */
function chk(t: number, { f = 2400, vol = 0.05, pan = PAN_ARDILLA } = {}) {
  soplo(t, 0.035, { tipo: 'bandpass', desde: f * 1.3, hasta: f * 1.1, q: 3, vol: vol * 0.9, ataque: 0.15, panDesde: pan, panHasta: pan })
  silbido(t, [[0, f * 0.8], [0.02, f * 1.15], [0.045, f]], { vol: vol * 0.6, pan })
}

/** Asoma la cara: parloteo curioso, dos "chk" que suben. */
export function ardillaCuriosa({ retraso = 0 } = {}) {
  if (!ctx || ctx.state !== 'running') return
  const t = ahora(retraso)
  chk(t, { f: 2200 })
  chk(t + 0.11, { f: 2650 })
}

/** Se asusta: chillido agudo "¡iik!" con vibrato. */
export function ardillaSusto({ retraso = 0 } = {}) {
  if (!ctx || ctx.state !== 'running') return
  const t = ahora(retraso)
  silbido(t, [[0, 2300], [0.04, 3500], [0.14, 2700]], { vol: 0.05, pan: PAN_ARDILLA, vibrato: 180 })
}

/** Roce rápido contra la tela del vestido al esconderse o salir. */
export function ardillaRoce({ retraso = 0 } = {}) {
  if (!ctx || ctx.state !== 'running') return
  const t = ahora(retraso)
  soplo(t, 0.16, { tipo: 'bandpass', desde: 2600, hasta: 1500, q: 0.9, vol: 0.05, ataque: 0.2, panDesde: PAN_ARDILLA - 0.1, panHasta: PAN_ARDILLA })
  soplo(t + 0.12, 0.12, { tipo: 'bandpass', desde: 3200, hasta: 1800, q: 0.9, vol: 0.035, ataque: 0.2, panDesde: PAN_ARDILLA, panHasta: PAN_ARDILLA })
}

/** Ya afuera: parloteo contento, varias notas rápidas que bajan. */
export function ardillaContenta({ retraso = 0 } = {}) {
  if (!ctx || ctx.state !== 'running') return
  const t = ahora(retraso)
  const notas = [2900, 2700, 2800, 2500, 2300]
  notas.forEach((f, i) => chk(t + i * 0.075 + (Math.random() - 0.5) * 0.01, { f, vol: 0.045 }))
}

/* ── Código de vestimenta ─────────────────────────────────────────── */

/** Roce de tela (prenda que se mece o se acomoda). */
export function roceTela({ retraso = 0, pan = 0, vol = 0.05 } = {}) {
  if (!ctx || ctx.state !== 'running') return
  const t = ahora(retraso)
  soplo(t, 0.32, { tipo: 'bandpass', desde: 1900, hasta: 750, q: 0.8, vol, ataque: 0.3, panDesde: pan - 0.08, panHasta: pan + 0.08 })
  soplo(t + 0.14, 0.22, { tipo: 'bandpass', desde: 2600, hasta: 1100, q: 0.9, vol: vol * 0.6, ataque: 0.25, panDesde: pan, panHasta: pan })
}

/** Prenda que cae al gancho: roce de tela y el "tic" metálico del gancho. */
export function prendaCuelga({ retraso = 0, pan = 0 } = {}) {
  if (!ctx || ctx.state !== 'running') return
  const t = ahora(retraso)
  roceTela({ retraso, pan, vol: 0.055 })
  soplo(t + 0.3, 0.03, { tipo: 'highpass', desde: 4200, hasta: 4200, vol: 0.06, ataque: 0.1, panDesde: pan, panHasta: pan })
  campana(t + 0.3, 2637.02, { dur: 0.4, vol: 0.028, pan })
}

/** Sello de lacre: golpe sordo que cae de tono, con un poco de cuerpo. */
export function golpeSello({ retraso = 0, pan = 0.35 } = {}) {
  if (!ctx || ctx.state !== 'running' || !salida) return
  const t = ahora(retraso)
  const o = ctx.createOscillator()
  const g = ctx.createGain()
  const p = panear(ctx, pan)
  o.type = 'sine'
  o.frequency.setValueAtTime(190, t)
  o.frequency.exponentialRampToValueAtTime(58, t + 0.16)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(0.2, t + 0.005)
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28)
  o.connect(g).connect(p).connect(salida)
  o.start(t)
  o.stop(t + 0.32)
  soplo(t, 0.09, { tipo: 'lowpass', desde: 1100, hasta: 300, vol: 0.12, ataque: 0.05, panDesde: pan, panHasta: pan })
}

/** Alfiler que prende una tela: tintineo muy breve y agudo. */
export function alfiler({ retraso = 0, pan = 0 } = {}) {
  if (!ctx || ctx.state !== 'running') return
  campana(ahora(retraso), azar(ESCALA.slice(5)), { dur: 0.45, vol: 0.022, pan })
}

/**
 * Raíz que crece enroscándose (a ambos lados del marco a la vez): crujido suave de hojas que sube
 * de tono mientras avanza, con chasquiditos de ramita repartidos a izquierda y derecha.
 */
export function crecerRaiz({ retraso = 0, dur = 0.5 } = {}) {
  if (!ctx || ctx.state !== 'running') return
  const t = ahora(retraso)
  for (const pan of [-0.75, 0.75]) {
    soplo(t, dur + 0.15, { tipo: 'bandpass', desde: 900, hasta: 2600, q: 1.1, vol: 0.03, ataque: 0.4, panDesde: pan, panHasta: pan * 0.8 })
  }
  const n = 7
  for (let i = 0; i < n; i++) {
    const pan = (i % 2 ? 1 : -1) * (0.55 + Math.random() * 0.25)
    const ti = t + (i / n) * dur + Math.random() * 0.03
    soplo(ti, 0.025, { tipo: 'bandpass', desde: 3000 + i * 250, hasta: 2600 + i * 250, q: 3, vol: 0.03, ataque: 0.2, panDesde: pan, panHasta: pan })
  }
}

/**
 * Se despliega el tendedero: desde las rosas de los extremos hacia el centro, roce de hojas y
 * un reguero de perlas que tintinean (campanitas suaves que van llegando al centro).
 */
export function desplegarTendal({ retraso = 0, dur = 1.4 } = {}) {
  if (!ctx || ctx.state !== 'running') return
  const t0 = ahora(retraso)
  for (const lado of [-1, 1]) {
    soplo(t0, dur, { tipo: 'bandpass', desde: 1400, hasta: 3200, q: 0.8, vol: 0.03, ataque: 0.25, panDesde: lado * 0.75, panHasta: lado * 0.1 })
  }
  const n = 10
  for (let i = 0; i < n; i++) {
    const avance = i / (n - 1)
    const lado = i % 2 ? 1 : -1
    // Con la curva del despliegue (rápida al inicio), las perlas se juntan al principio.
    const t = t0 + dur * (1 - Math.sqrt(1 - avance)) * 0.9
    campana(t, azar(ESCALA.slice(4, 9)), { dur: 0.6, vol: 0.022 + Math.random() * 0.01, pan: lado * (0.75 - avance * 0.6) })
  }
}

/** Cinta de leyenda que aparece: "fruf" corto de listón. */
export function cinta({ retraso = 0, pan = 0 } = {}) {
  if (!ctx || ctx.state !== 'running') return
  const t = ahora(retraso)
  soplo(t, 0.18, { tipo: 'bandpass', desde: 3200, hasta: 1600, q: 1.2, vol: 0.03, ataque: 0.2, panDesde: pan, panHasta: pan })
}

/* ── Confirma tu asistencia ───────────────────────────────────────── */

/** Las rosas que cubren el regalo salen volando: aleteo de pétalos que se abre hacia los lados. */
export function rosasVuelan({ retraso = 0, pan = 0.4 } = {}) {
  if (!ctx || ctx.state !== 'running') return
  const t = ahora(retraso)
  soplo(t, 0.9, { tipo: 'bandpass', desde: 1200, hasta: 4200, q: 0.7, vol: 0.05, ataque: 0.25, panDesde: pan - 0.15, panHasta: pan + 0.25 })
  for (let i = 0; i < 6; i++) {
    const p = pan + (Math.random() - 0.5) * 0.6
    soplo(t + i * 0.08 + Math.random() * 0.04, 0.12, { tipo: 'bandpass', desde: 2600, hasta: 1500, q: 1.4, vol: 0.025, ataque: 0.3, panDesde: p, panHasta: p })
  }
  centelleo({ retraso: retraso + 0.45, pan })
}

/** Pergamino que se desenrolla: roce de papel que se abre hacia los dos lados. */
export function desenrollar({ retraso = 0, dur = 1.3, pan = 0.4 } = {}) {
  if (!ctx || ctx.state !== 'running') return
  const t = ahora(retraso)
  soplo(t, dur, { tipo: 'bandpass', desde: 700, hasta: 1900, q: 0.9, vol: 0.06, ataque: 0.35, panDesde: pan, panHasta: pan - 0.3 })
  soplo(t, dur, { tipo: 'bandpass', desde: 900, hasta: 2300, q: 0.9, vol: 0.045, ataque: 0.35, panDesde: pan, panHasta: pan + 0.3 })
  soplo(t + dur - 0.08, 0.06, { tipo: 'lowpass', desde: 900, hasta: 400, vol: 0.06, ataque: 0.1, panDesde: pan, panHasta: pan })
}

/** El carruaje llega rodando: traqueteo de ruedas que se frena y cascabeles. */
export function carruaje({ retraso = 0, dur = 1.7, pan = 0.4 } = {}) {
  if (!ctx || ctx.state !== 'running') return
  const t = ahora(retraso)
  soplo(t, dur, { tipo: 'lowpass', desde: 500, hasta: 220, q: 0.8, vol: 0.06, ataque: 0.2, panDesde: pan - 0.5, panHasta: pan })
  let ti = t
  let paso = 0.07
  while (ti < t + dur) {
    soplo(ti, 0.03, { tipo: 'bandpass', desde: 1500, hasta: 1100, q: 2.5, vol: 0.03, ataque: 0.2, panDesde: pan, panHasta: pan })
    ti += paso
    paso *= 1.07 // se va frenando
  }
  ;[0, 0.12, 0.26].forEach((d, i) => campana(t + dur * 0.55 + d, ESCALA[7 + (i % 3)], { dur: 0.5, vol: 0.025, pan }))
}

/** Respuesta enviada: ráfaga mágica y el acorde de campanitas. */
export function respuestaEnviada() {
  if (!ctx || ctx.state !== 'running') return
  rafaga({ pan: -0.2 })
  campanitaBoton({ retraso: 0.25 })
}

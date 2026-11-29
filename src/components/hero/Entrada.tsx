import { useEffect, useState } from 'react'
import { img } from './assets'
import { Destello, SimbolosSvg } from './Decor'
import './hero.css'
import { QUINCEANERA } from '../../datos'
import { irAPosicion } from '../../desplazamiento'

/** Salida rápida del velo; la escena arranca detrás desde el clic. */
const SALIDA_MS = 100

/**
 * Tul translúcido: escarcha, pliegues verticales de anchos irregulares y un velo
 * rosado muy ligero, para que se vea el fondo a través.
 */
const TELA = [
  'radial-gradient(circle, rgba(255, 255, 255, 0.95) 0.6px, transparent 1.3px) 0 0 / 23px 29px',
  'radial-gradient(circle, rgba(255, 236, 190, 0.85) 0.5px, transparent 1.2px) 11px 15px / 37px 41px',
  'repeating-linear-gradient(90deg, rgba(255, 255, 255, 0) 0vw, rgba(255, 255, 255, 0.34) 2.2vw, rgba(255, 255, 255, 0) 4.1vw, rgba(176, 62, 108, 0.12) 5.6vw, rgba(255, 255, 255, 0) 7.3vw)',
  'repeating-linear-gradient(90deg, rgba(255, 255, 255, 0) 0vw, rgba(255, 255, 255, 0.18) 5vw, rgba(176, 62, 108, 0.08) 9.5vw, rgba(255, 255, 255, 0) 13.1vw)',
  'linear-gradient(180deg, rgba(255, 246, 250, 0.3), rgba(252, 226, 236, 0.22) 55%, rgba(244, 196, 214, 0.34))',
].join(', ')

/** Borde de encaje dorado (festón) al pie de la tela. */
const FESTON = [
  'radial-gradient(circle at 50% 0, transparent 8px, rgba(216, 170, 82, 0.95) 8.5px, rgba(246, 222, 150, 0.9) 10px, transparent 10.6px) 0 100% / 22px 12px repeat-x',
  'radial-gradient(circle, rgba(246, 222, 150, 0.95) 1.6px, transparent 2.2px) 11px calc(100% - 13px) / 22px 10px repeat-x',
  'linear-gradient(rgba(216, 170, 82, 0.9), rgba(216, 170, 82, 0.9)) 0 calc(100% - 19px) / 100% 1.5px no-repeat',
].join(', ')

const DESTELLOS: [left: string, top: string, size: number, dur: string, delay: string][] = [
  ['28%', '26%', 16, '2.6s', '0s'], ['70%', '22%', 12, '3s', '0.8s'], ['22%', '64%', 14, '2.4s', '1.4s'],
  ['76%', '68%', 18, '2.8s', '0.4s'], ['40%', '80%', 10, '3.2s', '1s'], ['60%', '14%', 10, '2.2s', '1.8s'],
]

/** Halo claro detrás de las letras: se leen sobre las rayas de la tela. */
const HALO = '[text-shadow:0_0_6px_rgba(255,248,250,0.95),0_1px_1px_rgba(255,255,255,0.9)]'

/**
 * Velo de tul "Toca para abrir tu invitación". Es el gesto que habilita el sonido;
 * al tocarlo se desvanece rápido mientras la escena arranca detrás.
 * Si al tocarlo aún no está `lista` (bajando las imágenes de la apertura, vea App), el velo se
 * queda con "Preparando tu invitación…" y el avance (`progreso`, 0–1), y sale solo al terminar.
 * Antes del toque la descarga no se muestra, salvo con `bloqueada`: la carga pasó de ESPERA_CARGA_MS
 * (vea App) y la entrada se muestra antes de tiempo con "Cargando tu invitación…" y la barra; no se puede
 * tocar hasta que todo termine.
 */
export function Entrada({ invitado, onEntrar, lista = true, progreso = 1, paso, bloqueada = false }: {
  invitado?: string
  onEntrar: () => void
  lista?: boolean
  progreso?: number
  /** Cuánto suma a `progreso` cada parte que termina (para que la barra avance sola entre una y otra). */
  paso?: number
  bloqueada?: boolean
}) {
  const [tocada, setTocada] = useState(false)
  const [oculta, setOculta] = useState(false)
  const saliendo = tocada && lista
  const preparando = tocada && !lista
  /** Invita a tocar: el sello late y brilla (no mientras carga ni después del toque). */
  const invita = !tocada && !bloqueada
  // Si tuvo que esperar, el velo se va diciendo "Preparando…" (no vuelve a "Toca para abrir").
  const [espero, setEspero] = useState(false)

  useEffect(() => {
    if (!saliendo) return
    const sinMovimiento = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const t = window.setTimeout(() => setOculta(true), sinMovimiento ? 0 : SALIDA_MS)
    return () => window.clearTimeout(t)
  }, [saliendo])

  // Mientras el velo está en pantalla la página no se desplaza (las secciones ya están montadas detrás):
  // se bloquea el scroll y, en el celular, el arrastre sobre el velo (touch-none). Se libera al quitarlo.
  useEffect(() => {
    if (oculta) return
    const antes = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    irAPosicion(0)
    return () => {
      document.body.style.overflow = antes
    }
  }, [oculta])

  if (oculta) return null

  const entrar = () => {
    if (tocada || bloqueada) return
    setTocada(true)
    if (!lista) setEspero(true)
    onEntrar()
  }

  return (
    <button
      type="button"
      onClick={entrar}
      aria-label={bloqueada ? 'Cargando la invitación' : preparando ? 'Preparando la invitación' : 'Abrir la invitación'}
      aria-busy={preparando || bloqueada}
      className={`fixed inset-0 z-50 touch-none overscroll-none ${preparando || bloqueada ? 'cursor-progress' : 'cursor-pointer'} overflow-hidden border-none bg-transparent p-0 font-cormorant text-tinta`}
      style={{
        pointerEvents: tocada ? 'none' : 'auto',
        animation: saliendo ? `telaSale ${SALIDA_MS}ms cubic-bezier(0.4, 0, 0.2, 1) both` : 'none',
      }}
    >
      {/* La tela */}
      <div aria-hidden="true" className="absolute inset-0 origin-top"
        style={{ animation: 'telaVaiven 7s ease-in-out infinite' }}>
        <div className="absolute inset-0" style={{ background: TELA }} />
        <div className="absolute inset-x-0 bottom-0 h-[26px]" style={{ background: FESTON }} />
      </div>

      {/* Barra dorada de la que cuelga */}
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-[7px]"
        style={{ background: 'linear-gradient(180deg, #F6DE96, #C99A45 60%, rgba(138, 90, 18, 0.4))' }} />

      {/* Lo bordado encima */}
      <div className="absolute inset-0 flex flex-col items-center justify-center p-6">
        <SimbolosSvg />
        {DESTELLOS.map(([left, top, size, dur, delay], i) => (
          <Destello key={i} symbol="hSpark" style={{ left, top, width: size, height: size, animation: `hTwinkle ${dur} ease-in-out ${delay} infinite` }} />
        ))}

        <img src={img.tiara} alt="" aria-hidden="true" className="h-[46px] w-[86px] object-contain animate-[hRise_1s_ease_0.1s_both]" />
        <span className={`mt-3 font-cinzel text-[14px] font-bold tracking-[5px] text-[#7A4A0C] ${HALO} animate-[hRise_1s_ease_0.3s_both]`}>MIS XV AÑOS</span>
        <span
          className="font-pinyon text-[clamp(64px,10vw,104px)] leading-[1.15] drop-shadow-[0_2px_3px_rgba(255,255,255,0.9)] animate-[hRise_1.1s_ease_0.5s_both]"
          // El degradado (background-clip: text) solo se pinta dentro de la caja: las astas altas de Pinyon
          // (la "l", la "b") y las colas laterales la pasan. Se agranda la caja y se compensa con márgenes.
          style={{ padding: '0.3em 0.25em 0.1em', margin: 'calc(-0.3em - 4px) -0.25em -0.1em', background: 'linear-gradient(100deg, #9E2E58, #B23A64 45%, #9E2E58)', WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent' }}
        >
          {QUINCEANERA.nombre} {QUINCEANERA.segundoNombre}
        </span>
        <img src={img.divisor} alt="" aria-hidden="true" className="h-[30px] w-[240px] object-contain animate-[hFade_1s_ease_0.8s_both]" />

        {/* Invitado */}
        {invitado && (
          <span className="mt-5 flex flex-col items-center animate-[hRise_1s_ease_0.9s_both]">
            <span className={`font-cinzel text-[12px] font-bold tracking-[3.5px] text-[#7A4A0C] ${HALO}`}>CON CARIÑO PARA</span>
            <span className="mt-1 text-[clamp(24px,2.6vw,32px)] font-semibold italic leading-tight text-frambuesa drop-shadow-[0_1px_2px_rgba(255,255,255,0.9)]">
              {invitado}
            </span>
          </span>
        )}

        {/* Sello con la gema. Mientras invita a tocar, late (doble, como un corazón) y a cada latido salen
            ondas doradas; detrás respira un aura y un destello cruza la gema. Solo transform/opacity. */}
        <span className="relative mt-7 grid size-[92px] place-items-center animate-[hRise_1s_ease_1s_both]">
          {invita && (
            <>
              <span aria-hidden="true" className="absolute -inset-5 rounded-full"
                style={{ background: 'radial-gradient(circle, rgba(255,236,170,.85) 0%, rgba(240,160,190,.45) 42%, transparent 70%)', animation: 'xvAura 2.4s ease-in-out 1.6s infinite both' }} />
              <span aria-hidden="true" className="absolute inset-0 rounded-full border-[2.5px] border-[#F3D27A]" style={{ animation: 'xvOnda 2.4s ease-out 1.6s infinite both' }} />
              <span aria-hidden="true" className="absolute inset-0 rounded-full border-2 border-[#F2B8CB]" style={{ animation: 'xvOnda 2.4s ease-out 1.88s infinite both' }} />
            </>
          )}
          <span className="relative grid size-full place-items-center overflow-hidden rounded-full"
            style={{
              background: 'radial-gradient(circle at 35% 30%, #E0729A, #A8325F 58%, #7A1E3F)',
              boxShadow: '0 8px 22px rgba(122, 33, 70, 0.45), 0 0 0 2px rgba(246, 222, 150, 0.9), inset 0 0 0 3px rgba(246, 222, 150, 0.55), inset 0 0 0 7px rgba(255, 255, 255, 0.14)',
              animation: invita ? 'xvLatido 2.4s ease-in-out 1.6s infinite' : undefined,
            }}>
            <img src={img.mono} alt="" aria-hidden="true" className="relative h-[50px] w-[48px] brightness-[1.2] drop-shadow-[0_0_6px_rgba(255,230,160,0.95)]" />
            {invita && (
              <span aria-hidden="true" className="pointer-events-none absolute -inset-y-2 -left-1/2 w-1/2"
                style={{ background: 'linear-gradient(90deg, transparent, rgba(255,255,255,.75), transparent)', animation: 'xvDestelloGema 3.6s ease-in-out 2.2s infinite both' }} />
            )}
          </span>
        </span>

        {/* Aparece a los 1.4 s; si se toca antes y hay que esperar, el "preparando" se ve enseguida. */}
        <span className={`mt-6 flex flex-col items-center font-cinzel text-[14px] font-bold tracking-[3px] text-[#5E1733] ${HALO} animate-[hFade_1s_ease_1.4s_both]`}
          style={preparando ? { animation: 'none' } : bloqueada ? { animation: 'hFade .6s ease .3s both' } : undefined} aria-live="polite">
          {bloqueada ? (
            <span key="cargando" className="flex flex-col items-center gap-2.5">
              <span>CARGANDO TU INVITACIÓN…</span>
              <Barra progreso={progreso} paso={paso} />
            </span>
          ) : !preparando && !espero ? (
            <span key="lista" className="inline-block animate-[hFade_0.6s_ease_both]">
              <span className="inline-block animate-[xvHint_2s_ease-in-out_infinite]">TOCA PARA ABRIR TU INVITACIÓN</span>
            </span>
          ) : (
            <span key="preparando" className="flex flex-col items-center gap-2.5">
              <span className="animate-[hFade_0.4s_ease_both]">PREPARANDO TU INVITACIÓN…</span>
              <Barra progreso={progreso} paso={paso} />
            </span>
          )}
        </span>
        <span className={`mt-2 text-[16px] font-semibold italic text-[#6B2B45] ${HALO} animate-[hFade_1s_ease_1.6s_both]`}>Sube el volumen para vivir la magia</span>
      </div>
    </button>
  )
}

/** Tras cada avance real, la barra sigue estirándose sola durante este tiempo (ms)… */
const ESTIRAR_MS = 7000
/** …hasta esta parte del paso siguiente (sin llegar a él: no adelanta lo que aún no terminó). */
const ESTIRAR_HASTA = 0.8

/**
 * Barra dorada de avance (`progreso`, 0–1). Avanza con `transform` (lo anima la tarjeta gráfica: no se
 * traba aunque el hilo principal esté ocupado preparando la escena). Entre una parte terminada y la
 * siguiente (una imagen grande puede tardar varios segundos con mala señal) sigue estirándose despacio
 * hacia `paso` más allá, así no parece trabada ni avanza a saltos. Nunca retrocede.
 */
function Barra({ progreso, paso = 0.04 }: { progreso: number; paso?: number }) {
  const objetivo = Math.min(1, Math.max(0.04, progreso))
  const [estirada, setEstirada] = useState<{ desde: number; hasta: number } | null>(null)
  useEffect(() => {
    if (objetivo >= 1) return
    // Primero llega al avance real (transición corta) y luego se estira lento
    const t = window.setTimeout(() => setEstirada({ desde: objetivo, hasta: Math.min(objetivo + paso * ESTIRAR_HASTA, 0.97) }), 350)
    return () => window.clearTimeout(t)
  }, [objetivo, paso])
  const valor = Math.max(objetivo, estirada?.hasta ?? 0)
  const lenta = estirada?.desde === objetivo && objetivo < 1
  return (
    <span aria-hidden="true" className="h-[5px] w-[200px] overflow-hidden rounded-full bg-[rgba(122,46,80,0.14)] shadow-[inset_0_1px_1px_rgba(122,46,80,0.18)]">
      <span className="block h-full w-full origin-left rounded-full"
        style={{
          transform: `scaleX(${valor.toFixed(4)})`,
          transition: lenta ? `transform ${ESTIRAR_MS}ms cubic-bezier(.15,.6,.35,1)` : 'transform .35s ease-out',
          background: 'linear-gradient(90deg, #B8862F, #E9C46A 60%, #F6DE96)',
        }} />
    </span>
  )
}

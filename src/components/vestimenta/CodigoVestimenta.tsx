import { useEffect, useLayoutEffect, useState, type CSSProperties, type PointerEvent, type RefObject } from 'react'
import { ASPECTO_PAJARO, FILTRO_PAJARO_AZUL, img } from '../hero/assets'
import { BotonConfirmar } from '../hero/BotonConfirmar'
import { useAnchoMinimo } from '../hero/pantalla'
import { Ramas } from '../hero/HeroPC'
import { Destello, Mariposa } from '../hero/Decor'
import '../hero/hero.css'
import { alfiler, campanitaBoton, centelleo, crecerRaiz, desplegarTendal, polvoDeHada, prendaCuelga, roceTela } from '../hero/sonidos'
import { vest } from './assets'
import { FloraQueCrece } from './FloraQueCrece'
import './vestimenta.css'
import { useEnPantalla, usePausaFueraDePantalla, useVisto, type Vuelo } from './animacion'
import { EVENTO } from '../../datos'

/*
 * Réplica de "Libro de cuento · Código de vestimenta PC".
 * El escenario central se diseñó en un lienzo de 1040px de ancho con coordenadas fijas;
 * aquí se conservan esas coordenadas y el escenario se escala para caber en pantallas bajas.
 */

/** Lienzo del escenario (px del diseño). */
const ANCHO = 1040
/** Hasta dónde llega el contenido (última fila de telas: 662 + 52) más un respiro. */
const ALTO_CONTENIDO = 720
const MARGEN_SUP = 84
const MARGEN_INF = 92

/** La raíz enroscada en el marco crece primero (de abajo hacia arriba, hasta donde estarán las rosas). */
const INICIO_RAIZ = 0.5
const DUR_RAIZ = 0.5
/**
 * Después aparece el tendedero: todo lo que depende de él (prendas, sellos, telas, sus sonidos y el botón)
 * se monta con esta demora, así sus tiempos originales siguen valiendo relativos a ese momento.
 */
const DEMORA_TENDAL = INICIO_RAIZ + DUR_RAIZ - 0.5


/** Destellos: [posición, tamaño px, duración, retraso]. */
const DESTELLOS: [CSSProperties, number, string, string][] = [
  [{ left: '13%', top: '40%' }, 16, '2.6s', '0s'],
  [{ left: '30%', top: '12%' }, 12, '3s', '0.8s'],
  [{ left: '33%', top: '74%' }, 14, '2.2s', '1.4s'],
  [{ right: '13%', top: '44%' }, 18, '2.8s', '0.4s'],
  [{ right: '31%', top: '18%' }, 12, '2.4s', '1.1s'],
  [{ right: '30%', top: '80%' }, 14, '3.2s', '0.2s'],
  [{ left: '18%', top: '8%' }, 10, '2.7s', '1.8s'],
  [{ right: '18%', top: '6%' }, 10, '2.5s', '0.6s'],
]

/**
 * Color de una muestra, tomado de las ilustraciones de las prendas: tono medio, sombra y brillo del satén.
 * `lentejuelas` agrega la trama de la tela de champaña.
 */
type ColorTela = { medio: string; sombra: string; brillo: string; lentejuelas?: boolean }
/** Colores que no se pueden usar: cada grupo es una columna con sus muestras (el rosado, en abanico). */
type GrupoColor = { nombre: string; detalle?: string; tonos: ColorTela[] }
const COLORES_NO: GrupoColor[] = [
  {
    nombre: 'Rosado', detalle: 'en todos sus tonos', tonos: [
      { medio: '#fba6b7', sombra: '#f26985', brillo: '#fde3e6' },
      { medio: '#f57391', sombra: '#cc3a59', brillo: '#fdc7d0' },
      { medio: '#d74063', sombra: '#a81c3a', brillo: '#ff9db8' },
      { medio: '#f12b75', sombra: '#c4033a', brillo: '#f8a6d0' },
      { medio: '#ba0a53', sombra: '#6e0024', brillo: '#ef74ae' },
    ],
  },
  { nombre: 'Azul marino', tonos: [{ medio: '#0c2342', sombra: '#010c1d', brillo: '#647ca1' }] },
  { nombre: 'Beige', tonos: [{ medio: '#e1b591', sombra: '#b8835a', brillo: '#fce6d2' }] },
  { nombre: 'Champaña', tonos: [{ medio: '#d69874', sombra: '#974828', brillo: '#ffe7cc', lentejuelas: true }] },
]
/** Cuándo aparece cada grupo (s desde que se despliega el tendedero). */
const RETRASO_COLORES = COLORES_NO.map((_, i) => 2.05 + i * 0.14)
/** Título "Evita estos colores" (s desde que se despliega el tendedero). */
const TITULO_COLORES = 1.8
/** Tendedero: cuándo empieza a desplegarse y cuánto tarda (s desde que aparece). */
const TENDAL_DESDE = 0.3
const TENDAL_DUR = 1.1
/** Cuándo cae cada prenda a su gancho (vDrop: 1.3s; queda colgada al 35%, y ahí estalla su destello). */
const CAIDA_TRAJE = 0.75
const CAIDA_VESTIDO = 0.95
const DESTELLO_PRENDA = 0.42
/**
 * Cuándo aparece el botón (s desde que la sección entra en pantalla): cuando ya se vio "Evita estos colores",
 * al terminar de caer la última muestra (vPop dura 0.6s).
 */
const INICIO_BOTON = DEMORA_TENDAL + RETRASO_COLORES[RETRASO_COLORES.length - 1] + 0.6 + 0.2

const SOMBRA_PRENDA = 'drop-shadow(0 10px 10px rgba(110,40,70,.18))'

/**
 * Sonidos sincronizados con las animaciones (s desde que la sección entra en pantalla):
 * entrada del título, la raíz que crece, el tendedero que se despliega, prendas que cuelgan con su destello,
 * muestras de colores y el botón.
 */
function useSonidos(visto: boolean, enPantalla: RefObject<boolean>) {
  useEffect(() => {
    if (!visto) return
    const timers: number[] = []
    const a = (s: number, f: () => void) => timers.push(window.setTimeout(f, s * 1000))
    /** Relativo a cuando aparece el tendedero (como las animaciones de `Tendal`). */
    const en = (s: number, f: () => void) => a(DEMORA_TENDAL + s, f)

    // Antes del tendedero: el título entra con un poco de polvo mágico y la raíz crece en el marco.
    a(0.05, () => polvoDeHada({ dur: 0.8, panDesde: -0.35, panHasta: 0.35 }))
    a(INICIO_RAIZ, () => crecerRaiz({ dur: DUR_RAIZ }))
    // El tendedero se despliega desde las rosas de los extremos (FloraQueCrece).
    en(TENDAL_DESDE, () => desplegarTendal({ dur: TENDAL_DUR - 0.2 }))
    // El "tic" del gancho suena 0.3s después del roce: lo alineamos con el 35% de vDrop (1.3s).
    en(CAIDA_TRAJE + 0.455 - 0.3, () => prendaCuelga({ pan: -0.2 }))
    en(CAIDA_VESTIDO + 0.455 - 0.3, () => prendaCuelga({ pan: 0.15 }))
    // Destello de cada prenda al quedar colgada.
    en(CAIDA_TRAJE + DESTELLO_PRENDA, () => centelleo({ pan: -0.2 }))
    en(CAIDA_VESTIDO + DESTELLO_PRENDA, () => centelleo({ pan: 0.15 }))
    RETRASO_COLORES.forEach((retraso, i) => en(retraso + 0.36, () => alfiler({ pan: (i - 1.5) / 4 })))
    a(INICIO_BOTON + 0.2, () => campanitaBoton())
    return () => {
      timers.forEach((t) => window.clearTimeout(t))
    }
  }, [visto, enPantalla])
}

/** Bloque "Evita estos colores", en px del escenario: del título al pie de los nombres. */
const PROHIBIDOS_ARRIBA = 556
const PROHIBIDOS_ABAJO = 700
/**
 * Pie de las prendas (gancho en 186 + 327 de alto, con un respiro) y distancia del borde inferior al tope de
 * la píldora del botón (contenedor de 88px con la píldora de 44px centrada): entre ambos se centra ese bloque.
 */
const FIN_PRENDAS = 520
const TOPE_BOTON = 66
/**
 * Ancho mínimo que debe verse en pantallas angostas: el traje y el vestido (x 360–735; el vestido llega más lejos).
 * Los extremos de la guirnalda pueden salirse por los lados; así en el celular las prendas se ven grandes.
 */
const ANCHO_PRENDAS = 470
/**
 * Desde este ancho se montan mariposas, pájaros, las ramas de la pared y la raíz del marco.
 * En el celular quedan fuera de pantalla o solo recargan la animación.
 */
const ANCHO_AMPLIO = 768
/** Ancho del bloque "Evita estos colores" (la fila de muestras con sus nombres). */
const ANCHO_PROHIBIDOS = 470

/**
 * Escala del escenario para que quepa entre el título y el botón (nunca mayor que el diseño), la del bloque
 * de colores prohibidos (en el celular puede ser mayor: es más angosto que el escenario) y cuánto bajar
 * (px del escenario) ese bloque para que quede centrado entre las prendas y el botón.
 */
function useEscala(ref: RefObject<HTMLElement | null>) {
  const [medida, setMedida] = useState({ escala: 1, escalaProhibidos: 1, bajar: 0 })
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => {
      const { width, height } = e.contentRect
      const porAlto = (height - MARGEN_SUP - MARGEN_INF) / ALTO_CONTENIDO
      const escala = Math.min(1, porAlto, Math.max((width - 32) / ANCHO, (width - 8) / ANCHO_PRENDAS))
      const escalaProhibidos = Math.min(1, porAlto, (width - 24) / ANCHO_PROHIBIDOS)
      const desde = MARGEN_SUP + FIN_PRENDAS * escala
      const libre = height - TOPE_BOTON - desde
      const arriba = desde + (libre - (PROHIBIDOS_ABAJO - PROHIBIDOS_ARRIBA) * escalaProhibidos) / 2
      setMedida({ escala, escalaProhibidos, bajar: Math.max(0, (arriba - (MARGEN_SUP + PROHIBIDOS_ARRIBA * escala)) / escala) })
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [ref])
  return medida
}

/** Alto de la nube respecto a su ancho (la imagen mide 415×326). */
const NUBE_ALTO = 326 / 415
/** Lo que mide la mariposa más grande: se descuenta para que no se salga de su zona. */
const MARIPOSA_MAX = { w: 44, h: 30 }
/**
 * Zonas de vuelo de las mariposas: el hueco de cada lado entre la nube de arriba, las nubes y el ramo
 * de abajo y el arco (borde en 50% ± 420px). Usan las mismas fórmulas que esas nubes (vea Decoracion),
 * así que se ajustan solas al tamaño de la pantalla.
 */
const ZONA_IZQ: CSSProperties = {
  left: '1%',
  right: `calc(50% + 432px + ${MARIPOSA_MAX.w}px)`,
  top: `calc(-0.05 * max(640px, 100svh - 84px) + ${NUBE_ALTO} * min(38vw, 560px))`,
  bottom: `calc(${NUBE_ALTO} * min(25vw, 360px) - 5% + ${MARIPOSA_MAX.h}px)`,
}
const ZONA_DER: CSSProperties = {
  left: 'calc(50% + 432px)',
  right: `calc(1% + ${MARIPOSA_MAX.w}px)`,
  top: `calc(-0.06 * max(640px, 100svh - 84px) + ${NUBE_ALTO} * min(36vw, 520px))`,
  bottom: `calc(${NUBE_ALTO} * min(24vw, 345px) - 6% + ${MARIPOSA_MAX.h}px)`,
}
/** Dos mariposas por lado; recorren toda su zona (keyframes vZona* en vestimenta.css). */
const VUELOS_ZONA_IZQ: Vuelo[] = [
  { w: 42, h: 28, path: 'vZona0', dur: '16s', delay: '0s', flap: '0.42s' },
  { w: 34, h: 22, path: 'vZona1', dur: '21s', delay: '-7s', flap: '0.5s' },
]
const VUELOS_ZONA_DER: Vuelo[] = [
  { w: 42, h: 28, path: 'vZona1', dur: '17s', delay: '-4s', flap: '0.42s' },
  { w: 34, h: 22, path: 'vZona0', dur: '20s', delay: '-12s', flap: '0.5s' },
]
/** Desde este ancho queda hueco a los lados del arco (840px) para que vuelen. */
const ANCHO_MARIPOSAS = 1100

function Enjambre({ vuelos, style }: { vuelos: Vuelo[]; style: CSSProperties }) {
  return (
    <div className="absolute" style={style}>
      {vuelos.map((v) => (
        <div key={v.path} className="absolute top-0 left-0" style={{ width: v.w, height: v.h, animation: `${v.path} ${v.dur} ease-in-out ${v.delay} infinite` }}>
          <div className="relative size-full perspective-[160px]" style={{ animation: 'hTilt 3.2s ease-in-out infinite alternate' }}>
            <Mariposa src={img.mariposa} flap={v.flap} />
          </div>
        </div>
      ))}
    </div>
  )
}

/** Fondo: luz, arco, raíces, nubes, ramos, mariposas y destellos. */
function Decoracion({ visto, amplio }: { visto: boolean; amplio: boolean }) {
  const conMariposas = useAnchoMinimo(ANCHO_MARIPOSAS)
  const pausa = usePausaFueraDePantalla<HTMLDivElement>()
  return (
    <div ref={pausa} aria-hidden="true" className="pointer-events-none absolute inset-0">
      {/* Viñeteado: se desvanece arriba y abajo para empatar con el hero y con la sección de confirmación */}
      <div className="absolute inset-0"
        style={{
          background: 'radial-gradient(ellipse 70% 85% at 50% 48%, rgba(255, 246, 249, 0.75) 0%, rgba(255, 246, 249, 0.2) 45%, rgba(200, 90, 135, 0.22) 100%)',
          maskImage: 'linear-gradient(to bottom, transparent, #000 240px, #000 calc(100% - 240px), transparent)',
        }} />
      <div className="absolute top-[60px] bottom-[30px] left-[calc(50%-420px)] w-[840px] rounded-[420px_420px_28px_28px] border-[1.5px] border-[rgba(196,98,138,0.55)]"
        style={{
          boxShadow: 'inset 0 0 0 10px rgba(255, 255, 255, 0.22), inset 0 0 0 11.5px rgba(196, 98, 138, 0.35)',
          background: 'radial-gradient(ellipse at 50% 35%, rgba(255, 250, 252, 0.7), rgba(255, 250, 252, 0.15) 70%)',
        }} />
      <img loading="lazy" decoding="async" src={img.mono} alt="" className="absolute top-[52px] left-[calc(50%-17px)] h-[36px] w-[34px]" />
      {/* Raíces que trepan desde detrás de los ramos hasta el arco (crecen al entrar en pantalla) */}
      {visto && amplio && (
        <>
          <Ramas lado="izq" borde={426} abajo />
          <Ramas lado="der" borde={426} abajo />
        </>
      )}
      <img loading="lazy" decoding="async" src={img.nube} alt="" className="absolute top-[12%] right-[4%] w-[min(19vw,280px)] opacity-80" style={{ transform: 'scaleX(-1)', animation: 'hFloat 11s ease-in-out infinite' }} />
      <img loading="lazy" decoding="async" src={img.nube} alt="" className="absolute -bottom-[5%] -left-[4%] w-[min(25vw,360px)] opacity-95" />
      <div className="absolute bottom-[3%] left-[1.5%] w-[min(16vw,230px)] rotate-8">
        <img loading="lazy" decoding="async" src={img.decorIzq} alt="" className="w-full origin-[20%_80%] drop-shadow-[0_12px_16px_rgba(122,46,80,0.22)]" style={{ animation: 'hSway 11s ease-in-out infinite' }} />
      </div>
      <img loading="lazy" decoding="async" src={img.nube} alt="" className="absolute -bottom-[9%] -left-[2%] w-[min(16vw,230px)]" style={{ transform: 'scaleX(-1)' }} />
      <img loading="lazy" decoding="async" src={img.nube} alt="" className="absolute -right-[4%] -bottom-[6%] w-[min(24vw,345px)] opacity-95" style={{ transform: 'scaleX(-1)' }} />
      <div className="absolute right-[1.5%] bottom-[3%] w-[min(16vw,230px)] -rotate-8">
        <img loading="lazy" decoding="async" src={img.decorDer} alt="" className="w-full origin-[80%_80%] drop-shadow-[0_12px_16px_rgba(122,46,80,0.22)]" style={{ animation: 'hSway 10s ease-in-out infinite' }} />
      </div>
      {/* Mariposas: solo en pantallas anchas, en el hueco de cada lado (ZONA_IZQ/DER). Van en su propia
          capa (z-3), por encima de las nubes de arriba (z-1) y de las de la costura (CosturaNubes, z-2). */}
      {conMariposas && (
        <div className="absolute inset-0 z-3">
          <Enjambre vuelos={VUELOS_ZONA_IZQ} style={ZONA_IZQ} />
          <Enjambre vuelos={VUELOS_ZONA_DER} style={ZONA_DER} />
        </div>
      )}
      {DESTELLOS.map(([pos, size, dur, delay], i) => (
        <Destello key={i} symbol="hSpark" style={{ ...pos, width: size, height: size, animation: `hTwinkle ${dur} ease-in-out ${delay} infinite` }} />
      ))}
      {/* Nubes de arriba (volteadas) */}
      <div className="absolute inset-0 z-1">
        <img loading="lazy" decoding="async" src={img.nube} alt="" className="absolute -left-[4%] top-[calc(-0.05*max(640px,100svh-84px))] w-[min(38vw,560px)] opacity-95" style={{ transform: 'scaleY(-1)' }} />
        <img loading="lazy" decoding="async" src={img.nube} alt="" className="absolute -left-[2%] top-[calc(-0.09*max(640px,100svh-84px))] w-[min(24vw,350px)]" style={{ transform: 'scale(-1,-1)' }} />
        <img loading="lazy" decoding="async" src={img.nube} alt="" className="absolute -right-[4%] top-[calc(-0.06*max(640px,100svh-84px))] w-[min(36vw,520px)] opacity-95" style={{ transform: 'scale(-1,-1)' }} />
      </div>
    </div>
  )
}

const sinMovimiento = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Pequeño vaivén de una sola vez; si ya se está sacudiendo, no se reinicia. Devuelve si se sacudió. */
function sacudir(el: HTMLElement, grados: number[], duracion: number) {
  if (sinMovimiento() || el.getAnimations().some((a) => !(a instanceof CSSAnimation))) return false
  el.animate(grados.map((g) => ({ transform: `rotate(${g}deg)` })), { duration: duracion, easing: 'ease-out' })
  return true
}

/**
 * Prenda colgada en la guirnalda: cae al gancho y luego se mece. `giro` es el punto del gancho.
 * Al pasar el cursor (o tocarla) se balancea en su gancho con un roce de tela.
 */
function PrendaColgada({ src, alt, left, w, h, giro, caida, meceDesde, pan }: { src: string; alt: string; left: number; w: number; h: number; giro: number; caida: number; meceDesde: number; pan: number }) {
  const origen = `${giro}px 186px`
  const mecer = (e: PointerEvent<HTMLImageElement>) => {
    if (sacudir(e.currentTarget, [0, 5, -3.5, 2, -1, 0], 1400)) roceTela({ pan })
  }
  return (
    <div className="pointer-events-none absolute inset-0" style={{ transformOrigin: origen, animation: `vDrop 1.3s ease-out ${caida}s both` }}>
      <div className="absolute inset-0" style={{ transformOrigin: origen, animation: `vIdle 6s ease-in-out ${meceDesde}s infinite` }}>
        <img loading="lazy" decoding="async" src={src} alt={alt} onPointerEnter={mecer} onPointerDown={mecer} className="pointer-events-auto absolute top-[186px] block"
          style={{ left, width: w, height: h, filter: SOMBRA_PRENDA, transformOrigin: `${giro - left}px 0px` }} />
      </div>
    </div>
  )
}

const SPARK = 'M10 0 L11.8 8.2 L20 10 L11.8 11.8 L10 20 L8.2 11.8 L0 10 L8.2 8.2 Z'
/** Direcciones de las chispas: [dx, dy, tamaño]. */
const RAYOS = Array.from({ length: 9 }, (_, i) => {
  const a = (i / 9) * Math.PI * 2 + 0.35
  const d = 32 + (i % 3) * 14
  return [Math.cos(a) * d, Math.sin(a) * d, 11 + (i % 3) * 3.5] as const
})

/** Estallido de chispas doradas en (x, y). */
function Chispas({ x, y, retraso }: { x: number; y: number; retraso: number }) {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute" style={{ left: x, top: y }}>
      {/* Se anima el <span> (HTML): animado directo, el <svg> no se delega a la tarjeta gráfica y trababa
          el desplazamiento justo al entrar la sección (vea CLAUDE.md). */}
      {RAYOS.map(([dx, dy, t], i) => (
        <span key={i} className="absolute block opacity-0"
          style={{
            width: t, height: t, left: -t / 2, top: -t / 2, '--dx': `${dx}px`, '--dy': `${dy}px`,
            animation: `vChispa 0.9s ease-out ${retraso}s both`,
          } as CSSProperties}>
          <svg viewBox="0 0 20 20" className="block size-full"
            style={{ filter: 'drop-shadow(0 0 4px rgba(255, 236, 170, 1)) drop-shadow(0 1px 1px rgba(138, 90, 18, 0.5))' }}>
            <path d={SPARK} fill="#F2C65A" />
          </svg>
        </span>
      ))}
    </div>
  )
}

/** Pétalos de rosa que caen meciéndose por toda la sección (detrás de las prendas). */
const PETALOS = Array.from({ length: 16 }, (_, i) => ({
  left: `${(i * 6.7 + 2) % 100}%`,
  dur: 12 + ((i * 37) % 8),
  retraso: -((i * 53) % 16),
  vaiven: 2.8 + (i % 4) * 0.55,
  tam: 16 + (i % 4) * 4,
  color: ['#F4A9BF', '#EE8FAE', '#F8C2D1', '#E77A9E'][i % 4],
}))
/** En el celular cae solo el 30 % de los pétalos, elegidos a intervalos regulares (siguen repartidos). */
const N_MOVIL = Math.round(PETALOS.length * 0.3)
const PETALOS_MOVIL = Array.from({ length: N_MOVIL }, (_, k) => PETALOS[Math.round((k * PETALOS.length) / N_MOVIL)])
/** Pétalo: forma de gota con la punta hacia abajo, luz arriba y una vena suave. */
function Petalo({ tam, color }: { tam: number; color: string }) {
  return (
    <svg viewBox="0 0 20 24" style={{ width: tam, height: tam * 1.2, display: 'block' }}>
      <path d="M10 23 C 3 17 0 11 2 6 C 4 1 9 0 10 4 C 11 0 16 1 18 6 C 20 11 17 17 10 23 Z" fill={color} />
      <path d="M10 23 C 3 17 0 11 2 6 C 4 1 9 0 10 4 C 11 0 16 1 18 6 C 20 11 17 17 10 23 Z" fill="url(#vPetaloLuz)" />
      <path d="M10 6 C 9.5 11 9.6 16 10 21" stroke="rgba(255,255,255,0.45)" strokeWidth="0.8" fill="none" />
    </svg>
  )
}
function Petalos({ pocos }: { pocos: boolean }) {
  const pausa = usePausaFueraDePantalla<HTMLDivElement>()
  return (
    <div ref={pausa} aria-hidden="true" className="pointer-events-none absolute inset-0">
      <svg width="0" height="0" className="absolute">
        <defs>
          <radialGradient id="vPetaloLuz" cx="0.35" cy="0.25" r="0.8">
            <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.75" />
            <stop offset="0.5" stopColor="#FFFFFF" stopOpacity="0.1" />
            <stop offset="1" stopColor="#9E2E58" stopOpacity="0.18" />
          </radialGradient>
        </defs>
      </svg>
      {(pocos ? PETALOS_MOVIL : PETALOS).map((p, i) => (
        <div key={i} className="absolute top-0" style={{ left: p.left, animation: `vCae ${p.dur}s linear ${p.retraso}s infinite` }}>
          <div className="drop-shadow-[0_3px_3px_rgba(122,46,80,0.18)]" style={{ opacity: 0.9, animation: `vVaiven ${p.vaiven}s ease-in-out ${-i * 0.4}s infinite` }}>
            <Petalo tam={p.tam} color={p.color} />
          </div>
        </div>
      ))}
    </div>
  )
}

/** Trama de lentejuelas en zigzag horizontal (la tela de champaña): cuatro triángulos por celda de 8×6. */
const ZIGZAG = 'rgba(255,236,212,0.55) 25%, transparent 25%'
const LENTEJUELAS = [
  `linear-gradient(135deg, ${ZIGZAG}) -4px 0 / 8px 6px`,
  `linear-gradient(225deg, ${ZIGZAG}) -4px 0 / 8px 6px`,
  `linear-gradient(315deg, ${ZIGZAG}) 0 0 / 8px 6px`,
  `linear-gradient(45deg, ${ZIGZAG}) 0 0 / 8px 6px`,
]

/** Muestra redonda de satén: brillo arriba a la izquierda y sombra abajo, con aro blanco. */
function Muestra({ c, estilo }: { c: ColorTela; estilo?: CSSProperties }) {
  const fondo = [
    ...(c.lentejuelas ? LENTEJUELAS : []),
    `radial-gradient(circle at 32% 26%, ${c.brillo} 0%, ${c.medio} 46%, ${c.sombra} 100%)`,
  ].join(', ')
  return (
    <span className="block size-[46px] rounded-full border-[3px] border-white shadow-[0_4px_8px_rgba(110,40,70,0.25)]"
      style={{ background: fondo, ...estilo }} />
  )
}

/** "Evita estos colores": una fila de grupos, cada uno con sus muestras, una ✕ y su nombre debajo. */
function ColoresNo() {
  return (
    <div className="absolute inset-x-0 top-[556px] flex flex-col items-center">
      <p className="m-0 font-pinyon text-[34px] leading-none text-[#8E2A55]" style={{ animation: `vRise .7s ease ${TITULO_COLORES}s both` }}>
        Evita estos colores
      </p>
      <ul className="m-0 mt-[14px] flex list-none items-start gap-[30px] p-0">
        {COLORES_NO.map((g, i) => (
          <li key={g.nombre} aria-label={`No: ${g.nombre}${g.detalle ? ` ${g.detalle}` : ''}`}
            onPointerEnter={(e) => { if (sacudir(e.currentTarget.firstElementChild as HTMLElement, [0, 8, -6, 3, -1, 0], 650)) alfiler({ pan: (i - 1.5) / 4 }) }}
            className="pointer-events-auto flex flex-col items-center opacity-0"
            style={{ '--r': '0deg', animation: `vPop 0.6s cubic-bezier(0.2, 0.9, 0.3, 1.3) ${RETRASO_COLORES[i]}s both` } as CSSProperties}>
            <span className="relative flex">
              {g.tonos.map((c, k) => <Muestra key={k} c={c} estilo={k ? { marginLeft: -22 } : undefined} />)}
              <svg viewBox="0 0 22 22" aria-hidden="true" className="absolute -top-[4px] -right-[6px] size-[20px] drop-shadow-[0_1px_2px_rgba(80,10,30,0.3)]">
                <circle cx="11" cy="11" r="10.5" fill="#B4416E" stroke="#fff" strokeWidth="1.5" />
                <path d="M7.4 7.4 L14.6 14.6 M14.6 7.4 L7.4 14.6" fill="none" stroke="#fff" strokeWidth="2.1" strokeLinecap="round" />
              </svg>
            </span>
            <span className="mt-[8px] font-cormorant text-[19px] leading-none font-semibold text-[#6B2B45]">{g.nombre}</span>
            {g.detalle && <span className="mt-[3px] font-cormorant text-[15px] leading-none text-[#8A5A6E] italic">{g.detalle}</span>}
          </li>
        ))}
      </ul>
    </div>
  )
}

/*
 * Raíz rosada que sale del extremo exterior de las rosas del tendedero y se engancha en la curva del marco.
 * El arco (decoración) no se escala con el escenario: su centro está a 480px del borde superior de la sección
 * y su franja va de r≈408 a r≈421. En coordenadas del escenario (que empieza en y=84 y se escala por `escala`)
 * eso es centro (520, 396/escala) y radios r/escala, así que la raíz se recalcula para cualquier pantalla.
 */
const f1 = (n: number) => n.toFixed(1)

type Pt = [number, number]
const largoDe = (ps: Pt[]) => ps.reduce((t, q, k) => (k ? t + Math.hypot(q[0] - ps[k - 1][0], q[1] - ps[k - 1][1]) : 0), 0)
const trazo = (ps: Pt[]) => 'M' + ps.map(([x, y]) => `${f1(x)} ${f1(y)}`).join(' L')

function raizHacia(escala: number) {
  const C: Pt = [520, 396 / escala]
  const R = (r: number) => r / escala
  const en = (a: number, r: number): Pt => [C[0] + r * Math.cos(a), C[1] + r * Math.sin(a)]
  // Punto donde un rayo desde (x, y) en dirección (ux, uy) alcanza el círculo de radio r (px de sección).
  const golpe = (x: number, y: number, ux: number, uy: number, r: number): Pt => {
    const n = Math.hypot(ux, uy)
    const [vx, vy] = [ux / n, uy / n]
    const [px, py] = [x - C[0], y - C[1]]
    const b = px * vx + py * vy
    const t = -b + Math.sqrt(Math.max(0, b * b - (px * px + py * py - R(r) ** 2)))
    return [x + vx * t, y + vy * t]
  }
  const RM = R(414.5) // centro de la franja
  const A = R(9.5) // cuánto se separa de la franja al enroscarse
  const P0: Pt = [138, 177] // detrás de la hoja más exterior del ramo

  // 1) Tallo: del ramo hasta la franja (si el ramo ya está sobre la franja, se enrosca desde ahí).
  const tramos: Pt[][] = []
  let a0: number
  const dentro = Math.hypot(P0[0] - C[0], P0[1] - C[1]) < R(400)
  if (dentro) {
    const E = golpe(P0[0], P0[1], -1, -0.15, 404)
    const [dx, dy] = [E[0] - P0[0], E[1] - P0[1]]
    const nx = -dy / Math.hypot(dx, dy)
    const ny = dx / Math.hypot(dx, dy)
    tramos.push(Array.from({ length: 41 }, (_, k) => {
      const u = k / 40
      const o = 5 * Math.sin(u * Math.PI * 2) // leve ondulación
      return [P0[0] + dx * u + nx * o, P0[1] + dy * u + ny * o] as Pt
    }))
    a0 = Math.atan2(E[1] - C[1], E[0] - C[0])
  } else a0 = Math.atan2(P0[1] - C[1], P0[0] - C[0]) - 0.02

  // 2) Se enrosca bajando por la curva (hacia arriba la tapan las nubes): cruza la franja por encima y vuelve por detrás.
  const VUELTAS = 4.5
  const LARGO = -0.36 // radianes de arco que recorre (negativo: hacia abajo)
  const N = 420
  const r = (u: number) => RM - A * Math.cos(2 * Math.PI * VUELTAS * u)
  const pts = Array.from({ length: N + 1 }, (_, k) => ({ u: k / N, r: r(k / N), p: en(a0 + LARGO * (k / N), r(k / N)) }))
  let actual: Pt[] = dentro ? [tramos[0][tramos[0].length - 1]] : []
  const hojas: [number, number, number, number][] = []
  pts.forEach((q, k) => {
    const dr = pts[Math.min(k + 1, N)].r - pts[Math.max(k - 1, 0)].r
    const detras = q.r > R(407) && q.r < R(422) && dr < 0
    if (detras) {
      if (actual.length > 1) tramos.push(actual)
      actual = []
    } else actual.push(q.p)
    // Hojitas en las vueltas exteriores.
    if (k > 0 && k < N && q.r >= pts[k - 1].r && q.r >= pts[k + 1].r) {
      const a = a0 + LARGO * q.u
      hojas.push([...q.p, (a * 180) / Math.PI - 30, 0.8])
    }
  })
  // Rizo final.
  const [xf, yf] = pts[N].p
  actual.push(...([[xf - 3, yf + 7], [xf, yf + 13], [xf + 6, yf + 12], [xf + 6, yf + 7], [xf + 2, yf + 6]] as Pt[]))
  tramos.push(actual)

  // Tiempos: crece de abajo hacia arriba (del rizo al ramo) a velocidad constante, en DUR_RAIZ segundos.
  const hueco = R(13) * 1.2 // lo que "recorre" por detrás de la franja
  const largos = tramos.map(largoDe)
  const VEL = (largos.reduce((a, b) => a + b, 0) + hueco * (tramos.length - 1)) / DUR_RAIZ
  let t = INICIO_RAIZ
  const partes = tramos
    .map((ps, i) => ({ ps: [...ps].reverse(), largo: largos[i], ancho: 2.2 - (i / tramos.length) * 0.9 }))
    .reverse()
    .map(({ ps, largo, ancho }) => {
      const parte = { d: trazo(ps), retraso: t, dur: largo / VEL, ancho }
      t += largo / VEL + hueco / VEL
      return parte
    })
  return { partes, hojas }
}

function RaizMarco({ escala }: { escala: number }) {
  const { partes, hojas } = raizHacia(escala)
  const lado = (
    <>
      <g fill="none" stroke="#C06C8A" strokeOpacity="0.7" strokeLinecap="round" strokeLinejoin="round">
        {partes.map(({ d, retraso, dur, ancho }, i) => (
          <path key={i} d={d} pathLength={1} strokeDasharray="1" strokeWidth={ancho}
            style={{ animation: `hGrow ${dur.toFixed(2)}s linear ${retraso.toFixed(2)}s both` }} />
        ))}
      </g>
      <g fill="#FFF1F5" fillOpacity="0.85" stroke="#C06C8A" strokeOpacity="0.65" strokeWidth="0.8">
        {hojas.map(([x, y, a, e], i) => (
          <path key={i} d="M0 0 C 4 -5 12 -5 16 0 C 12 5 4 5 0 0 Z M1 0 H14" transform={`translate(${f1(x)} ${f1(y)}) rotate(${Math.round(a)}) scale(${e})`}
            style={{ animation: `hFade .6s ease ${(INICIO_RAIZ + DUR_RAIZ * (1 - (i + 1) / (hojas.length + 1))).toFixed(2)}s both` }} />
        ))}
      </g>
    </>
  )
  return (
    <svg aria-hidden="true" viewBox="0 0 1040 640" className="pointer-events-none absolute inset-x-0 top-0 h-[640px] w-[1040px] overflow-visible">
      {lado}
      <g transform="translate(1040 0) scale(-1 1)">{lado}</g>
    </svg>
  )
}

/** Lienzo de 1040px con todo el contenido animado. */
function Escenario({ escala, escalaProhibidos, bajar, amplio }: { escala: number; escalaProhibidos: number; bajar: number; amplio: boolean }) {
  const [tendal, setTendal] = useState(false)
  useEffect(() => {
    const t = window.setTimeout(() => setTendal(true), DEMORA_TENDAL * 1000)
    return () => window.clearTimeout(t)
  }, [])
  return (
    <div className="absolute z-2 h-[640px] w-[1040px] origin-top" style={{ top: MARGEN_SUP, left: '50%', transform: `translateX(-50%) scale(${escala})` }}>
      <h2 id="vestimenta-titulo" className="absolute inset-x-0 top-[20px] m-0 text-center font-pinyon text-[52px] leading-[1.1] font-normal text-[#8E2A55] [text-shadow:0_1px_0_rgba(255,255,255,.6)]"
        style={{ animation: 'vRise 1s ease both' }}>
        Código de vestimenta
      </h2>
      <img loading="lazy" decoding="async" src={img.divisor} alt="" aria-hidden="true" className="absolute top-[82px] left-[390px] h-[36.4px] w-[260px]" style={{ animation: 'vFade .8s ease .25s both' }} />
      <p className="absolute inset-x-0 top-[116px] m-0 text-center font-cinzel text-[17px] font-bold tracking-[.42em] text-[#8E2A55]" style={{ animation: 'vFade .8s ease .35s both' }}>{EVENTO.vestimenta.toUpperCase()}</p>

      {/* Raíz rosada que une el tendedero con la curva del marco (nace detrás de las rosas) */}
      {/* En el celular el marco queda fuera de pantalla: la raíz no se monta */}
      {amplio && <RaizMarco escala={escala} />}
      {/* Cuando la raíz termina de crecer aparece el tendedero; sus tiempos cuentan desde ese momento */}
      {tendal && <Tendal bajar={bajar} ampliar={escalaProhibidos / escala} />}
    </div>
  )
}

/** Tendedero de rosas con lo que cuelga de él (traje y vestido), sus nombres y los colores que no. */
function Tendal({ bajar, ampliar }: { bajar: number; ampliar: number }) {
  return (
    <>
      {/* Guirnalda de rosas de la que cuelgan las prendas */}
      <FloraQueCrece src={img.floraHeader} className="top-[130.21px] left-[128px] h-[128.05px] w-[392px]" animacion={`${TENDAL_DUR}s cubic-bezier(.3,.7,.2,1) ${TENDAL_DESDE}s`} />
      <FloraQueCrece src={img.floraHeader} className="top-[130.21px] left-[520px] h-[128.05px] w-[392px]" espejo animacion={`${TENDAL_DUR}s cubic-bezier(.3,.7,.2,1) ${TENDAL_DESDE}s`} />

      {/* Traje y vestido: el punto medio entre el centro de cada uno cae en 520, el eje del título y los colores */}
      <PrendaColgada src={vest.traje} alt="Traje oscuro de gala (permitido)" left={360.45} w={119.8} h={325.76} giro={417.95} caida={CAIDA_TRAJE} meceDesde={CAIDA_TRAJE + 1.3} pan={-0.2} />
      <Chispas x={417.95} y={190} retraso={CAIDA_TRAJE + DESTELLO_PRENDA} />
      <PrendaColgada src={vest.vestidoBlanco} alt="Vestido largo blanco (permitido)" left={504.25} w={230.8} h={327.36} giro={608.3} caida={CAIDA_VESTIDO} meceDesde={CAIDA_VESTIDO + 1.3} pan={0.15} />
      <Chispas x={608.3} y={190} retraso={CAIDA_VESTIDO + DESTELLO_PRENDA} />


      {/* Colores prohibidos: centrados verticalmente entre las prendas y el botón (en el celular, más grandes) */}
      <div className="pointer-events-none absolute inset-0"
        style={{ transformOrigin: `${ANCHO / 2}px ${PROHIBIDOS_ARRIBA}px`, transform: `translateY(${bajar.toFixed(1)}px) scale(${ampliar.toFixed(3)})` }}>
        <ColoresNo />
      </div>
    </>
  )
}

/** Pájaro azul que cruza la sección (hoja de 4 fotogramas). */
function PajarosVolando() {
  return (
    <div aria-hidden="true" className="absolute z-2 bg-no-repeat"
      style={{ width: 70, aspectRatio: ASPECTO_PAJARO, backgroundImage: `url(${img.pajaro})`, backgroundSize: '400% 100%', filter: FILTRO_PAJARO_AZUL, animation: 'vFlap .5s steps(4, jump-none) infinite, vFly1 22s linear 1.5s infinite backwards' }} />
  )
}

/** Sección "Código de vestimenta": formal, sin rosados, azul marino, beige ni champaña. */
/**
 * Imágenes de la presentación (se montan al entrar la sección en pantalla): se descargan y decodifican
 * apenas se monta la sección, segundos antes de llegar. Si no, bajaban y se decodificaban en medio del
 * desplazamiento de la sección 1 a la 2, que se entrecortaba (sobre todo en el visor de WhatsApp).
 */
function usePrecargarPresentacion() {
  useEffect(() => {
    const enReposo = window.requestIdleCallback ?? ((f: () => void) => window.setTimeout(f, 200))
    const r = enReposo(() => {
      for (const src of [vest.traje, vest.vestidoBlanco, img.floraHeader]) {
        const i = new Image()
        i.decoding = 'async'
        i.src = src
        void i.decode?.().catch(() => {})
      }
    })
    return () => (window.cancelIdleCallback ?? window.clearTimeout)(r)
  }, [])
}

export function CodigoVestimenta() {
  usePrecargarPresentacion()
  const [ref, visto] = useVisto<HTMLElement>()
  const { escala, escalaProhibidos, bajar } = useEscala(ref)
  const amplio = useAnchoMinimo(ANCHO_AMPLIO)
  const enPantalla = useEnPantalla(ref)
  useSonidos(visto, enPantalla)
  const [mostrarBoton, setMostrarBoton] = useState(false)
  useEffect(() => {
    if (!visto) return
    const t = window.setTimeout(() => setMostrarBoton(true), INICIO_BOTON * 1000)
    return () => window.clearTimeout(t)
  }, [visto])

  return (
    <section ref={ref} id="vestimenta" aria-labelledby="vestimenta-titulo"
      className="relative h-[max(540px,100svh)] overflow-hidden font-cormorant text-[#6B2B45]">
      <Decoracion visto={visto} amplio={amplio} />
      {/* El contenido se monta al entrar en pantalla, para que sus animaciones arranquen ahí */}
      {visto ? (
        <>
          <Petalos pocos={!amplio} />
          <Escenario escala={escala} escalaProhibidos={escalaProhibidos} bajar={bajar} amplio={amplio} />
          {amplio && <PajarosVolando />}
        </>
      ) : (
        <h2 id="vestimenta-titulo" className="sr-only">Código de vestimenta</h2>
      )}
      <BotonConfirmar grande visible={mostrarBoton} destino="confirmar" paso="2/3" className="absolute inset-x-0 bottom-0 z-3" />
    </section>
  )
}

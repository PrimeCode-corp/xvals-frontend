import { useEffect, useLayoutEffect, useState, type CSSProperties, type PointerEvent, type RefObject } from 'react'
import { ASPECTO_PAJARO, FILTRO_PAJARO_AZUL, img } from '../hero/assets'
import { BotonConfirmar } from '../hero/BotonConfirmar'
import { useAnchoMinimo } from '../hero/pantalla'
import { Ramas } from '../hero/HeroPC'
import { Destello, Mariposa } from '../hero/Decor'
import '../hero/hero.css'
import { alfiler, campanitaBoton, centelleo, cinta, crecerRaiz, desplegarTendal, golpeSello, polvoDeHada, prendaCuelga, roceTela } from '../hero/sonidos'
import { vest } from './assets'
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

/** Prendas prohibidas: la primera entra a los 3s y cada 3.2s pasa otra (4 prendas: ciclo de 12.8s). */
const INICIO_NO = 3
const PASO_NO = 3.2
/** Dentro de su paso: queda en el gancho a los 0.88s y recibe el sello a los 1.536s. */
const CUELGA_NO = 0.88
const PRIMER_SELLO = INICIO_NO + 1.536

/** La raíz enroscada en el marco crece primero (de abajo hacia arriba, hasta donde estarán las rosas). */
const INICIO_RAIZ = 0.5
const DUR_RAIZ = 0.5
/**
 * Después aparece el tendedero: todo lo que depende de él (prendas, sellos, telas, sus sonidos y el botón)
 * se monta con esta demora, así sus tiempos originales siguen valiendo relativos a ese momento.
 */
const DEMORA_TENDAL = INICIO_RAIZ + DUR_RAIZ - 0.5

/** Cuándo aparece el botón (s desde que la sección entra en pantalla). */
const INICIO_BOTON = DEMORA_TENDAL + 2.4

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

/** Prendas prohibidas que pasan por el tercer gancho, cada 3.2s, en un ciclo de 12.8s. */
const CICLO_NO = 12.8
const PROHIBIDAS = [
  { src: vest.noTrajeBeige, etiqueta: 'Trajes beige', left: 685.19, w: 98.37, h: 304.96, retraso: 3 },
  { src: vest.noChampana, etiqueta: 'Champaña', left: 675.93, w: 104.92, h: 314.24, retraso: 6.2 },
  { src: vest.noTrajeMarino, etiqueta: 'Trajes azul marino', left: 688.56, w: 93.3, h: 306, retraso: 9.4 },
  { src: vest.noVestidoRosado, etiqueta: 'Vestidos rosados', left: 678.63, w: 123.28, h: 315.84, retraso: 12.6 },
]

/**
 * Color de una muestra de tela, tomado de las ilustraciones que reemplaza: tono medio, sombra de los
 * pliegues y brillo del satén. `lentejuelas` agrega la trama de la tela de champaña.
 */
type ColorTela = { medio: string; sombra: string; brillo: string; lentejuelas?: boolean }
/** Telas con alfiler (dibujadas con CSS): [color, nombre, x, alto, inclinación, retraso]. */
type Tela = [ColorTela, string, number, number, number, number]
const TELAS_ROSA: Tela[] = [
  [{ medio: '#fba6b7', sombra: '#f26985', brillo: '#fde3e6' }, 'Rosa palo', 378, 52, -6, 3.6],
  [{ medio: '#f57391', sombra: '#cc3a59', brillo: '#fdc7d0' }, 'Rosado', 438, 52, 4, 3.78],
  [{ medio: '#d74063', sombra: '#a81c3a', brillo: '#ff9db8' }, 'Rosa viejo', 498, 52, -3, 3.96],
  [{ medio: '#f12b75', sombra: '#c4033a', brillo: '#f8a6d0' }, 'Fucsia', 558, 52, 5, 4.14],
  [{ medio: '#ba0a53', sombra: '#6e0024', brillo: '#ef74ae' }, 'Magenta', 618, 52, -4, 4.32],
]
const TELAS_OTRAS: Tela[] = [
  [{ medio: '#0c2342', sombra: '#010c1d', brillo: '#647ca1' }, 'Azul marino', 438, 52, -4, 4.4],
  [{ medio: '#e1b591', sombra: '#b8835a', brillo: '#fce6d2' }, 'Beige', 498, 50, 3, 4.58],
  [{ medio: '#d69874', sombra: '#974828', brillo: '#ffe7cc', lentejuelas: true }, 'Champaña', 558, 50, -3, 4.76],
]

const SOMBRA_PRENDA = 'drop-shadow(0 10px 10px rgba(110,40,70,.18))'
const LEYENDA = 'absolute m-0 flex justify-center'

/*
 * Leyenda en cinta de tela: cuerpo color crema con costura punteada dorada y puntas en cola de golondrina
 * dobladas por detrás. El check / la equis van "a mano", como trazos de tinta.
 */
const CINTA = {
  si: { fondo: 'linear-gradient(#FFFDF9, #F6EADF)', borde: '#C9A15A', cola: '#E8D3BC', pliegue: '#B99872', tinta: '#2F6B4A' },
  no: { fondo: 'linear-gradient(#FFF7F9, #F7DDE6)', borde: '#C98AA2', cola: '#EBC1CF', pliegue: '#B06F89', tinta: '#8E2A55' },
}
function Cinta({ si, children }: { si: boolean; children: string }) {
  const c = CINTA[si ? 'si' : 'no']
  const cola = (lado: 'izq' | 'der') => (
    <svg viewBox="0 0 18 30" aria-hidden="true" className={`absolute top-[6px] h-[30px] w-[18px] ${lado === 'izq' ? '-left-[13px]' : '-right-[13px] -scale-x-100'}`}>
      <path d="M18 0 H0 L6 15 L0 30 H18 Z" fill={c.cola} stroke={c.borde} strokeWidth="0.8" />
      {/* pliegue: la parte de la cinta que se dobla hacia atrás */}
      <path d="M12 24 H18 V30 Z" fill={c.pliegue} opacity="0.8" />
    </svg>
  )
  return (
    <span className="relative inline-flex">
      {cola('izq')}
      {cola('der')}
      <span className="relative flex h-[30px] items-center gap-[6px] px-[14px] shadow-[0_2px_4px_rgba(110,40,70,0.16)]"
        style={{ background: c.fondo, borderTop: `1px solid ${c.borde}`, borderBottom: `1px solid ${c.borde}` }}>
        {/* costura */}
        <span aria-hidden="true" className="pointer-events-none absolute inset-x-[3px] inset-y-[3px] border-y border-dashed" style={{ borderColor: `${c.borde}AA` }} />
        <svg viewBox="0 0 20 18" aria-hidden="true" className="h-[15px] w-[17px] shrink-0">
          <path d={si ? 'M2.5 9.5 C4.5 10.5 6.2 12.6 7.4 15 C9.6 9.6 13 5.2 17.8 2.4' : 'M4 3.5 C8 7.5 11.5 11 16 15 M15.5 3 C11.5 7 8 11 3.8 15.2'}
            fill="none" stroke={c.tinta} strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <span className="font-cormorant text-[19px] leading-none font-bold whitespace-nowrap italic" style={{ color: c.tinta }}>{children}</span>
      </span>
    </span>
  )
}

/**
 * Sonidos sincronizados con las animaciones (s desde que la sección entra en pantalla):
 * entrada del título, la raíz que crece, el tendedero que se despliega, prendas que cuelgan con su destello,
 * cintas de las leyendas, telas prendidas con alfiler, el botón y, en bucle, cada prenda prohibida con su sello.
 */
function useSonidos(visto: boolean, enPantalla: RefObject<boolean>) {
  useEffect(() => {
    if (!visto) return
    const timers: number[] = []
    let bucle: number | undefined
    const a = (s: number, f: () => void) => timers.push(window.setTimeout(f, s * 1000))
    /** Relativo a cuando aparece el tendedero (como las animaciones de `Tendal`). */
    const en = (s: number, f: () => void) => a(DEMORA_TENDAL + s, f)

    // Antes del tendedero: el título entra con un poco de polvo mágico y la raíz crece en el marco.
    a(0.05, () => polvoDeHada({ dur: 0.8, panDesde: -0.35, panHasta: 0.35 }))
    a(INICIO_RAIZ, () => crecerRaiz({ dur: DUR_RAIZ }))
    // El tendedero se despliega desde las rosas de los extremos (vGrowL: 1.6s desde 0.6s).
    en(0.6, () => desplegarTendal({ dur: 1.4 }))
    // El "tic" del gancho suena 0.3s después del roce: lo alineamos con el 35% de vDrop (1.3s).
    en(1.4 + 0.455 - 0.3, () => prendaCuelga({ pan: -0.38 }))
    en(1.7 + 0.455 - 0.3, () => prendaCuelga({ pan: -0.05 }))
    // Destello de cada prenda permitida al quedar colgada, y sus cintas.
    en(1.82, () => centelleo({ pan: -0.38 }))
    en(2.12, () => centelleo({ pan: -0.05 }))
    en(2.4, () => cinta({ pan: -0.38 }))
    en(2.6, () => cinta({ pan: -0.05 }))
    for (const [, , left, , , retraso] of [...TELAS_ROSA, ...TELAS_OTRAS]) en(retraso + 0.36, () => alfiler({ pan: (left - 520) / 600 }))
    a(INICIO_BOTON + 0.2, () => campanitaBoton())
    en(INICIO_NO, () => {
      const paso = () => {
        if (!enPantalla.current || document.hidden) return
        prendaCuelga({ retraso: CUELGA_NO - 0.3, pan: 0.35 })
        cinta({ retraso: 0.8, pan: 0.35 }) // vCap empieza al 6.25% del ciclo
        golpeSello({ retraso: PRIMER_SELLO - INICIO_NO, pan: 0.35 })
        centelleo({ retraso: PRIMER_SELLO - INICIO_NO + 0.06, pan: 0.35 })
      }
      paso()
      bucle = window.setInterval(paso, PASO_NO * 1000)
    })
    return () => {
      timers.forEach((t) => window.clearTimeout(t))
      window.clearInterval(bucle)
    }
  }, [visto, enPantalla])
}

/** Bloque de colores prohibidos (leyendas + telas), en px del escenario: de la primera leyenda al pie de las telas. */
const PROHIBIDOS_ARRIBA = 556
const PROHIBIDOS_ABAJO = 714
/**
 * Pie de las leyendas "✓ Traje / ✓ Vestido de gala" y distancia del borde inferior al tope de la píldora del botón
 * (contenedor de 88px con la píldora de 44px centrada): entre ambos se centra ese bloque.
 */
const FIN_LEYENDAS = 548
const TOPE_BOTON = 66
/**
 * Ancho mínimo que debe verse en pantallas angostas: las prendas y sus leyendas (x 190–850).
 * Los extremos de la guirnalda pueden salirse por los lados; así en el celular el escenario no queda diminuto.
 */
const ANCHO_PRENDAS = 660
/**
 * Desde este ancho se montan mariposas, pájaros, las ramas de la pared y la raíz del marco.
 * En el celular quedan fuera de pantalla o solo recargan la animación.
 */
const ANCHO_AMPLIO = 768
/** Ancho del bloque de colores prohibidos (la leyenda más larga). */
const ANCHO_PROHIBIDOS = 520

/**
 * Escala del escenario para que quepa entre el título y el botón (nunca mayor que el diseño), la del bloque
 * de colores prohibidos (en el celular puede ser mayor: es más angosto que el escenario) y cuánto bajar
 * (px del escenario) ese bloque para que quede centrado entre las leyendas y el botón.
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
      const escalaProhibidos = Math.max(escala, Math.min(1, porAlto, (width - 24) / ANCHO_PROHIBIDOS))
      const desde = MARGEN_SUP + FIN_LEYENDAS * escala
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

/** Estallido de chispas doradas en (x, y). Con `ciclo` se repite cada 3.2s (un sello por prenda). */
function Chispas({ x, y, retraso, ciclo = false }: { x: number; y: number; retraso: number; ciclo?: boolean }) {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute" style={{ left: x, top: y }}>
      {RAYOS.map(([dx, dy, t], i) => (
        <svg key={i} viewBox="0 0 20 20" className="absolute opacity-0"
          style={{
            width: t, height: t, left: -t / 2, top: -t / 2, '--dx': `${dx}px`, '--dy': `${dy}px`,
            filter: 'drop-shadow(0 0 4px rgba(255, 236, 170, 1)) drop-shadow(0 1px 1px rgba(138, 90, 18, 0.5))',
            animation: ciclo ? `vChispaCiclo 3.2s ease-out ${retraso}s infinite both` : `vChispa 0.9s ease-out ${retraso}s both`,
          } as CSSProperties}>
          <path d={SPARK} fill="#F2C65A" />
        </svg>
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

/**
 * Muestra de tela de satén prendida con un alfiler dorado, solo con CSS: pliegues en diagonal con
 * su brillo, la tela fruncida hacia el alfiler y un borde deshilachado apenas marcado.
 */
function MuestraTela({ c }: { c: ColorTela }) {
  const fondo = [
    `radial-gradient(90% 55% at 28% 22%, ${c.brillo}b3, transparent 65%)`,
    // Dos pliegues curvos: la sombra de uno y el brillo del otro.
    `radial-gradient(150% 80% at -10% 115%, transparent 52%, ${c.sombra}73 60%, transparent 68%)`,
    `radial-gradient(120% 70% at 110% -10%, transparent 50%, ${c.brillo}8c 57%, transparent 64%)`,
    ...(c.lentejuelas ? LENTEJUELAS : []),
    `linear-gradient(128deg, ${c.sombra} 0%, ${c.medio} 22%, ${c.brillo} 38%, ${c.medio} 52%, ${c.sombra} 70%, ${c.medio} 86%, ${c.brillo} 100%)`,
  ].join(', ')
  return (
    <>
      <span className="absolute inset-x-0 top-[5px] bottom-0"
        style={{
          background: fondo,
          clipPath: 'polygon(3% 9%, 26% 3%, 50% 0, 74% 3%, 97% 9%, 100% 52%, 97% 97%, 50% 100%, 3% 97%, 0 52%)',
          boxShadow: `inset 0 0 0 1px ${c.sombra}40, inset 0 -3px 4px ${c.sombra}55`,
        }} />
      {/* Alfiler: cabeza de perla dorada y la punta que entra en la tela */}
      <span className="absolute top-[3px] left-[calc(50%-0.5px)] h-[7px] w-px bg-[#9a7a3c]" />
      <span className="absolute top-0 left-[calc(50%-3.5px)] size-[7px] rounded-full shadow-[0_1px_1.5px_rgba(80,40,10,0.4)]"
        style={{ background: 'radial-gradient(circle at 35% 30%, #fff8df, #e7bd62 48%, #9a6a1c)' }} />
    </>
  )
}

/** Al pasar el cursor, la tela se sacude desde su alfiler y tintinea. */
function FilaTelas({ telas }: { telas: Tela[] }) {
  return telas.map(([color, nombre, left, h, r, retraso], i) => (
    <span key={i} role="img" aria-label={nombre} title={nombre}
      onPointerEnter={(e) => { if (sacudir(e.currentTarget, [r, r + 12, r - 9, r + 5, r - 2, r], 750)) alfiler({ pan: (left - 520) / 600 }) }}
      className="pointer-events-auto absolute w-[44px] origin-top opacity-0 drop-shadow-[0_4px_5px_rgba(110,40,70,0.2)]"
      style={{ '--r': `${r}deg`, left, top: telas === TELAS_ROSA ? 576 : 662, height: h, animation: `vPop 0.6s cubic-bezier(0.2, 0.9, 0.3, 1.3) ${retraso}s both` } as CSSProperties}>
      <MuestraTela c={color} />
    </span>
  ))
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
      <img loading="lazy" decoding="async" src={img.divisor} alt="" aria-hidden="true" className="absolute top-[82px] left-[390px] h-[36.4px] w-[260px]" style={{ animation: 'vFade 1s ease .4s both' }} />
      <p className="absolute inset-x-0 top-[116px] m-0 text-center font-cinzel text-[17px] font-bold tracking-[.42em] text-[#8E2A55]" style={{ animation: 'vFade 1s ease .6s both' }}>{EVENTO.vestimenta.toUpperCase()}</p>

      {/* Raíz rosada que une el tendedero con la curva del marco (nace detrás de las rosas) */}
      {/* En el celular el marco queda fuera de pantalla: la raíz no se monta */}
      {amplio && <RaizMarco escala={escala} />}
      {/* Cuando la raíz termina de crecer aparece el tendedero; sus tiempos cuentan desde ese momento */}
      {tendal && <Tendal bajar={bajar} ampliar={escalaProhibidos / escala} />}
    </div>
  )
}

/** Tendedero de rosas con todo lo que cuelga de él: prendas, prohibidas con sello, leyendas y telas. */
function Tendal({ bajar, ampliar }: { bajar: number; ampliar: number }) {
  return (
    <>
      {/* Guirnalda de rosas de la que cuelgan las prendas */}
      <img loading="lazy" decoding="async" src={img.floraHeader} alt="" aria-hidden="true" className="absolute top-[130.21px] left-[128px] h-[128.05px] w-[392px]" style={{ animation: 'vGrowL 1.6s cubic-bezier(.3,.7,.2,1) .6s both' }} />
      <img loading="lazy" decoding="async" src={img.floraHeader} alt="" aria-hidden="true" className="absolute top-[130.21px] left-[520px] h-[128.05px] w-[392px]" style={{ transform: 'scaleX(-1)', animation: 'vGrowL 1.6s cubic-bezier(.3,.7,.2,1) .6s both' }} />

      {/* Lo que sí */}
      <PrendaColgada src={vest.traje} alt="Traje oscuro de gala (permitido)" left={235.5} w={119.8} h={325.76} giro={293} caida={1.4} meceDesde={2.7} pan={-0.3} />
      <Chispas x={293} y={190} retraso={1.82} />
      <PrendaColgada src={vest.vestidoBlanco} alt="Vestido largo blanco de gala (permitido)" left={386.95} w={230.8} h={327.36} giro={491} caida={1.7} meceDesde={3} pan={-0.05} />
      <Chispas x={491} y={190} retraso={2.12} />

      {/* Lo que no: pasan por el tercer gancho y reciben el sello */}
      {PROHIBIDAS.map((p) => (
        <div key={p.etiqueta}>
          <div className="absolute inset-0 opacity-0" style={{ transformOrigin: '733px 186px', animation: `vNo ${CICLO_NO}s linear ${p.retraso}s infinite backwards` }}>
            <img loading="lazy" decoding="async" src={p.src} alt={`No permitido: ${p.etiqueta}`} className="absolute top-[186px] block" style={{ left: p.left, width: p.w, height: p.h, filter: SOMBRA_PRENDA }} />
            <img loading="lazy" decoding="async" src={vest.selloX} alt="" aria-hidden="true" className="absolute top-[268px] left-[698px] h-[98.88px] w-[70px] opacity-0 drop-shadow-[0_4px_6px_rgba(80,10,30,0.35)]"
              style={{ animation: `vStamp ${CICLO_NO}s linear ${p.retraso}s infinite backwards` }} />
          </div>
          <p className={`${LEYENDA} top-[516px] left-[603px] w-[260px] opacity-0`} style={{ animation: `vCap ${CICLO_NO}s linear ${p.retraso}s infinite backwards` }}>
            <Cinta si={false}>{p.etiqueta}</Cinta>
          </p>
        </div>
      ))}
      {/* Destello en cada sello (una prenda cada 3.2s) */}
      <Chispas x={733} y={317} retraso={PRIMER_SELLO} ciclo />
      <p className={`${LEYENDA} top-[516px] left-[193px] w-[200px]`} style={{ animation: 'vFade .8s ease 2.4s both' }}><Cinta si>Traje</Cinta></p>
      <p className={`${LEYENDA} top-[516px] left-[391px] w-[200px]`} style={{ animation: 'vFade .8s ease 2.6s both' }}><Cinta si>Vestido de gala</Cinta></p>

      {/* Colores prohibidos: centrados verticalmente entre las leyendas y el botón (en el celular, más grandes) */}
      <div className="pointer-events-none absolute inset-0"
        style={{ transformOrigin: `${ANCHO / 2}px ${PROHIBIDOS_ARRIBA}px`, transform: `translateY(${bajar.toFixed(1)}px) scale(${ampliar.toFixed(3)})` }}>
        <p className="absolute inset-x-0 top-[556px] m-0 text-center font-cinzel text-[12px] font-bold tracking-[.22em] whitespace-nowrap text-[#8E2A55]" style={{ animation: 'vRise .8s ease 3.4s both' }}>
          PROHIBIDO EL ROSADO EN TODAS SUS TONALIDADES
        </p>
        <FilaTelas telas={TELAS_ROSA} />
        <p className="absolute inset-x-0 top-[642px] m-0 text-center font-cinzel text-[12px] font-bold tracking-[.22em] whitespace-nowrap text-[#8E2A55]" style={{ animation: 'vRise .8s ease 4.2s both' }}>
          TAMPOCO AZUL MARINO, BEIGE NI CHAMPAÑA
        </p>
        <FilaTelas telas={TELAS_OTRAS} />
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
export function CodigoVestimenta() {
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

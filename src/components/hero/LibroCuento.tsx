import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { img } from './assets'
import { Destello, EsquinaFlores, Flores } from './Decor'
import { Hadas } from './Hadas'
import { ES_MOVIL } from './pantalla'
import { useEscenaIniciada } from './escena'
import { abrirLibro, ardillaContenta, ardillaCuriosa, ardillaRoce, ardillaSusto, candado, centelleo, polvoDeHada, rafaga } from './sonidos'
import { EVENTO, FAMILIA, QUINCEANERA } from '../../datos'
import { ModalUbicacion } from '../confirmar/modales'
import { desplazarA } from './desplazar'
import '../confirmar/confirmar.css'

/**
 * [ms desde que monta, sonido]. Tiempos tomados de los keyframes de Hadas:
 * estelas xvTrA/xvTrB se dibujan de ~0.3 s a 1.5 s, estrellas xvSt1/2 a ~1.7 s,
 * destello xvBu1 al tirar del candado (~3 s), destello xvBu2 + estrella xvSt3 al abrir (~4.9 s).
 */
const SONIDOS_INTRO: [number, () => void][] = [
  [300, () => polvoDeHada({ dur: 1.2, panDesde: -0.6, panHasta: 0.4 })],
  [550, () => polvoDeHada({ dur: 0.95, panDesde: -0.5, panHasta: 0.5 })],
  [1700, () => centelleo({ pan: 0.4 })],
  [1850, () => centelleo({ pan: 0.25 })],
  [3000, () => rafaga({ pan: 0.5 })],
  [4900, () => rafaga({ pan: 0.45 })],
  [5100, () => centelleo({ pan: 0.35 })],
]

/** Nombre del local en la página del libro: abre «Cómo llegar» (o Google Maps). */
const ENLACE_LUGAR = 'inline cursor-pointer border-0 bg-transparent p-0 font-[inherit] text-[inherit] italic underline decoration-[rgba(158,46,88,0.45)] decoration-dotted underline-offset-[0.4cqh] transition-colors hover:text-[#8E2A55] hover:decoration-solid'
const FLIP_EASE ='cubic-bezier(0.65, 0.05, 0.25, 1)'
const ORNAMENTO = 'hue-rotate(-45deg) saturate(0.8) brightness(1.08)'

/** Botón rosado del marco de la tarjeta. */
const remache: CSSProperties = {
  background: 'radial-gradient(circle at 35% 35%, #FFE9EF, #E596AA 45%, #A8506E)',
  boxShadow: '0 0.15cqh 0.3cqh rgba(122, 46, 80, 0.45)',
}
const REMACHES: CSSProperties[] = [25, 50, 75].flatMap((p) => [
  { left: `calc(${p}% - 0.55cqh)`, top: '0.95cqh' },
  { left: `calc(${p}% - 0.55cqh)`, bottom: '0.95cqh' },
  { top: `calc(${p}% - 0.55cqh)`, left: '0.85cqh' },
  { top: `calc(${p}% - 0.55cqh)`, right: '0.85cqh' },
])

/** Esquineros dorados (teñidos a rosa). */
const ESQUINAS: { pos: CSSProperties; transform?: string }[] = [
  { pos: { left: 0, top: 0 } },
  { pos: { right: 0, top: 0 }, transform: 'scaleX(-1)' },
  { pos: { left: 0, bottom: 0 }, transform: 'scaleY(-1)' },
  { pos: { right: 0, bottom: 0 }, transform: 'rotate(180deg)' },
]

const ENREDADERAS = [
  { side: 'left', top: 13, transform: 'none', delay: 1.5 },
  { side: 'left', top: 28, transform: 'scaleY(-1)', delay: 1.7 },
  { side: 'left', top: 43, transform: 'none', delay: 1.9 },
  { side: 'right', top: 13, transform: 'scaleX(-1)', delay: 1.5 },
  { side: 'right', top: 28, transform: 'scaleX(-1) scaleY(-1)', delay: 1.7 },
  { side: 'right', top: 43, transform: 'scaleX(-1)', delay: 1.9 },
] as const

/** Polvo de hada que sale del libro al abrirse: [left, top, dx, dy, delay]. */
const POLVO = [
  [10, 48, 22, -30, 0], [12, 60, 30, -22, 0.15], [8, 40, 18, -36, 0.3], [14, 70, 34, -14, 0.1],
  [9, 30, 26, -40, 0.45], [11, 55, 38, -28, 0.6], [13, 80, 28, -8, 0.35], [7, 22, 16, -18, 0.75],
  [10, 65, 40, -38, 0.9], [12, 35, 30, -46, 1.05],
]

const textoBrillo = (stops: string): CSSProperties => ({
  background: `linear-gradient(100deg, ${stops})`,
  backgroundSize: '200% auto',
  WebkitBackgroundClip: 'text',
  backgroundClip: 'text',
  color: 'transparent',
})

/**
 * Sonidos de la ardilla, sincronizados con ardillaAsoma (empieza 2.9 s después de abrir el libro
 * y dura 3.4 s): [ms desde que se abre, sonido]. Los % son los de los keyframes.
 */
const ARDILLA_INICIO = 2900
const ARDILLA_DUR = 3400
const enArdilla = (pct: number) => ARDILLA_INICIO + ARDILLA_DUR * pct
const SONIDOS_ARDILLA: [number, () => void][] = [
  [enArdilla(0.18), () => ardillaCuriosa()], // va llegando al asomo (24%)
  [enArdilla(0.38), () => ardillaSusto()], // se sobresalta (40%)
  [enArdilla(0.42), () => ardillaRoce()], // se esconde tras la falda (→47%)
  [enArdilla(0.7), () => ardillaRoce()], // vuelve a salir (68%→90%)
  [enArdilla(0.9), () => ardillaContenta()], // ya afuera
]

/** Interior del libro: la invitación propiamente dicha. */
function Pagina() {
  const [verMapa, setVerMapa] = useState(false)
  const iniciada = useEscenaIniciada()
  useEffect(() => {
    if (!iniciada) return
    const timers = SONIDOS_ARDILLA.map(([ms, sonar]) => window.setTimeout(sonar, ms))
    return () => timers.forEach((t) => window.clearTimeout(t))
  }, [iniciada])

  return (
    <>
      {ENREDADERAS.map((e, i) => (
        <div key={i} aria-hidden="true" className="absolute z-4 h-[15.2cqh] w-[3.7cqh]"
          style={{ [e.side]: '0.6cqh', top: `${e.top}cqh`, transform: e.transform, animation: `xvFade 1.4s ease ${e.delay}s both` }}>
          <img src={img.enredadera} alt="" className="size-full object-contain" />
        </div>
      ))}
      <EsquinaFlores className="-top-[3cqh] -right-[3.4cqh] z-5 size-[15cqh]" flip="scaleX(-1)" sway="xvSway 9s ease-in-out 0s infinite" />
      <EsquinaFlores className="-bottom-[2.5cqh] -left-[3cqh] z-5 size-[17cqh]" flip="scaleY(-1)" sway="xvSway 10s ease-in-out 0.5s infinite" />

      <div className="absolute inset-0 z-4 flex flex-col items-center px-[3.6cqh] pt-[4.2cqh] text-center">
        <div className="relative -mt-[1.4cqh] h-[15.8cqh] w-[26cqh] perspective-[40cqh]">
          <div className="size-full origin-[50%_100%] animate-[xvPopUp_1.5s_cubic-bezier(0.2,0.9,0.3,1.12)_1.1s_both]">
            <img src={img.castilloPopup} alt="" className="size-full object-contain drop-shadow-[0_0.6cqh_0.8cqh_rgba(122,46,80,0.22)]" />
          </div>
          <Destello className="top-[1cqh] left-[3cqh] size-[1.6cqh]" style={{ animation: 'xvTwinkle 2.4s ease-in-out 0s infinite' }} />
          <Destello className="top-[3cqh] right-[2cqh] size-[1.3cqh]" style={{ animation: 'xvTwinkle 2.8s ease-in-out 0.8s infinite' }} />
        </div>

        <p className="mt-[0.6cqh] font-pinyon text-[4.6cqh] leading-[1.1] text-rubi animate-[xvRise_1s_ease_1.3s_both]">Érase una vez</p>
        <p className="mx-auto mt-[0.4cqh] max-w-[36cqh] text-justify text-[2.05cqh] leading-[1.42] [text-align-last:center] animate-[xvRise_1s_ease_1.5s_both]">
          <img src={img.capitularE} alt="E" className="float-left mt-[0.2cqh] mr-[0.4cqh] h-[6cqh] w-[5.6cqh] drop-shadow-[0_0.2cqh_0.3cqh_rgba(122,46,80,0.2)]" />
          n un reino lleno de rosas y luz de luna, vivía una princesa llamada
        </p>
        {/* "Amanda / Claribel": un nombre sobre otro, el primero a la izquierda y el segundo a la derecha. Las dos
            líneas ocupan lo mismo que antes "Amanda" sola (8.6cqh × 1.12), para no empujar el resto de la página.
            El relleno arriba (compensado con el margen) deja sitio a la "A": el degradado se recorta a la caja. */}
        <h1
          className="mx-auto -mt-[2.6cqh] flex w-[31cqh] flex-col px-[2cqh] pt-[2.4cqh] font-pinyon text-[5.6cqh] font-normal leading-[1] drop-shadow-[0_0.2cqh_0.25cqh_rgba(255,255,255,0.95)]"
          style={{
            ...textoBrillo('#9E2E58 0%, #B23A64 26%, #C8913A 40%, #B23A64 54%, #9E2E58 75%, #B23A64 100%'),
            // En el celular el brillo que recorre el nombre no corre: anima background-position, que
            // repinta en cada cuadro y traba los visores lentos (p. ej. el de WhatsApp).
            animation: ES_MOVIL ? 'xvRise 1.1s ease 1.7s both' : 'xvRise 1.1s ease 1.7s both, xvShine 7s linear 3s infinite',
          }}
        >
          <span className="self-start">{QUINCEANERA.nombre}</span>
          <span className="-mt-[1.6cqh] self-end">{QUINCEANERA.segundoNombre}</span>
        </h1>
        <p className="max-w-[40cqh] text-[2.05cqh] italic leading-[1.42] animate-[xvRise_1s_ease_1.9s_both]">
          que está por cumplir quince años y quiere que seas parte de su cuento.
        </p>
        <p className="mt-[0.6cqh] font-cinzel text-[1.15cqh] leading-[1.4] tracking-[0.2cqh] whitespace-nowrap text-oro animate-[xvRise_1s_ease_2s_both]">
          Con la bendición de sus padres
          <br />
          <span className="text-[1.55cqh] font-semibold tracking-[0.12cqh]">{FAMILIA.padres.join(' y ')}</span>
        </p>
        <div aria-hidden="true" className="relative z-3 mt-[0.2cqh] h-[8.6cqh] w-[38cqh] animate-[xvBloom_1.2s_ease_2.1s_both]">
          <div className="size-full origin-[50%_100%] animate-[xvSwirl_9s_ease-in-out_3s_infinite]">
            <Flores pieza="ramo" />
          </div>
        </div>
      </div>

      <div aria-hidden="true" className="absolute top-[62.3cqh] left-[19.35cqh] z-5 h-[6.5cqh] w-[6.8cqh] animate-[xvBloom_1.1s_ease_2.2s_both]" style={{ transform: 'rotate(-16deg)' }}>
        <div className="size-full origin-[50%_80%] animate-[xvSway_8s_ease-in-out_2.5s_infinite]">
          <Flores pieza="rosa" />
        </div>
      </div>

      {/* Ardilla: asoma desde detrás del costado de la falda, se asusta y se esconde, vuelve a salir y se queda
          junto al vestido (que la cubre por delante), parpadeando.
          Recorte fijo: el borde izquierdo cae dentro de la zona sólida del vestido (su orilla está en ~23.1–24cqh
          entre 3 y 10cqh de alto) y el de abajo en la línea de sus patas, por encima de donde el ruedo se curva
          hacia adentro (~2.9cqh). Así nunca se la ve salir por debajo de la falda.
          Va dentro de una caja idéntica a la de la quinceañera, con su mismo balanceo (xvSwirl, mismo punto de giro),
          para que acompañe el vaivén del vestido. Posición dentro de esa caja: izq. 24.2cqh, abajo 2cqh
          (= 23.6cqh y 3.4cqh en la página). */}
      <div aria-hidden="true" className="pointer-events-none absolute bottom-[1.4cqh] -left-[0.6cqh] z-3 aspect-[720/902] h-[31cqh] origin-[50%_25%] animate-[xvSwirl_7s_ease-in-out_infinite]">
        <div className="absolute bottom-[2cqh] left-[24.2cqh] h-[7cqh] aspect-[585/711] [clip-path:inset(-20cqh_-20cqh_0_-0.3cqh)]">
          <div className="size-full origin-[0%_100%]" style={{ animation: 'ardillaAsoma 3.4s linear 2.9s both' }}>
            {/* La hoja (3 fotogramas) va dentro de un marco que recorta y el parpadeo la corre con transform:
                así lo mueve la tarjeta gráfica (con background-position se recalculaba en cada cuadro). */}
            <div className="size-full overflow-hidden drop-shadow-[0_0.4cqh_0.5cqh_rgba(122,46,80,0.25)]">
              <div className="h-full w-[300%] bg-no-repeat"
                style={{
                  backgroundImage: `url(${img.ardilla})`,
                  backgroundSize: '100% 100%',
                  animation: 'ardillaParpadeo 3.6s step-end 6.8s infinite',
                }} />
            </div>
          </div>
        </div>
      </div>
      <div className="absolute bottom-[1.4cqh] -left-[0.6cqh] z-4 aspect-[720/902] h-[31cqh] animate-[xvRise_1.3s_ease_1.8s_both]">
        <div className="relative size-full origin-[50%_25%] animate-[xvSwirl_7s_ease-in-out_infinite]">
          <img src={img.quinceanera} alt="Quinceañera con vestido de gala rosa"
            className="size-full object-contain drop-shadow-[0_1cqh_1.6cqh_rgba(158,46,88,0.25)]" />
          <Destello className="top-[40%] left-[30%] size-[1.5cqh]" style={{ animation: 'xvTwinkle 2.4s ease-in-out 0s infinite' }} />
          <Destello className="top-[58%] left-[62%] size-[1.3cqh]" style={{ animation: 'xvTwinkle 2.8s ease-in-out 0.6s infinite' }} />
          <Destello className="top-[72%] left-[24%] size-[1.6cqh]" style={{ animation: 'xvTwinkle 2.2s ease-in-out 1.2s infinite' }} />
          <Destello className="top-[84%] left-[70%] size-[1.4cqh]" style={{ animation: 'xvTwinkle 3s ease-in-out 0.3s infinite' }} />
        </div>
      </div>

      <div className="absolute top-[62cqh] right-[2.6cqh] bottom-[7.6cqh] z-5 flex w-[26.5cqh] flex-col items-center justify-evenly text-center">
        <div className="flex flex-col items-center leading-none animate-[xvRise_1s_ease_2.3s_both]">
          <span className="font-cinzel text-[1.6cqh] tracking-[0.45cqh] text-oro">{EVENTO.diaSemana}</span>
          <span className="font-cinzel text-[5.4cqh] font-bold leading-[1.05]"
            style={{ background: 'linear-gradient(180deg, #C74F7A, #9E2E58)', WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent' }}>
            {EVENTO.dia}
          </span>
          <span className="font-cinzel text-[2cqh] font-semibold tracking-[0.2cqh] text-rubi">de {EVENTO.mes}</span>
        </div>
        <p className="font-cinzel text-[1.55cqh] tracking-[0.25cqh] text-oro animate-[xvRise_1s_ease_2.4s_both]">{EVENTO.anio} · {EVENTO.hora}</p>
        <svg aria-hidden="true" className="h-[1.4cqh] w-[14cqh] animate-[xvFade_1s_ease_2.5s_both]">
          <use href="#xvFlourish" width="100%" height="100%" />
        </svg>
        <p className="text-[2.3cqh] italic leading-[1.3] animate-[xvRise_1s_ease_2.6s_both]">
          en{' '}
          {/* Con datos de «cómo llegar» abre el modal; sin ellos, Google Maps */}
          {EVENTO.comoLlegar ? (
            <button type="button" onClick={() => setVerMapa(true)} title="Ver cómo llegar" className={ENLACE_LUGAR}>
              {EVENTO.lugar}
            </button>
          ) : (
            <a href={EVENTO.mapa} target="_blank" rel="noopener noreferrer" title="Ver en Google Maps" className={ENLACE_LUGAR}>
              {EVENTO.lugar}
            </a>
          )}
          <br />
          {EVENTO.ciudad}
        </p>
        {/* Código de vestimenta: lleva a la sección que lo explica */}
        <button type="button" onClick={() => desplazarA('vestimenta')} title="Ver el código de vestimenta"
          className="group mt-[1.4cqh] flex cursor-pointer flex-col items-center border-0 bg-transparent p-0 leading-none animate-[xvRise_1s_ease_2.7s_both]">
          <span className="font-cinzel text-[1.05cqh] tracking-[0.3cqh] text-oro uppercase">Vestimenta</span>
          <span className="mt-[0.5cqh] font-cinzel text-[1.6cqh] font-semibold tracking-[0.25cqh] text-rubi uppercase underline decoration-[rgba(158,46,88,0.4)] decoration-dotted underline-offset-[0.5cqh] transition-colors group-hover:text-[#8E2A55] group-hover:decoration-solid">
            {EVENTO.vestimenta}
          </span>
        </button>
        {verMapa && EVENTO.comoLlegar && <ModalUbicacion onCerrar={() => setVerMapa(false)} datos={EVENTO.comoLlegar} />}
      </div>
      <p className="absolute right-0 bottom-[2.6cqh] left-0 z-5 text-center font-cinzel text-[1.2cqh] tracking-[0.4cqh] text-oro-claro animate-[xvFade_1s_ease_3s_both]">
        — XV —
      </p>
    </>
  )
}

/** Tapa del libro (cara frontal): candado, nombre y arco con castillo. */
function Tapa({ unlocked }: { unlocked: boolean }) {
  const lockFilter = `${ORNAMENTO} drop-shadow(0 0.4cqh 0.6cqh rgba(122, 33, 70, 0.45))`
  const banda: CSSProperties = {
    background: 'linear-gradient(180deg, rgba(255, 255, 255, 0.45), rgba(214, 120, 150, 0) 45%, rgba(122, 33, 70, 0.35))',
    boxShadow: 'inset 0 0.18cqh 0 rgba(255, 233, 239, 0.9), inset 0 -0.18cqh 0 rgba(176, 72, 112, 0.8)',
  }
  const tachas: CSSProperties[] = [
    ...[30, 52, 74].flatMap((p) => [
      { left: `calc(${p}% - 1cqh)`, top: '0.9cqh' },
      { left: `calc(${p}% - 1cqh)`, bottom: '0.9cqh' },
    ]),
    { top: 'calc(28% - 1cqh)', right: '0.8cqh' },
    { top: 'calc(72% - 1cqh)', right: '0.8cqh' },
  ]

  return (
    <div
      className="absolute inset-0 isolate overflow-hidden rounded-r-[2cqh] backface-hidden"
      style={{
        transform: 'translateZ(0.1px)',
        background:
          'radial-gradient(circle, rgba(255, 255, 255, 0.14) 0.1cqh, transparent 0.16cqh) 0 0 / 0.6cqh 0.6cqh, radial-gradient(ellipse at 55% 40%, #F5B4C9 0%, #E78DAD 55%, #D06D93 100%)',
        boxShadow: 'inset 0 0 4cqh rgba(160, 50, 95, 0.35)',
      }}
    >
      {/* Lomo */}
      <div aria-hidden="true" className="absolute top-0 bottom-0 left-0 w-[3.4cqh]"
        style={{ background: 'linear-gradient(90deg, #B24C78, #D4739A 55%, #BF5A84)', boxShadow: '0.3cqh 0 0.8cqh rgba(122, 33, 70, 0.35)' }}>
        {[14, 32, 50, 68, 86].map((p) => (
          <div key={p} className="absolute right-0 left-0 h-[1.6cqh] rounded-[0.3cqh]" style={{ top: `calc(${p}% - 0.8cqh)`, ...banda }} />
        ))}
      </div>

      {/* Damasco */}
      <svg aria-hidden="true" className="absolute top-[4cqh] left-[6.4cqh] h-[calc(100%-8cqh)] w-[calc(100%-9.4cqh)] opacity-22">
        <defs>
          <pattern id="coverDamask" width="40" height="52" patternUnits="userSpaceOnUse">
            <path d="M20 4 C 26 12, 26 18, 20 24 C 14 18, 14 12, 20 4 Z M20 24 C 28 26, 32 32, 30 38 C 25 34, 22 30, 20 24 Z M20 24 C 12 26, 8 32, 10 38 C 15 34, 18 30, 20 24 Z" fill="#FFFFFF" />
            <circle cx="20" cy="44" r="1.6" fill="#FFFFFF" />
            <circle cx="0" cy="26" r="1.2" fill="#FFFFFF" />
            <circle cx="40" cy="26" r="1.2" fill="#FFFFFF" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#coverDamask)" />
      </svg>
      <div aria-hidden="true" className="absolute top-[6cqh] right-[5cqh] bottom-[6cqh] left-[8.4cqh] rounded-[0.6cqh] border-[0.45cqh] border-dotted border-white opacity-85" />
      <div aria-hidden="true" className="absolute top-[4cqh] right-[3cqh] bottom-[4cqh] left-[6.4cqh] rounded-[0.8cqh] border-[0.35cqh] border-[#C4628A]"
        style={{ boxShadow: 'inset 0 0 0 0.7cqh transparent, inset 0 0 0 0.85cqh rgba(196, 98, 138, 0.7)' }} />

      {ESQUINAS.map(({ pos, transform }, i) => (
        <img key={i} src={img.esquinero} alt="" aria-hidden="true" className="absolute size-[10cqh]"
          style={{ ...pos, ...(pos.left === 0 ? { left: '3.4cqh' } : {}), transform, filter: `${ORNAMENTO} drop-shadow(0 0.3cqh 0.4cqh rgba(122, 33, 70, 0.4))` }} />
      ))}
      {tachas.map((pos, i) => (
        <img key={i} src={img.mono} alt="" aria-hidden="true" className="absolute h-[2.1cqh] w-[2cqh] drop-shadow-[0_0.15cqh_0.25cqh_rgba(122,46,80,0.4)]" style={pos} />
      ))}

      {/* Cierre con candado */}
      <div aria-hidden="true" className="absolute top-[calc(50%-2.2cqh)] right-0 z-2 h-[4.4cqh] w-[8cqh] rounded-l-[0.6cqh]"
        style={{
          background: 'linear-gradient(180deg, #B04A76, #D06D93 45%, #B04A76)',
          boxShadow: '0 0.3cqh 0.8cqh rgba(122, 33, 70, 0.4), inset 0 0.25cqh 0 rgba(255, 233, 239, 0.85), inset 0 -0.25cqh 0 rgba(255, 233, 239, 0.85)',
        }} />
      <div aria-hidden="true" className="absolute top-[calc(50%-4.6cqh)] right-[2.2cqh] z-3 h-[9.2cqh] w-[7.4cqh] origin-[50%_20%]"
        style={{ animation: unlocked ? 'xvShake 0.35s ease-in-out 1' : 'none' }}>
        <img src={img.candadoCerrado} alt="" className="absolute bottom-0 left-0 h-[88%] w-full object-contain transition-opacity duration-250"
          style={{ opacity: unlocked ? 0 : 1, filter: lockFilter }} />
        <img src={img.candadoAbierto} alt="" className="absolute bottom-0 left-0 size-full object-contain transition-opacity duration-250"
          style={{ opacity: unlocked ? 1 : 0, filter: lockFilter }} />
      </div>

      {/* Título */}
      <div className="absolute top-0 right-[3cqh] bottom-0 left-[3.4cqh] flex flex-col items-center justify-center text-center">
        <img src={img.tiara} alt="" aria-hidden="true" className="h-[7.75cqh] w-[14cqh] object-contain drop-shadow-[0_0.3cqh_0.4cqh_rgba(122,46,80,0.35)] animate-[xvFloat_5s_ease-in-out_infinite]" />
        <span className="mt-[1.4cqh] font-pinyon text-[4.4cqh] text-ciruela [text-shadow:0_0.15cqh_0.3cqh_rgba(255,255,255,0.6)]">Érase una vez</span>
        <span className="mt-[0.6cqh] font-cinzel text-[2.4cqh] font-semibold tracking-[0.55cqh] text-ciruela [text-shadow:0_0.15cqh_0.3cqh_rgba(255,255,255,0.6)]">Mis XV años</span>
        <img src={img.divisor} alt="" aria-hidden="true" className="mt-[0.9cqh] mb-[0.3cqh] h-[3.64cqh] w-[26cqh] object-contain" />

        <div className="relative flex h-[15.5cqh] w-[38cqh] items-center justify-center">
          <div aria-hidden="true" className="absolute top-[24%] left-[20%] h-[53%] w-[60%] rounded-full"
            style={{ background: 'radial-gradient(ellipse at 50% 40%, #FFF8F3, #FCE6EC 70%, #F7D2DE)' }} />
          <img src={img.marcoNombre} alt="" aria-hidden="true" className="absolute inset-0 size-full object-contain drop-shadow-[0_0.3cqh_0.5cqh_rgba(122,46,80,0.3)]" />
          <span className={`relative mt-[0.4cqh] font-pinyon text-[6.6cqh] leading-none ${ES_MOVIL ? '' : 'animate-[xvShine_6s_linear_infinite]'}`}
            style={textoBrillo('#8E2A55 0%, #C74F7A 30%, #F7A8C2 42%, #B23E6B 55%, #8E2A55 75%, #C74F7A 100%')}>
            {QUINCEANERA.nombre}
          </span>
        </div>

        {/* Arco con castillo */}
        <div aria-hidden="true" className="relative mt-[2.2cqh] h-[18.4cqh] w-[17cqh]">
          <div className="absolute inset-0 rounded-t-[9cqh] rounded-b-[1.2cqh] p-[0.55cqh]"
            style={{ background: 'linear-gradient(135deg, #E9A3BA, #FFE3EC 35%, #C4628A 65%, #F2B8CB)', boxShadow: '0 0.6cqh 1.4cqh rgba(122, 33, 70, 0.35)' }}>
            <div className="relative size-full overflow-hidden rounded-t-[8.5cqh] rounded-b-[0.8cqh] border-[0.3cqh] border-dotted border-white"
              style={{ background: 'linear-gradient(180deg, #F9CFDD 0%, #FDE9EF 45%, #FFF6F0 75%, #F8DCE5 100%)' }}>
              <img src={img.nube} alt="" className="absolute top-[6%] -left-[18%] w-[70%] max-w-none opacity-90 animate-[xvDrift_9s_ease-in-out_infinite]" />
              <img src={img.nube} alt="" className="absolute top-[18%] -right-[20%] w-[64%] max-w-none opacity-85 animate-[xvFloat_7s_ease-in-out_1s_infinite]" style={{ transform: 'scaleX(-1)' }} />
              <img src={img.castilloArco} alt="" className="absolute bottom-[3%] left-[9%] h-[86%] w-[82%] object-contain object-[50%_100%] drop-shadow-[0_0.3cqh_0.4cqh_rgba(122,46,80,0.25)]" />
              <Destello className="top-[14%] left-[22%] size-[1.4cqh]" style={{ animation: 'xvTwinkle 2.4s ease-in-out 0s infinite' }} />
              <Destello className="top-[24%] right-[20%] size-[1.2cqh]" style={{ animation: 'xvTwinkle 2.9s ease-in-out 0.7s infinite' }} />
              <Destello className="top-[40%] left-[14%] size-[1cqh]" style={{ animation: 'xvTwinkle 2.2s ease-in-out 1.3s infinite' }} />
            </div>
          </div>
          <img src={img.mono} alt="" className="absolute -top-[1.4cqh] left-[calc(50%-1.5cqh)] h-[3.15cqh] w-[3cqh] drop-shadow-[0_0.2cqh_0.3cqh_rgba(122,46,80,0.4)]" />
          <div className="absolute -bottom-[2.6cqh] left-[calc(50%-12cqh)] h-[5.4cqh] w-[24cqh]">
            <Flores pieza="ramo" />
          </div>
        </div>
      </div>

      <Destello className="top-[18cqh] left-[22%] size-[1.8cqh]" style={{ animation: 'xvTwinkle 2.6s ease-in-out 0s infinite' }} />
      <Destello className="top-[26cqh] right-[16%] size-[1.5cqh]" style={{ animation: 'xvTwinkle 3s ease-in-out 0.8s infinite' }} />
      <Destello className="top-[70cqh] left-[30%] size-[1.6cqh]" style={{ animation: 'xvTwinkle 2.4s ease-in-out 1.4s infinite' }} />
      <Destello className="top-[64cqh] right-[22%] size-[2cqh]" style={{ animation: 'xvTwinkle 2.8s ease-in-out 0.4s infinite' }} />

      <EsquinaFlores className="-top-[2cqh] -right-[2cqh] size-[19cqh]" flip="scaleX(-1)" sway="xvSway 9s ease-in-out 0s infinite" />
      <div aria-hidden="true" className="absolute bottom-[0.8cqh] left-[3.8cqh] h-[11.2cqh] w-[20cqh] rotate-[-10deg]">
        <div className="size-full origin-[80%_80%] animate-[xvSway_10s_ease-in-out_0.6s_infinite]">
          <img src={img.decorDer} alt="" className="size-full object-contain drop-shadow-[0_0.5cqh_0.7cqh_rgba(122,46,80,0.35)]" />
        </div>
      </div>

      {/* Reflejo que barre la tapa: una franja que cruza con transform dentro de la tapa (que recorta).
          Con background-position se repintaba todo el libro en cada cuadro durante la apertura. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute inset-0 animate-[xvSweep_5s_linear_infinite]"
          style={{ backgroundImage: 'linear-gradient(110deg, transparent 40%, rgba(255, 240, 200, 0.22) 50%, transparent 60%)' }} />
      </div>
    </div>
  )
}

/**
 * Libro de cuento 9:16. Arranca cerrado; con la intro de hadas se
 * desbloquea a los ~3 s y se abre solo a los ~4.8 s.
 * `abierta` lo muestra ya abierto y sin la intro.
 * `onAbierto` avisa cuando el libro empieza a abrirse.
 */
/**
 * Reglas `@font-face` de la página (src/fuentes.css) con los archivos incrustados como data URL,
 * para la imagen descargable. Se calcula una vez.
 */
let fuentes: Promise<string> | null = null
function cssFuentes() {
  fuentes ??= (async () => {
    const reglas: { css: string; base: string }[] = []
    const recorrer = (lista: CSSRuleList, base: string) => {
      for (const r of Array.from(lista)) {
        if (r instanceof CSSFontFaceRule) reglas.push({ css: r.cssText, base })
        else if (r instanceof CSSImportRule && r.styleSheet) recorrer(r.styleSheet.cssRules, r.styleSheet.href ?? base)
        else if ('cssRules' in r) recorrer((r as CSSGroupingRule).cssRules, base)
      }
    }
    for (const hoja of Array.from(document.styleSheets)) {
      try {
        recorrer(hoja.cssRules, hoja.href ?? location.href)
      } catch {
        // Hoja de otro dominio sin permiso de lectura: no trae nuestras fuentes.
      }
    }
    const aDataUrl = async (url: string) => {
      const blob = await (await fetch(url)).blob()
      return new Promise<string>((ok) => {
        const r = new FileReader()
        r.onload = () => ok(String(r.result))
        r.readAsDataURL(blob)
      })
    }
    const partes = await Promise.all(
      reglas.map(async ({ css, base }) => {
        let salida = css
        for (const [todo, url] of css.matchAll(/url\(["']?([^"')]+)["']?\)/g)) {
          if (!url.startsWith('data:')) salida = salida.replace(todo, `url("${await aDataUrl(new URL(url, base).href)}")`)
        }
        return salida
      }),
    )
    return partes.join(String.fromCharCode(10))
  })().catch(() => ((fuentes = null), ''))
  return fuentes
}

export function LibroCuento({ abierta = false, onAbierto }: { abierta?: boolean; onAbierto?: () => void }) {
  const [state, setState] = useState({ opened: false, unlocked: false })
  const clickTimer = useRef<number | undefined>(undefined)
  const libro = useRef<HTMLDivElement>(null)
  const [descargando, setDescargando] = useState(false)

  /**
   * Descarga la página abierta como imagen PNG (sin los botones ni las hadas).
   * Las fuentes se incrustan a mano (cssFuentes): la imagen se dibuja aparte y, sin esto, podría salir
   * con fuentes del sistema.
   */
  const descargar = async () => {
    if (!libro.current || descargando) return
    setDescargando(true)
    try {
      const { toPng } = await import('html-to-image')
      const url = await toPng(libro.current, {
        pixelRatio: Math.max(2, window.devicePixelRatio),
        cacheBust: true,
        fontEmbedCSS: await cssFuentes(),
        filter: (n) => !(n instanceof HTMLElement && 'noCaptura' in n.dataset),
      })
      const a = document.createElement('a')
      a.href = url
      a.download = `Invitación XV años de ${QUINCEANERA.nombre}.png`
      a.click()
    } catch (e) {
      console.error('No se pudo generar la imagen de la invitación', e)
    } finally {
      setDescargando(false)
    }
  }

  // La apertura cuenta desde que arranca la escena (el toque), no desde que se monta (vea EscenaIniciada).
  const iniciada = useEscenaIniciada()
  useEffect(() => {
    if (!iniciada) return
    const unlock = window.setTimeout(() => setState((s) => (s.opened ? s : { ...s, unlocked: true })), 2970)
    const open = window.setTimeout(() => setState((s) => (s.opened ? s : { ...s, opened: true })), 4800)
    return () => {
      window.clearTimeout(unlock)
      window.clearTimeout(open)
      window.clearTimeout(clickTimer.current)
    }
  }, [iniciada])

  const opened = state.opened || abierta
  const unlocked = state.unlocked || opened
  const fairies = !abierta

  useEffect(() => {
    if (opened) onAbierto?.()
  }, [opened, onAbierto])

  // Sonidos de la intro, sincronizados con las animaciones de Hadas (ciclo de 7.8 s).
  useEffect(() => {
    if (!fairies || !iniciada) return
    const timers = SONIDOS_INTRO.map(([ms, sonar]) => window.setTimeout(sonar, ms))
    return () => timers.forEach((t) => window.clearTimeout(t))
  }, [fairies, iniciada])
  useEffect(() => {
    if (fairies && unlocked) candado()
  }, [fairies, unlocked])
  useEffect(() => {
    if (!fairies || !opened) return
    abrirLibro()
    polvoDeHada({ retraso: 0.15, dur: 1.1, panDesde: -0.5, panHasta: -0.1 })
  }, [fairies, opened])

  const handleOpen = () => {
    if (fairies || state.opened || state.unlocked) return
    setState((s) => ({ ...s, unlocked: true }))
    clickTimer.current = window.setTimeout(() => setState((s) => ({ ...s, opened: true })), 600)
  }

  const bookOpacity = opened ? 0 : 1

  // Abierta y terminado el giro (1.6 s) y el fundido (0.35 s desde 1.55 s), la tapa ya no se ve: se deja
  // de dibujar. Si no, sus animaciones en bucle (el reflejo que barre la tapa, los brillos, las ramas)
  // siguen repintando para nada, y en celulares lentos (p. ej. el visor de WhatsApp) la página se traba.
  const [tapaFuera, setTapaFuera] = useState(false)
  useEffect(() => {
    if (!opened) return
    const t = window.setTimeout(() => setTapaFuera(true), 2100)
    return () => window.clearTimeout(t)
  }, [opened])

  return (
    <div
      ref={libro}
      data-card="libro"
      className="relative aspect-9/16 h-[min(100cqh,calc(100cqw*16/9))] overflow-visible font-cormorant text-tinta"
      style={{
        containerType: 'size',
        boxShadow: '0 30px 80px rgba(107, 43, 69, 0.3)',
        background:
          'radial-gradient(circle, transparent 1.75cqh, rgba(255, 255, 255, 0.45) 1.85cqh, transparent 2.1cqh) 0 0 / 4cqh 4cqh, radial-gradient(circle, transparent 1.75cqh, rgba(255, 255, 255, 0.45) 1.85cqh, transparent 2.1cqh) 2cqh 2cqh / 4cqh 4cqh, linear-gradient(170deg, #F6BFD0 0%, #F0A7BE 50%, #F4B7CA 100%)',
      }}
    >
      {/* Marco */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="absolute inset-[0.55cqh] rounded-[1.3cqh] border-[0.22cqh] border-[#D57A8E]"
          style={{ boxShadow: 'inset 0 0 0 0.35cqh rgba(255, 255, 255, 0.55), inset 0 0 0 0.5cqh rgba(213, 122, 142, 0.75)' }} />
        <div className="absolute inset-y-[2.15cqh] inset-x-[1.95cqh] rounded-[1cqh] border-[0.12cqh] border-[rgba(196,98,128,0.8)]" />
        {REMACHES.map((pos, i) => (
          <span key={i} className="absolute size-[1.1cqh] rounded-full" style={{ ...pos, ...remache }} />
        ))}
      </div>

      {/* Interior */}
      <div className="absolute inset-y-[2.9cqh] inset-x-[2.7cqh] overflow-hidden">
        <img src={img.marcoPagina} alt="" aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-1 size-full object-fill drop-shadow-[0_0.8cqh_1.4cqh_rgba(40,0,20,0.5)]" />
        {opened && <Pagina />}
      </div>

      {opened && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-7 animate-[xvFade_0.8s_ease_1.5s_both]">
          {ESQUINAS.map(({ pos, transform }, i) => (
            <img key={i} src={img.esquinero} alt="" className="absolute size-[8cqh]"
              style={{ ...pos, transform, filter: `${ORNAMENTO} drop-shadow(0 0.3cqh 0.4cqh rgba(122, 46, 80, 0.35))` }} />
          ))}
          {/* Cinta separadora */}
          <div className="absolute bottom-0 left-[30cqh] h-[5.2cqh] w-[1.8cqh]"
            style={{
              background: 'linear-gradient(90deg, #7A1E3F, #B23A64 45%, #7A1E3F)',
              clipPath: 'polygon(0 0, 100% 0, 100% 100%, 50% 80%, 0 100%)',
              boxShadow: 'inset 0 0 0 0.1cqh rgba(246, 222, 150, 0.6)',
            }} />
        </div>
      )}

      {/* Primera hoja: empieza bajo la tapa y, una vez que la tapa cruzó los 90° (~0.73s)
          y antes de que la hoja los cruce (~1.1s), pasa por encima para quedar sobre su reverso. */}
      <div aria-hidden="true" className="absolute inset-y-[1.4cqh] right-[0.8cqh] left-[1.6cqh] origin-[0_50%] overflow-hidden rounded-r-[1.4cqh]"
        style={{
          zIndex: opened ? 11 : 9,
          transform: `perspective(160cqh) rotateY(${opened ? -165 : 0}deg)`,
          opacity: bookOpacity,
          transition: `transform 1.6s ${FLIP_EASE} 0.35s, opacity 0.3s ease 1.95s, z-index 0s linear 0.9s`,
          background:
            'radial-gradient(circle, rgba(255, 255, 255, 0.5) 0.18cqh, transparent 0.26cqh) 0 0 / 2.2cqh 2.2cqh, linear-gradient(90deg, rgba(160, 60, 100, 0.22), transparent 9%), linear-gradient(170deg, #FBDDE6, #F6C6D5 55%, #F9D3DF)',
          boxShadow: '0.4cqh 0 1cqh rgba(122, 46, 80, 0.25)',
        }}>
        <div className="absolute inset-y-[2.6cqh] right-[2.6cqh] left-[3.2cqh] rounded-[1cqh] border-[0.22cqh] border-[#D57A8E]"
          style={{ boxShadow: 'inset 0 0 0 0.35cqh rgba(255, 255, 255, 0.6), inset 0 0 0 0.5cqh rgba(213, 122, 142, 0.7)' }} />
        <img src={img.divisor} alt="" className="absolute top-[calc(50%-7.6cqh)] left-[calc(50%-15cqh)] h-[4.2cqh] w-[30cqh] object-contain" />
        <img src={img.mono} alt="" className="absolute top-[calc(50%-3.15cqh)] left-[calc(50%-3cqh)] h-[6.3cqh] w-[6cqh] drop-shadow-[0_0.3cqh_0.5cqh_rgba(122,46,80,0.35)]" />
        <img src={img.divisor} alt="" className="absolute top-[calc(50%+3.4cqh)] left-[calc(50%-15cqh)] h-[4.2cqh] w-[30cqh] rotate-180 object-contain" />
      </div>

      {/* Tapa: las hadas la jalan (tug) y luego gira para abrirse */}
      {/* Abierta, la tapa (girada) no debe tapar los clics sobre la página (p. ej. el lugar → "Cómo llegar") */}
      <div className={`absolute inset-0 z-10 origin-[0_50%] transform-3d ${opened ? 'pointer-events-none' : ''}`}
        style={{ animation: fairies ? 'xvTug 7.8s linear both' : 'none', display: tapaFuera ? 'none' : undefined }}>
        <div className="absolute inset-0 z-10 origin-[0_50%] transform-3d will-change-transform"
          style={{
            transform: `perspective(160cqh) rotateY(${opened ? -178 : 0}deg)`,
            opacity: bookOpacity,
            transition: `transform 1.6s ${FLIP_EASE}, opacity 0.35s ease 1.55s`,
          }}>
          <Tapa unlocked={unlocked} />
          {/* Reverso de la tapa */}
          <div aria-hidden="true" className="absolute inset-0 overflow-hidden rounded-l-[2cqh] backface-hidden"
            style={{
              transform: 'rotateY(180deg) translateZ(0.1px)',
              background:
                'radial-gradient(circle, rgba(184, 134, 47, 0.22) 0.18cqh, transparent 0.26cqh) 0 0 / 2.4cqh 2.4cqh, linear-gradient(90deg, #F3D3DD, #F9E4EA 40%, #F6DCE4)',
              boxShadow: 'inset -3cqh 0 4cqh rgba(122, 46, 80, 0.18)',
            }}>
            <div className="absolute inset-[3cqh] rounded-[0.8cqh] border-[0.25cqh] border-[rgba(184,134,47,0.55)]" />
            <div className="absolute top-0 right-0 bottom-0 w-[3.4cqh]" style={{ background: 'linear-gradient(270deg, #6B1838, #8F2A52 60%, #7A2146)' }} />
          </div>
        </div>
      </div>

      {fairies && <div data-no-captura=""><Hadas /></div>}

      {opened && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-11">
          {POLVO.map(([left, top, dx, dy, delay], i) => (
            <Destello key={i} className="size-[1.6cqh]"
              style={{ left: `${left}cqh`, top: `${top}cqh`, '--dx': `${dx}cqh`, '--dy': `${dy}cqh`, animation: `xvDust 1.8s ease-out ${delay}s both` } as CSSProperties} />
          ))}
        </div>
      )}

      <div className="pointer-events-none absolute right-0 bottom-[14.3cqh] left-0 z-11 flex justify-center transition-opacity duration-400"
        style={{ opacity: opened || fairies ? 0 : 1 }}>
        <span className="rounded-full bg-[rgba(255,246,230,0.92)] px-[2.4cqh] py-[0.8cqh] font-cinzel text-[1.45cqh] tracking-[0.3cqh] text-[#7A2E50] animate-[xvHint_2s_ease-in-out_infinite]">
          Toca para abrir el libro
        </span>
      </div>
      <button type="button" onClick={handleOpen} aria-label="Abrir la invitación" data-no-captura=""
        className="absolute inset-0 z-12 cursor-pointer border-none bg-transparent"
        style={{ pointerEvents: opened ? 'none' : 'auto' }} />

      {/* Descargar la invitación como imagen: una gema en el centro de la franja superior del marco */}
      {opened && (
        <button type="button" onClick={() => void descargar()} disabled={descargando} data-no-captura=""
          aria-label="Descargar la invitación como imagen" title="Descargar invitación"
          className="group absolute top-[0.2cqh] left-1/2 z-12 grid size-[2.7cqh] -translate-x-1/2 cursor-pointer place-items-center rounded-full p-0 transition-transform animate-[xvFade_0.8s_ease_2.8s_both] hover:scale-115 disabled:cursor-wait"
          style={{
            // Engaste dorado + gema rubí con facetas (cónica) y brillo
            border: '0.22cqh solid #E9C46A',
            background:
              'radial-gradient(circle at 34% 28%, rgba(255,255,255,0.95) 0 8%, rgba(255,255,255,0) 22%), conic-gradient(from 20deg, #E57A9E, #A8285A, #F29AB8, #8E1F4C, #D9577F, #A8285A, #E57A9E)',
            boxShadow: '0 0 0 0.12cqh #A9782E, 0 0.35cqh 0.7cqh rgba(110,30,60,0.45), inset 0 -0.35cqh 0.5cqh rgba(80,10,35,0.45), inset 0 0.25cqh 0.4cqh rgba(255,220,235,0.6)',
          }}>
          <svg viewBox="0 0 24 24" className={`size-[1.35cqh] drop-shadow-[0_0.1cqh_0.1cqh_rgba(80,10,35,0.6)] ${descargando ? 'animate-spin' : ''}`} fill="none" stroke="#FFF8FB" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            {descargando ? <path d="M12 3a9 9 0 1 0 9 9" /> : <path d="M12 4v11M7 10.5l5 5 5-5M5 19.5h14" />}
          </svg>
        </button>
      )}
    </div>
  )
}

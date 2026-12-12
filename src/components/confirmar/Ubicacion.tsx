import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { EVENTO, type ComoLlegar } from '../../datos'
import { img } from '../hero/assets'
import { conf } from './assets'
import { CALLES, CORTES, DESTINO_XY, MAPA, NOMBRES_CALLES, ORIGEN_XY, RUTA } from './mapaRuta'
import { Brillo } from '../hero/Decor'

/** Duración de una vuelta de la animación del recorrido (s). */
const VUELTA = 7
/** El recorrido avanza en el 75% de la vuelta; el resto queda quieto en el destino. */
const AVANCE = 0.75

/** Grosor por nivel de calle (el mapa cubre unos 3.4 km de ancho). */
const ANCHO_CALLE = [2.5, 3.5, 5, 6.5, 8]
/** Ancho de la pastilla con el nombre de un punto (Cinzel 9.5–10 px, en mayúsculas). */
const anchoEtiqueta = (texto: string) => Math.round(texto.length * 7.6 + 22)

/**
 * Mapa ilustrado con el recorrido animado de la primera ruta de `datos` (del punto de referencia al local),
 * sus pasos resaltados al ritmo del recorrido y un enlace a Google Maps desde la ubicación del invitado.
 */
export function ModalUbicacion({ onCerrar, datos }: { onCerrar: () => void; datos: ComoLlegar }) {
  const { origen, destino } = datos
  const ruta = datos.rutas[0]
  const pasos = ruta.pasos
  const nombreOrigen = (origen.nombreCorto ?? origen.nombre).toUpperCase()
  const nombreDestino = destino.nombre.toUpperCase()
  const [anchoOrigen, anchoDestino] = [anchoEtiqueta(nombreOrigen), anchoEtiqueta(nombreDestino)]
  const cerrar = useRef<HTMLButtonElement>(null)
  /** Indicaciones: se marca la activa directo en el DOM (cambia muchas veces por segundo junto al dibujo). */
  const lista = useRef<HTMLDivElement>(null)
  const trazo = useRef<SVGPathElement>(null)
  const viajero = useRef<SVGGElement>(null)

  useEffect(() => {
    cerrar.current?.focus()
    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && onCerrar()
    window.addEventListener('keydown', tecla)
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', tecla)
      document.body.style.overflow = overflow
    }
  }, [onCerrar])

  // Un solo reloj para el trazo, el corazón que viaja y la indicación resaltada (siempre sincronizados).
  useEffect(() => {
    const inicio = performance.now()
    const largo = trazo.current?.getTotalLength() ?? 0
    const quieto = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let id = 0
    let ultimo = -1
    const tick = () => {
      const t = quieto ? 1 : Math.min(1, (((performance.now() - inicio) / 1000) % VUELTA) / VUELTA / AVANCE)
      if (trazo.current) trazo.current.style.strokeDashoffset = String(1 - t)
      if (trazo.current && viajero.current) {
        const pt = trazo.current.getPointAtLength(largo * t)
        viajero.current.setAttribute('transform', `translate(${pt.x} ${pt.y})`)
      }
      const i = CORTES.findIndex((c) => t < c)
      const nuevo = t >= 1 ? pasos.length : i === -1 ? pasos.length - 1 : i
      if (nuevo !== ultimo && lista.current) lista.current.dataset.paso = String((ultimo = nuevo))
      if (!quieto) id = requestAnimationFrame(tick)
    }
    id = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(id)
  }, [pasos.length])
  const esquina = (transform: string, pos: string) => (
    <img loading="lazy" decoding="async" src={conf.esquinaDorada} alt="" aria-hidden="true" className={`pointer-events-none absolute z-2 size-9 max-sm:size-7 ${pos}`} style={{ transform }} />
  )

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(110,40,70,0.38)] p-4 backdrop-blur-[3px] max-sm:p-2.5" style={{ animation: 'fIn .25s ease both' }}
      onClick={(e) => e.target === e.currentTarget && onCerrar()}>
      <div role="dialog" aria-modal="true" aria-labelledby="ubicacion-titulo"
        className="relative flex max-h-[96dvh] w-full max-w-[720px] flex-col overflow-y-auto rounded-[8px] border-[1.5px] border-[#E7B7C7] px-9 pt-6 pb-5 text-center max-sm:px-5 max-sm:pt-5 max-sm:pb-6 shadow-[0_22px_46px_rgba(110,40,70,0.32),inset_0_0_0_1px_rgba(255,255,255,0.8)]"
        style={{ background: 'linear-gradient(180deg, #FFFBF6, #FFF4F0)', animation: 'fPop .45s cubic-bezier(.2,.9,.3,1.2) both' }}>
        <div aria-hidden="true" className="pointer-events-none absolute inset-2 rounded-[4px] border border-[rgba(201,138,162,0.55)]" />
        {esquina('none', 'top-2.5 left-2.5')}
        {esquina('scaleX(-1)', 'top-2.5 right-2.5')}
        {esquina('scaleY(-1)', 'bottom-2.5 left-2.5')}
        {esquina('scale(-1,-1)', 'right-2.5 bottom-2.5')}

        <h3 id="ubicacion-titulo" className="m-0 font-pinyon text-[34px] leading-[1.1] font-normal text-[#8E2A55]">Cómo llegar</h3>
        <img loading="lazy" decoding="async" src={img.divisor} alt="" aria-hidden="true" className="mx-auto h-[20px] w-[150px]" />
        <p className="m-0 font-cormorant text-[16.5px] font-semibold text-[#5E2A3F]">
          {destino.nombre} · {EVENTO.ciudad} <span className="font-normal text-[#8A5A6E] italic">— a unos {ruta.km} km de {origen.nombre}, unos {ruta.minutos} min en auto</span>
        </p>

        {/* Mapa ilustrado */}
        <div className="relative mx-auto mt-3 w-full overflow-hidden rounded-[4px] border border-[#E2C6AF] shadow-[0_8px_18px_rgba(110,60,40,0.12)]"
          style={{ maxWidth: `min(100%, calc((96vh - 250px) * ${(MAPA.ancho / MAPA.alto).toFixed(3)}))` }}>
          <svg viewBox={`0 0 ${MAPA.ancho} ${MAPA.alto}`} role="img" aria-label={`Mapa del recorrido desde ${origen.nombre} hasta ${destino.nombre}`} className="block h-auto w-full">
            <defs>
              <radialGradient id="mpFondo" cx="50%" cy="45%" r="75%">
                <stop offset="0" stopColor="#FFFBF3" />
                <stop offset="1" stopColor="#F5E6D3" />
              </radialGradient>
              <filter id="mpSombra" x="-50%" y="-50%" width="200%" height="200%">
                <feDropShadow dx="0" dy="2" stdDeviation="2" floodColor="#6E2846" floodOpacity=".3" />
              </filter>
            </defs>
            <rect width={MAPA.ancho} height={MAPA.alto} fill="url(#mpFondo)" />
            {/* Calles: borde y relleno */}
            <g fill="none" strokeLinecap="round" strokeLinejoin="round">
              {CALLES.map(([n, d], i) => <path key={`b${i}`} d={d} stroke="#E4CDB8" strokeWidth={ANCHO_CALLE[n] + 2} />)}
              {CALLES.map(([n, d], i) => <path key={`c${i}`} d={d} stroke={n >= 3 ? '#FFF3E4' : '#FFFDF8'} strokeWidth={ANCHO_CALLE[n]} />)}
            </g>
            {NOMBRES_CALLES.map(([nombre, x, y, a]) => (
              <text key={nombre} x={x} y={y} transform={`rotate(${a} ${x} ${y})`} textAnchor="middle" dominantBaseline="central"
                className="font-cormorant" fontSize="10.5" fontStyle="italic" fill="#A88A76" stroke="#FFFBF3" strokeWidth="3" paintOrder="stroke">
                {nombre}
              </text>
            ))}

            {/* Recorrido: base punteada + trazo que se dibuja */}
            <path d={RUTA} fill="none" stroke="#E8A9BE" strokeWidth="4" strokeDasharray="2 7" strokeLinecap="round" />
            <path ref={trazo} d={RUTA} fill="none" stroke="#C2577F" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray="1" strokeDashoffset="1" />

            {/* Punto de referencia (origen) */}
            <g transform={`translate(${ORIGEN_XY[0]} ${ORIGEN_XY[1]})`} filter="url(#mpSombra)">
              <circle r="9" fill="#FFFDF8" stroke="#B0874A" strokeWidth="2" />
              <circle r="3.6" fill="#B0874A" />
              {/* Encima del punto: a los lados pasan la ruta y el borde */}
              <g transform={`translate(${-anchoOrigen / 2} -26)`}>
                <rect x="0" y="-11" width={anchoOrigen} height="22" rx="11" fill="#FFFDF8" stroke="#D9BE96" />
                <text x={anchoOrigen / 2} y="0" textAnchor="middle" dominantBaseline="central" className="font-cinzel" fontSize="9.5" fontWeight="700" letterSpacing=".6" fill="#8A6A3C">{nombreOrigen}</text>
              </g>
            </g>

            {/* Destino: corazón */}
            <g transform={`translate(${DESTINO_XY[0]} ${DESTINO_XY[1]})`} filter="url(#mpSombra)">
              <g style={{ animation: 'hPulse 1.6s ease-in-out infinite', transformOrigin: '0 -14px' }}>
                <path d="M0 0 C -10 -12 -16 -18 -16 -25 C -16 -31 -11 -35 -6 -35 C -3 -35 -1 -33 0 -31 C 1 -33 3 -35 6 -35 C 11 -35 16 -31 16 -25 C 16 -18 10 -12 0 0 Z"
                  fill="#C2577F" stroke="#FFFDF8" strokeWidth="2" />
              </g>
              {/* A la derecha del corazón: está cerca del borde izquierdo */}
              <g transform="translate(14 -32)">
                <rect x="0" y="-12" width={anchoDestino} height="24" rx="12" fill="#FFFDF8" stroke="#E2A9BC" />
                <text x={anchoDestino / 2} y="0" textAnchor="middle" dominantBaseline="central" className="font-cinzel" fontSize="10" fontWeight="700" letterSpacing=".6" fill="#8E2A55">{nombreDestino}</text>
              </g>
            </g>

            {/* Carruaje que recorre la ruta */}
            <g ref={viajero} transform={`translate(${ORIGEN_XY[0]} ${ORIGEN_XY[1]})`}>
              <circle r="11" fill="#FFFDF8" stroke="#C2577F" strokeWidth="2" filter="url(#mpSombra)" />
              <path d="M0 4.5 C -4 1 -6.5 -1.5 -6.5 -3.8 C -6.5 -5.8 -5 -7 -3.4 -7 C -2 -7 -0.8 -6.2 0 -5 C 0.8 -6.2 2 -7 3.4 -7 C 5 -7 6.5 -5.8 6.5 -3.8 C 6.5 -1.5 4 1 0 4.5 Z" fill="#C2577F" />
            </g>

            <text x={MAPA.ancho - 6} y={MAPA.alto - 6} textAnchor="end" fontSize="8.5" fill="#B7A08E">© OpenStreetMap</text>
          </svg>
        </div>

        {/* Indicaciones, resaltadas al ritmo del recorrido (data-paso lo actualiza el reloj de la animación) */}
        <div ref={lista} data-paso="0" className="mp-pasos">
          <ol className="mx-auto mt-3 mb-0 grid max-w-[640px] list-none grid-cols-2 gap-x-4 p-0 text-left max-sm:grid-cols-1 max-sm:gap-y-1">
            {pasos.map((p, i) => (
              <li key={i} className="flex items-start gap-2 rounded-[4px] px-2 py-1 font-cormorant text-[15px] leading-snug text-[#7A5566] transition-colors duration-300">
                <span className="mt-px grid size-5 flex-none place-items-center rounded-full bg-[#F4DCE4] font-cinzel text-[10px] font-bold text-[#9E3561] transition-colors duration-300">{i + 1}</span>
                <span>
                  {p.texto}
                  {p.distancia && <span className="text-[#A07C8C] italic"> ({p.distancia})</span>}
                </span>
              </li>
            ))}
          </ol>
          <p className="mp-llegaste m-0 mt-1.5 font-cormorant text-[15.5px] font-bold text-[#B79AA7] italic transition-colors duration-300">
            ¡Llegaste a {destino.nombre}!
          </p>
        </div>

        {/* En el celular: primero la ruta (con el texto corto, para que quepa) y debajo "Cerrar" */}
        <div className="mt-3 flex flex-none flex-wrap items-center justify-center gap-3 max-sm:mb-1 max-sm:flex-col-reverse max-sm:gap-2.5">
          <button ref={cerrar} type="button" onClick={onCerrar}
            className="h-11 cursor-pointer rounded-full border-[1.5px] border-[#E2B3C4] bg-white/80 px-6 font-cinzel text-[12px] font-bold tracking-[.12em] text-[#8E2A55] transition-colors hover:border-[#C2577F]">
            Cerrar
          </button>
          <a href={`https://www.google.com/maps/dir/?api=1&destination=${destino.lat},${destino.lng}&travelmode=driving`} target="_blank" rel="noopener noreferrer"
            className="xf-btn h-11! px-6! text-[12px]! no-underline max-sm:px-5!"><Brillo />
            <svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 11l18-8-8 18-2-8z" /></svg>
            <span className="max-sm:hidden">Cómo llegar desde mi ubicación</span>
            <span className="sm:hidden">Ruta desde mi ubicación</span>
          </a>
        </div>
      </div>
    </div>,
    document.body,
  )
}

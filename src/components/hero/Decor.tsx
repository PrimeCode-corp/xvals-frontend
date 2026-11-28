import type { CSSProperties } from 'react'
import { img } from './assets'

/** Piezas del "Kit de flores". */
export type PiezaFlores = keyof typeof img.flores

const floresFit: Record<PiezaFlores, string> = {
  esquina: 'h-full object-contain object-[0_0]',
  ramo: 'h-full object-contain object-[50%_100%]',
  rosa: 'h-full object-contain',
}

export function Flores({ pieza }: { pieza: PiezaFlores }) {
  return (
    <div className="relative size-full">
      <img src={img.flores[pieza]} alt="" className={`block w-full ${floresFit[pieza]}`} />
    </div>
  )
}

/**
 * Esquina de flores que se balancea. `flip` refleja el contenedor exterior
 * (el balanceo va en un div interior para no pisar el transform).
 */
export function EsquinaFlores({
  className,
  style,
  flip,
  sway,
}: {
  className?: string
  style?: CSSProperties
  flip?: string
  sway: string
}) {
  return (
    <div aria-hidden="true" className={`pointer-events-none absolute ${className ?? ''}`} style={{ transform: flip, ...style }}>
      <div className="size-full origin-[10%_10%]" style={{ animation: sway }}>
        <Flores pieza="esquina" />
      </div>
    </div>
  )
}

/** Mariposa con alas que aletean (una imagen partida en dos mitades). */
export function Mariposa({ src, flap }: { src: string; flap: string }) {
  const wing = 'absolute top-0 h-full w-1/2 overflow-hidden'
  const half = 'absolute top-0 h-full w-[200%] max-w-none'
  return (
    <>
      <div className={`${wing} left-0 origin-[100%_50%]`} style={{ animation: `hFlapL ${flap} ease-in-out infinite alternate` }}>
        <img src={src} alt="" className={`${half} left-0`} />
      </div>
      <div className={`${wing} left-1/2 origin-[0%_50%]`} style={{ animation: `hFlapR ${flap} ease-in-out infinite alternate` }}>
        <img src={src} alt="" className={`${half} -left-full`} />
      </div>
    </>
  )
}

/** Destello de 4 puntas (usa el símbolo #hSpark o #xvSpark). */
export function Destello({
  style,
  className,
  symbol = 'xvSpark',
}: {
  style: CSSProperties
  className?: string
  symbol?: 'hSpark' | 'xvSpark'
}) {
  // La animación (en `style`) va en un <span> y no en el <svg>: el navegador no puede delegar a la
  // tarjeta gráfica las animaciones de elementos SVG, las calcula en cada cuadro y en celulares lentos
  // (p. ej. el visor de WhatsApp) el movimiento da tirones.
  return (
    <span aria-hidden="true" className={`absolute block ${className ?? ''}`} style={style}>
      <svg className="block size-full">
        <use href={`#${symbol}`} width="100%" height="100%" />
      </svg>
    </span>
  )
}

const SPARK_PATH = 'M10 0 L11.8 8.2 L20 10 L11.8 11.8 L10 20 L8.2 11.8 L0 10 L8.2 8.2 Z'

/** Símbolos SVG compartidos. Se monta una sola vez en el hero. */
export function SimbolosSvg() {
  return (
    <svg width="0" height="0" className="absolute" aria-hidden="true">
      <defs>
        <linearGradient id="xvGold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#8A5A12" />
          <stop offset="0.35" stopColor="#D9AE55" />
          <stop offset="0.55" stopColor="#F6DE96" />
          <stop offset="1" stopColor="#B8862F" />
        </linearGradient>
        <symbol id="hSpark" viewBox="0 0 20 20">
          <path d={SPARK_PATH} fill="#FFF7EE" />
        </symbol>
        <symbol id="xvSpark" viewBox="0 0 20 20">
          <path d={SPARK_PATH} fill="#FFF7DE" />
        </symbol>
        <symbol id="xvFlourish" viewBox="0 0 200 20">
          <path d="M0 10 H80 M120 10 H200" stroke="url(#xvGold)" strokeWidth="1.5" />
          <path d="M100 2 L108 10 L100 18 L92 10 Z" fill="url(#xvGold)" />
          <circle cx="86" cy="10" r="2.5" fill="url(#xvGold)" />
          <circle cx="114" cy="10" r="2.5" fill="url(#xvGold)" />
        </symbol>
      </defs>
    </svg>
  )
}

/**
 * Reflejo que recorre un botón (clase `.brillo` o `.xf-btn` en el botón; duración en --brillo-dur).
 * Se desliza con transform, así lo mueve la tarjeta gráfica sin repintar el botón en cada cuadro.
 */
export function Brillo() {
  return <span aria-hidden="true" className="brillo-luz" />
}

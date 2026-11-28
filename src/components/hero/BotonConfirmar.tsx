import type { MouseEvent } from 'react'
import { img } from './assets'
import { desplazarA } from './desplazar'
import { Brillo } from './Decor'

/** Tiempos de la entrada de las flores (hReveal_o/_v/_i en hero.css, todas con los mismos). */
const REVELAR_FLORA = '1.8s cubic-bezier(0.3, 0.7, 0.2, 1) 0.35s both'

/**
 * Botón "Confirmar asistencia" con sus flores a los lados.
 * `visible` dispara la entrada (sube y las flores se despliegan); `destino` es el id
 * de la sección a la que lleva con desplazamiento suave.
 */
export function BotonConfirmar({ visible, destino, paso, className = '', grande = false }: {
  visible: boolean
  destino: string
  /** Paso del recorrido que muestra el botón, p. ej. "1/3". */
  paso?: string
  className?: string
  /** Medidas del diseño de "Código de vestimenta" (flores 300×88, botón de 44px). */
  grande?: boolean
}) {
  const ir = (e: MouseEvent<HTMLAnchorElement>) => {
    if (desplazarA(destino)) e.preventDefault()
  }
  // Las flores se despliegan barriendo: una ventana que entra corriéndose (_v) con la imagen corriéndose
  // al revés dentro (_i), así queda quieta. Es lo que hacía clip-path, pero solo con transform: lo mueve
  // la tarjeta gráfica y no traba la escena. shrink-0: en la fila no deben encogerse (como el <img> de antes).
  const anim = (nombre: string) => (visible ? `${nombre} ${REVELAR_FLORA}` : 'none')
  const flora = (espejo: boolean) => (
    <span aria-hidden="true"
      className={`relative block shrink-0 overflow-hidden ${grande ? (espejo ? '-ml-3.5' : '-mr-3.5') + ' h-[88px] w-[300px]' : (espejo ? '-ml-3' : '-mr-3') + ' h-[82px] w-[280px]'}`}
      style={{ transform: espejo ? 'scaleX(-1)' : undefined, animation: anim('hReveal_o'), opacity: visible ? undefined : 0 }}>
      <span className="absolute inset-0 overflow-hidden" style={{ animation: anim('hReveal_v') }}>
        <img src={img.floraCta} alt="" className="absolute inset-0 size-full max-w-none object-contain" style={{ animation: anim('hReveal_i') }} />
      </span>
    </span>
  )

  return (
    <div aria-hidden={!visible}
      className={`flex items-center justify-center ${visible ? '' : 'pointer-events-none invisible'} ${className}`}
      style={{ animation: visible ? 'hRise 1.1s cubic-bezier(0.22, 1, 0.36, 1) both' : 'none' }}>
      {flora(false)}
      <a
        href={`#${destino}`}
        onClick={ir}
        className={`brillo z-1 inline-flex items-center gap-2 rounded-full border-2 border-[#F7CFDB] px-6 font-cinzel text-[13px] font-semibold whitespace-nowrap text-white no-underline hover:text-white ${grande ? 'min-h-11 tracking-[2px] shadow-[0_8px_20px_rgba(158,46,88,0.34),0_0_0_4px_rgba(255,255,255,0.4)]' : 'min-h-10 tracking-[1.8px] shadow-[0_7px_18px_rgba(158,46,88,0.34),0_0_0_3.5px_rgba(255,255,255,0.4)]'}`}
        style={{
          background: 'linear-gradient(100deg, #9E2E58 0%, #C74F7A 30%, #E585A8 45%, #C74F7A 60%, #9E2E58 100%)',
          backgroundSize: '220% auto',
          // Oculto (visibility: hidden) el navegador no puede delegar la animación a la tarjeta gráfica y
          // la calcula en cada cuadro: solo late (y brilla) cuando se ve.
          animation: visible ? 'hPulse 2.6s ease-in-out 3s infinite' : 'none',
        }}
      >
        {visible && <Brillo />}
        <svg viewBox="0 0 24 24" aria-hidden="true" className={grande ? 'size-4' : 'size-[15px]'} fill="#FFFFFF">
          <path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.7 4.5c2.1 0 3.5 1.2 4.3 2.5.8-1.3 2.2-2.5 4.3-2.5 3.7 0 5.8 3.9 4.3 7.3C19.5 16.4 12 21 12 21z" />
        </svg>
        <span>Confirmar asistencia{paso && ` ${paso}`}</span>
      </a>
      {flora(true)}
    </div>
  )
}

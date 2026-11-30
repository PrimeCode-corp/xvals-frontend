import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { EVENTO, QUINCEANERA } from '../../datos'
import { img } from '../hero/assets'
import { conf } from './assets'

/** QR de Yape ampliado, para escanearlo con comodidad. */
export function ModalQrYape({ onCerrar }: { onCerrar: () => void }) {
  const cerrar = useRef<HTMLButtonElement>(null)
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

  const esquina = (transform: string, pos: string) => (
    <img loading="lazy" decoding="async" src={conf.esquinaDorada} alt="" aria-hidden="true" className={`pointer-events-none absolute size-9 max-sm:size-7 ${pos}`} style={{ transform }} />
  )

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(110,40,70,0.38)] p-4 backdrop-blur-[3px] max-sm:p-2.5" style={{ animation: 'fIn .25s ease both' }}
      onClick={(e) => e.target === e.currentTarget && onCerrar()}>
      <div role="dialog" aria-modal="true" aria-labelledby="qr-titulo"
        className="relative flex max-h-[96vh] w-full max-w-[440px] flex-col items-center rounded-[8px] border-[1.5px] border-[#E7B7C7] px-9 pt-6 pb-6 text-center shadow-[0_22px_46px_rgba(110,40,70,0.32),inset_0_0_0_1px_rgba(255,255,255,0.8)]"
        style={{ background: 'linear-gradient(180deg, #FFFBF6, #FFF4F0)', animation: 'fPop .45s cubic-bezier(.2,.9,.3,1.2) both' }}>
        <div aria-hidden="true" className="pointer-events-none absolute inset-2 rounded-[4px] border border-[rgba(201,138,162,0.55)]" />
        {esquina('none', 'top-2.5 left-2.5')}
        {esquina('scaleX(-1)', 'top-2.5 right-2.5')}
        {esquina('scaleY(-1)', 'bottom-2.5 left-2.5')}
        {esquina('scale(-1,-1)', 'right-2.5 bottom-2.5')}

        <h3 id="qr-titulo" className="m-0 font-pinyon text-[34px] leading-[1.1] font-normal text-[#8E2A55]">Tu regalo por Yape</h3>
        <img loading="lazy" decoding="async" src={img.divisor} alt="" aria-hidden="true" className="mx-auto h-[20px] w-[150px]" />

        {/* El QR ocupa todo el ancho posible sin salirse de la pantalla */}
        <div className="mt-4 rounded-2xl bg-white p-3 shadow-[0_10px_22px_rgba(110,40,70,0.18),inset_0_0_0_1px_#E7B7C7]"
          style={{ width: 'min(100%, calc(96vh - 260px))' }}>
          <img loading="lazy" decoding="async" src={conf.qrYape} alt="Código QR de Yape para el regalo" className="block aspect-square w-full" />
        </div>

        <p className="m-0 mt-4 font-cormorant text-[17px] leading-snug text-[#5E2A3F]">
          Titular: <b className="text-[#8E2A55]">{EVENTO.yapeTitular}</b>
        </p>
        <p className="m-0 mt-1 max-w-[320px] font-cormorant text-[15px] leading-snug text-[#8A5A6E] italic">
          Abre Yape, toca «Escanear QR» y apunta a este código. ¡Gracias por tu regalo para {QUINCEANERA.nombre}!
        </p>

        <button ref={cerrar} type="button" onClick={onCerrar}
          className="mt-4 h-11 cursor-pointer rounded-full border-[1.5px] border-[#E2B3C4] bg-white/80 px-7 font-cinzel text-[12px] font-bold tracking-[.12em] text-[#8E2A55] transition-colors hover:border-[#C2577F]">
          Cerrar
        </button>
      </div>
    </div>,
    document.body,
  )
}

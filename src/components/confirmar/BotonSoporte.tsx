import type { ReactNode } from 'react'

/** Botón verde "Escribir a soporte" (WhatsApp). Va aparte para que la pantalla de error no cargue el modal de envío. */
const ICONO_WSP = 'M12 2.2A9.8 9.8 0 0 0 3.6 17l-1.4 4.8 4.9-1.3A9.8 9.8 0 1 0 12 2.2zm0 17.8a8 8 0 0 1-4.1-1.1l-.3-.2-2.9.8.8-2.8-.2-.3A8 8 0 1 1 12 20zm4.4-6c-.2-.1-1.4-.7-1.7-.8-.2-.1-.4-.1-.5.1l-.8 1c-.1.2-.3.2-.5.1a6.6 6.6 0 0 1-3.3-2.9c-.2-.4.3-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.5-.4h-.5a.9.9 0 0 0-.7.3 2.8 2.8 0 0 0-.9 2.1 4.9 4.9 0 0 0 1 2.6 11.2 11.2 0 0 0 4.3 3.8c1.6.7 2.2.7 3 .6a2.6 2.6 0 0 0 1.7-1.2 2.1 2.1 0 0 0 .2-1.2c-.1-.1-.3-.2-.5-.3z'

/** Verde de las hojas de las rosas (en vez del verde de marca de WhatsApp, que desentona). */
const VERDE_HOJA = 'linear-gradient(180deg, #7DA463 0%, #5E8A4C 55%, #4C7540 100%)'

export function BotonSoporte({ href, children, alto = 36 }: { href: string; children: ReactNode; alto?: number }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer"
      className="inline-flex items-center gap-2 rounded-full px-4 font-cinzel text-[10.5px] font-bold tracking-[.1em] text-[#FBFFF6] no-underline shadow-[0_5px_12px_rgba(60,95,45,0.28),inset_0_0_0_1.5px_rgba(255,255,255,0.28)] transition-[filter] hover:text-[#FBFFF6] hover:brightness-108"
      style={{ height: alto, background: VERDE_HOJA }}>
      <svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d={ICONO_WSP} /></svg>
      {children}
    </a>
  )
}

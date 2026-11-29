import type { ReactNode } from 'react'

/**
 * Un renglón de la ficha: «Etiqueta ········· valor». Si el valor no cabe al lado (un correo largo en el
 * celular), baja entero al renglón siguiente, alineado a la derecha, en vez de partirse.
 */
export function Renglon({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <div className="flex flex-wrap items-baseline gap-x-2">
      <dt className="flex-none font-cormorant text-[16.5px] text-[#8A5A6E] italic">{etiqueta}</dt>
      <span aria-hidden="true" className="min-w-4 flex-1 translate-y-[-3px] border-b-[1.5px] border-dotted border-[#D6B3A0]" />
      <dd className="m-0 ml-auto max-w-full text-right font-cormorant text-[18.5px] font-bold [overflow-wrap:anywhere] text-[#4A2235]">{valor}</dd>
    </div>
  )
}

/** Ficha con los datos de la invitación, al estilo de una tarjeta de baile antigua. */
export function Ficha({ children, compacta = false }: { children: ReactNode; compacta?: boolean }) {
  return (
    <div className={`relative mx-auto max-w-[360px] rounded-[4px] border border-[#E2C6AF] px-7 text-left shadow-[0_8px_18px_rgba(110,60,40,0.10)] ${compacta ? 'mt-4 pt-4 pb-3' : 'mt-5 pt-5 pb-4'}`}
      style={{ background: 'linear-gradient(180deg, #FFFDF7, #FBF3E6)' }}>
      <div aria-hidden="true" className="pointer-events-none absolute inset-[5px] rounded-[2px] border border-[#EBD7C4]" />
      {/* El título tapa los dos filetes (va por encima del filete interior, que es absoluto) */}
      <p className="relative z-1 m-0 -mt-[33px] mb-2 text-center">
        <span className="inline-block px-3 pt-1 pb-1.5 font-pinyon text-[26px] leading-none text-[#8E2A55]"
          style={{ background: 'linear-gradient(transparent 30%, #FFFDF8 30% 74%, transparent 74%)' }}>Tus datos</span>
      </p>
      <dl className={`relative m-0 flex flex-col ${compacta ? 'gap-0.5' : 'gap-2'}`}>{children}</dl>
    </div>
  )
}

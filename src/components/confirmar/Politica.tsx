import { useEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { QUINCEANERA } from '../../datos'
import { img } from '../hero/assets'
import { conf } from './assets'
import { Brillo } from '../hero/Decor'

/** Correo de contacto para datos personales (también para ejercer los derechos). */
const CORREO_PRIVACIDAD = 'gerencia@prime-code.net'
/** Días que se conservan los datos después del evento. */
const DIAS_CONSERVACION = 30
const ACTUALIZADA = '26/11/2026'

function Seccion({ n, titulo, children }: { n: number; titulo: string; children: ReactNode }) {
  return (
    <section className="mt-5">
      <h4 className="m-0 font-cinzel text-[13px] font-bold tracking-[.08em] text-[#8E2A55]">
        {n}. {titulo}
      </h4>
      <div className="mt-1.5 space-y-1.5">{children}</div>
    </section>
  )
}

function Lista({ items }: { items: ReactNode[] }) {
  return (
    <ul className="m-0 list-none space-y-1 p-0">
      {items.map((t, i) => (
        <li key={i} className="relative pl-5">
          <span aria-hidden="true" className="absolute top-[0.55em] left-1 size-[7px] rotate-45 rounded-[1px] bg-[#D9849F]" />
          {t}
        </li>
      ))}
    </ul>
  )
}

const Correo = () => (
  <a href={`mailto:${CORREO_PRIVACIDAD}`} className="font-bold text-[#9E3561] underline">{CORREO_PRIVACIDAD}</a>
)

/** Política de privacidad del formulario, en un modal con scroll propio. */
export function ModalPolitica({ onCerrar }: { onCerrar: () => void }) {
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
    <img loading="lazy" decoding="async" src={conf.esquinaDorada} alt="" aria-hidden="true" className={`pointer-events-none absolute z-1 size-9 max-sm:size-7 ${pos}`} style={{ transform }} />
  )

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(110,40,70,0.38)] p-4 backdrop-blur-[3px] max-sm:p-2.5" style={{ animation: 'fIn .25s ease both' }}
      onClick={(e) => e.target === e.currentTarget && onCerrar()}>
      <div role="dialog" aria-modal="true" aria-labelledby="politica-titulo"
        className="relative flex max-h-[min(86vh,780px)] w-full max-w-[640px] flex-col rounded-[8px] border-[1.5px] border-[#E7B7C7] shadow-[0_22px_46px_rgba(110,40,70,0.32),inset_0_0_0_1px_rgba(255,255,255,0.8)]"
        style={{ background: 'linear-gradient(180deg, #FFFBF6, #FFF4F0)', animation: 'fPop .45s cubic-bezier(.2,.9,.3,1.2) both' }}>
        <div aria-hidden="true" className="pointer-events-none absolute inset-2 rounded-[4px] border border-[rgba(201,138,162,0.55)]" />
        {esquina('none', 'top-2.5 left-2.5')}
        {esquina('scaleX(-1)', 'top-2.5 right-2.5')}
        {esquina('scaleY(-1)', 'bottom-2.5 left-2.5')}
        {esquina('scale(-1,-1)', 'right-2.5 bottom-2.5')}

        <header className="flex-none px-12 pt-8 text-center">
          <h3 id="politica-titulo" className="m-0 font-pinyon text-[38px] leading-[1.1] font-normal text-[#8E2A55]">Política de privacidad</h3>
          <p className="m-0 mt-1 font-cinzel text-[10.5px] font-bold tracking-[.14em] text-[#9E3561] uppercase">
            Confirmación de asistencia · XV años de {QUINCEANERA.completo}
          </p>
          <img loading="lazy" decoding="async" src={img.divisor} alt="" aria-hidden="true" className="mx-auto mt-1.5 h-[24px] w-[170px]" />
        </header>

        <div className="xf-politica min-h-0 flex-1 overflow-y-auto px-12 pb-2 text-left font-cormorant text-[16.5px] leading-[1.4] font-medium text-[#5E2A3F]">
          <Seccion n={1} titulo="¿Quién trata tus datos?">
            <p className="m-0">
              El responsable de tus datos es Jhosep Marcelo Gómez Sánchez, identificado con DNI N.° 74526016, a cargo de la plataforma XVals (Prime Code,
              empresa en proceso de constitución), por encargo de la familia organizadora del evento.
            </p>
            <p className="m-0">Contacto: <Correo /></p>
          </Seccion>
          <Seccion n={2} titulo="¿Qué datos recopilamos?">
            <Lista items={[
              'Tipo y número de documento de identidad',
              'Nombres y apellidos',
              'Correo electrónico y número de teléfono',
              'Edad',
              'Tu respuesta de asistencia y el medio que eliges para recibir la confirmación',
              'De forma opcional: alergias o restricciones alimentarias, y un mensaje para la quinceañera',
            ]} />
          </Seccion>
          <Seccion n={3} titulo="¿Para qué los usamos?">
            <Lista items={[
              'Registrar tu confirmación o tu ausencia al evento.',
              'Enviarte la confirmación y avisos sobre el evento (cambios de hora o de lugar, recordatorios) por WhatsApp o correo.',
              'Verificar tu identidad en el ingreso a la fiesta.',
              'Informar al servicio de catering sobre alergias o restricciones alimentarias, solo si nos las indicas.',
            ]} />
            <p className="m-0 font-semibold text-[#8E2A55]">No usamos tus datos con fines publicitarios ni los vendemos a terceros.</p>
          </Seccion>
          <Seccion n={4} titulo="¿Con quién los compartimos?">
            <Lista items={[
              'Con la familia organizadora del evento.',
              'Con proveedores que nos ayudan a prestar el servicio: mensajería de WhatsApp (Meta Platforms), envío de correos y alojamiento en la nube. Algunos de ellos se encuentran fuera del Perú, por lo que puede haber una transferencia internacional de datos, siempre con las medidas de seguridad que exige la ley.',
              'Con el servicio de catering, únicamente tu nombre y tus restricciones alimentarias.',
            ]} />
          </Seccion>
          <Seccion n={5} titulo="¿Por cuánto tiempo los guardamos?">
            <p className="m-0">Conservamos tus datos hasta {DIAS_CONSERVACION} días después de la fecha del evento. Luego los eliminamos o los anonimizamos.</p>
          </Seccion>
          <Seccion n={6} titulo="Menores de edad">
            <p className="m-0">Si eres menor de 14 años, tu madre, padre o tutor debe completar este formulario y dar esta autorización por ti.</p>
          </Seccion>
          <Seccion n={7} titulo="Tus derechos">
            <p className="m-0">
              Puedes ejercer tus derechos de acceso, rectificación, cancelación, oposición y portabilidad, y revocar tu consentimiento en cualquier momento.
              Escríbenos a <Correo /> indicando tu nombre y el número de tu documento. Te responderemos dentro de los plazos que establece la ley.
            </p>
            <p className="m-0">
              Si consideras que no atendimos tu solicitud, puedes presentar un reclamo ante la Autoridad Nacional de Protección de Datos Personales del
              Ministerio de Justicia y Derechos Humanos.
            </p>
          </Seccion>
          <Seccion n={8} titulo="Seguridad">
            <p className="m-0">Aplicamos medidas técnicas y organizativas para proteger tus datos contra pérdida, acceso no autorizado o uso indebido.</p>
          </Seccion>
          <Seccion n={9} titulo="Base legal">
            <p className="m-0">
              Tratamos tus datos con tu consentimiento, conforme a la Ley N.° 29733, Ley de Protección de Datos Personales, y su Reglamento, aprobado por el
              Decreto Supremo N.° 016-2024-JUS.
            </p>
          </Seccion>
          <p className="mt-5 mb-1 text-center text-[14px] text-[#8A5A6E] italic">Última actualización: {ACTUALIZADA}</p>
        </div>

        <footer className="flex-none border-t border-[rgba(201,138,162,0.35)] px-12 pt-3 pb-7 text-center max-sm:px-6 max-sm:pb-6">
          <button ref={cerrar} type="button" onClick={onCerrar} className="xf-btn h-11! px-7! text-[12px]!"><Brillo />Entendido</button>
        </footer>
      </div>
    </div>,
    document.body,
  )
}

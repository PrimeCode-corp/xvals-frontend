import { QUINCEANERA, SOPORTE } from '../datos'
import type { EstadoInvitado } from '../invitacion'
import { textoFechaLimite } from '../fecha-limite'
import { Brillo, Destello, SimbolosSvg } from './hero/Decor'
import { img } from './hero/assets'
import './hero/hero.css'
import './confirmar/confirmar.css'
import { conf } from './confirmar/assets'
import { BotonSoporte } from './confirmar/BotonSoporte'

/**
 * Por qué no se abre: enlace sin código válido, invitación bloqueada por datos incompletos o expirada (pasó la fecha
 * límite para responder sin que respondiera).
 */
type Motivo = Extract<EstadoInvitado, { estado: 'sin-datos' }>['motivo'] | 'bloqueada' | 'expirada'

const TEXTOS: Record<Motivo, { titulo: string; texto: string }> = {
  'sin-codigo': {
    titulo: 'Falta tu código de invitación',
    texto: 'Este enlace no incluye el código de tu invitación. Ábrelo desde el mensaje que te enviamos y revisa que esté completo.',
  },
  invalido: {
    titulo: 'Esta invitación no se encontró',
    texto: 'El código de este enlace no es válido o fue anulado. Revisa que lo hayas copiado completo o pídenos uno nuevo.',
  },
  vencido: {
    titulo: 'Esta invitación ya cerró',
    texto: 'El plazo para abrir esta invitación terminó. Si crees que es un error, escríbenos.',
  },
  error: {
    titulo: 'No pudimos abrir tu invitación',
    texto: 'Hubo un problema de conexión. Revisa tu internet e inténtalo de nuevo en unos segundos.',
  },
  // Datos incompletos (panel): sin enlace a /datos, que el anfitrión decide enviar con "Pedir datos faltantes".
  bloqueada: {
    titulo: 'Tu invitación aún no está lista',
    texto: 'Estamos terminando de preparar tus datos. Vuelve a intentarlo más tarde o escríbenos.',
  },
  // Pasó la fecha límite sin responder (el texto con la fecha se arma abajo; este es sin fecha legible).
  expirada: {
    titulo: 'Tu invitación expiró',
    texto: 'El plazo para responder esta invitación ya terminó. Si crees que es un error, escríbenos.',
  },
}

const DESTELLOS: [string, string, number, string, string][] = [
  ['14%', '22%', 16, '2.6s', '0s'],
  ['82%', '18%', 12, '3s', '.8s'],
  ['22%', '70%', 14, '2.2s', '1.4s'],
  ['76%', '66%', 18, '2.8s', '.4s'],
  ['50%', '10%', 10, '2.5s', '.6s'],
]

/** Pantalla que reemplaza a la invitación cuando el enlace no trae un código válido. */
export function ErrorInvitacion({ motivo, fechaLimite }: { motivo: Motivo; /** Con `expirada`: la fecha límite (ISO). */ fechaLimite?: string }) {
  const fecha = motivo === 'expirada' ? textoFechaLimite(fechaLimite) : null
  const { titulo } = TEXTOS[motivo]
  const texto = fecha
    ? `Tu invitación expiró el ${fecha}, así que ya no es posible responderla. Si crees que es un error, escríbenos.`
    : TEXTOS[motivo].texto
  const mensaje = motivo === 'bloqueada'
    ? `Hola, mi invitación a los XV años de ${QUINCEANERA.nombre} dice que aún no está lista. Mi enlace es: ${window.location.href}`
    : motivo === 'expirada'
      ? `Hola, mi invitación a los XV años de ${QUINCEANERA.nombre} dice que expiró${fecha ? ` el ${fecha}` : ''} y no pude responder. Mi enlace es: ${window.location.href}`
      : `Hola, no puedo abrir mi invitación a los XV años de ${QUINCEANERA.nombre}. Mi enlace es: ${window.location.href}`
  const soporte = `https://wa.me/${SOPORTE.whatsapp}?text=${encodeURIComponent(mensaje)}`
  const esquina = (transform: string, pos: string) => (
    <img src={conf.esquinaDorada} alt="" aria-hidden="true" className={`pointer-events-none absolute size-10 ${pos}`} style={{ transform }} />
  )

  return (
    <main className="relative flex min-h-svh items-center justify-center overflow-hidden p-5 font-cormorant text-[#6B2B45]">
      <SimbolosSvg />
      {/* Fondo: luz, nubes y destellos */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="absolute inset-0" style={{ background: 'radial-gradient(ellipse 70% 85% at 50% 48%, rgba(255,246,249,.75) 0%, rgba(255,246,249,.2) 45%, rgba(200,90,135,.22) 100%)' }} />
        <img src={img.nube} alt="" className="absolute -bottom-[4%] -left-[4%] w-[min(34vw,420px)] opacity-95" />
        <img src={img.nube} alt="" className="absolute -right-[4%] -bottom-[5%] w-[min(32vw,400px)] opacity-95" style={{ transform: 'scaleX(-1)' }} />
        <img src={img.nube} alt="" className="absolute -top-[6%] -left-[3%] w-[min(28vw,360px)]" style={{ transform: 'scaleY(-1)' }} />
        <img src={img.nube} alt="" className="absolute -top-[7%] -right-[3%] w-[min(28vw,360px)]" style={{ transform: 'scale(-1,-1)' }} />
        {DESTELLOS.map(([left, top, size, dur, delay], i) => (
          <Destello key={i} symbol="hSpark" style={{ left, top, width: size, height: size, animation: `hTwinkle ${dur} ease-in-out ${delay} infinite` }} />
        ))}
      </div>

      <section role={motivo === 'bloqueada' || motivo === 'expirada' ? 'status' : 'alert'} aria-labelledby="error-titulo"
        className="relative w-full max-w-[500px] rounded-[8px] border-[1.5px] border-[#E7B7C7] px-10 pt-9 pb-8 text-center shadow-[0_22px_46px_rgba(110,40,70,0.22),inset_0_0_0_1px_rgba(255,255,255,0.8)]"
        style={{ background: 'linear-gradient(180deg, rgba(255,251,246,.97), rgba(255,244,240,.95))', animation: 'hRise .9s ease both' }}>
        <div aria-hidden="true" className="pointer-events-none absolute inset-2 rounded-[4px] border border-[rgba(201,138,162,0.55)]" />
        {esquina('none', 'top-2.5 left-2.5')}
        {esquina('scaleX(-1)', 'top-2.5 right-2.5')}
        {esquina('scaleY(-1)', 'bottom-2.5 left-2.5')}
        {esquina('scale(-1,-1)', 'right-2.5 bottom-2.5')}

        <img src={img.candadoCerrado} alt="" aria-hidden="true" className="mx-auto h-[86px] w-auto drop-shadow-[0_8px_10px_rgba(110,40,70,0.25)]"
          style={{ animation: 'hFloat 4s ease-in-out infinite' }} />
        <p className="m-0 mt-3 font-cinzel text-[11px] font-bold tracking-[.22em] text-[#B0874A] uppercase">Mis XV años · {QUINCEANERA.nombre}</p>
        <h1 id="error-titulo" className="m-0 mt-1 font-pinyon text-[40px] leading-[1.1] font-normal text-[#8E2A55]">{titulo}</h1>
        <img src={img.divisor} alt="" aria-hidden="true" className="mx-auto mt-1 h-[24px] w-[170px]" />
        <p className="mx-auto mt-3 mb-0 max-w-[380px] text-[18px] leading-snug font-semibold text-[#5E2A3F]">{texto}</p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          {motivo === 'error' && (
            <button type="button" onClick={() => window.location.reload()} className="xf-btn h-11! px-6! text-[12px]!"><Brillo />
              Intentar de nuevo
            </button>
          )}
          <BotonSoporte href={soporte}>Escribir a soporte</BotonSoporte>
        </div>
        <p className="m-0 mt-3 text-[14px] text-[#8A5A6E] italic">Soporte: {SOPORTE.telefono}</p>
      </section>
    </main>
  )
}

/** Mientras se consulta la invitación. */
export function CargandoInvitacion() {
  // Igual que la pantalla de carga de index.html (mismas clases, estilos allí): el paso de una a otra no se nota.
  return (
    <div className="xv-carga" role="status" aria-label="Cargando tu invitación">
      <span className="xv-carga-latido">
        <svg viewBox="0 0 64 48" aria-hidden="true">
          <g fill="#C2577F">
            <path d="M9 36 L12 14 L22 26 L32 8 L42 26 L52 14 L55 36 Z" />
            <rect x="8" y="35" width="48" height="8" rx="2.5" />
            <circle cx="12" cy="12.5" r="3.4" />
            <circle cx="32" cy="6.5" r="4" />
            <circle cx="52" cy="12.5" r="3.4" />
          </g>
        </svg>
      </span>
      <span className="xv-carga-texto">Cargando tu invitación</span>
      <span className="xv-carga-barra" aria-hidden="true"><span /></span>
    </div>
  )
}

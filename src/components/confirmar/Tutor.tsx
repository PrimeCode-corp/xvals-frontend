import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { img } from '../hero/assets'
import { conf } from './assets'
import { Brillo } from '../hero/Decor'
import { EDAD_AUTORIZA, type Tutor } from './tutor-datos'

const PARENTESCOS: Tutor['parentesco'][] = ['Madre', 'Padre', 'Tutor legal']

const reglas = {
  parentesco: (v: string) => (v ? null : 'Elige quién autoriza'),
  nombre: (v: string) => {
    if (!v) return 'Escribe sus nombres y apellidos'
    if (!/^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ' -]+$/.test(v)) return 'Usa solo letras'
    return v.split(/\s+/).filter((p) => p.length >= 2).length >= 2 ? null : 'Escribe al menos un nombre y un apellido'
  },
  dni: (v: string) => (/^\d{8}$/.test(v) ? null : 'El DNI tiene 8 dígitos'),
  acepta: (v: string) => (v ? null : 'Marca la autorización para continuar'),
}
type Campo = keyof typeof reglas

/**
 * Modal de autorización para menores de 14 años (Ley N.° 29733): la madre, el padre o el tutor
 * se identifica y autoriza el uso de los datos del invitado.
 */
export function ModalTutor({ menor, inicial, erroresIniciales, onGuardar, onCancelar, onVerPolitica }: {
  menor: string
  inicial: Tutor | null
  /** Errores que Django devolvió en los datos del tutor (`errores.tutor_*`): se abren ya marcados. */
  erroresIniciales?: Partial<Record<Campo, string>>
  onGuardar: (t: Tutor) => void
  onCancelar: () => void
  onVerPolitica: () => void
}) {
  const [valores, setValores] = useState<Record<Campo, string>>({
    parentesco: inicial?.parentesco ?? '',
    nombre: inicial?.nombre ?? '',
    dni: inicial?.dni ?? '',
    acepta: inicial ? 'si' : '',
  })
  const [errores, setErrores] = useState<Partial<Record<Campo, string>>>(() => ({ ...erroresIniciales }))
  const primero = useRef<HTMLInputElement>(null)

  useEffect(() => {
    primero.current?.focus()
    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && onCancelar()
    window.addEventListener('keydown', tecla)
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', tecla)
      document.body.style.overflow = overflow
    }
  }, [onCancelar])

  const poner = (campo: Campo, valor: string) => {
    setValores((v) => ({ ...v, [campo]: valor }))
    if (errores[campo]) setErrores((e) => ({ ...e, [campo]: reglas[campo](valor.trim()) ?? undefined }))
  }
  const salir = (campo: Campo) => setErrores((e) => ({ ...e, [campo]: reglas[campo](valores[campo].trim()) ?? undefined }))

  const guardar = () => {
    const nuevos: Partial<Record<Campo, string>> = {}
    for (const c of Object.keys(reglas) as Campo[]) {
      const err = reglas[c](valores[c].trim())
      if (err) nuevos[c] = err
    }
    setErrores(nuevos)
    const falta = (Object.keys(reglas) as Campo[]).find((c) => nuevos[c])
    if (falta) {
      document.querySelector<HTMLElement>(`[data-tutor="${falta}"]`)?.focus()
      return
    }
    onGuardar({ parentesco: valores.parentesco as Tutor['parentesco'], nombre: valores.nombre.trim().replace(/\s+/g, ' '), dni: valores.dni })
  }

  const error = (c: Campo) =>
    errores[c] && (
      <p id={`tutor-${c}-error`} className="m-0 mt-1 flex items-center gap-1.5 font-cormorant text-[14.5px] font-bold text-[#A3305F] italic">
        <svg width="13" height="13" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#C2577F" /><path d="M12 7v6.2M12 16.6v.2" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" /></svg>
        {errores[c]}
      </p>
    )
  const invalido = (c: Campo) => ({ 'aria-invalid': errores[c] ? true : undefined, 'aria-describedby': errores[c] ? `tutor-${c}-error` : undefined })
  const esquina = (transform: string, pos: string) => (
    <img loading="lazy" decoding="async" src={conf.esquinaDorada} alt="" aria-hidden="true" className={`pointer-events-none absolute size-9 max-sm:size-7 ${pos}`} style={{ transform }} />
  )
  const quien = valores.parentesco ? valores.parentesco.toLowerCase() : 'madre, padre o tutor'

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(110,40,70,0.38)] p-4 backdrop-blur-[3px] max-sm:p-2.5" style={{ animation: 'fIn .25s ease both' }}
      onClick={(e) => e.target === e.currentTarget && onCancelar()}>
      <div role="dialog" aria-modal="true" aria-labelledby="tutor-titulo" aria-describedby="tutor-texto"
        className="max-h-[92dvh] w-full max-w-[520px] overflow-y-auto rounded-[8px] border-[1.5px] border-[#E7B7C7] shadow-[0_22px_46px_rgba(110,40,70,0.32),inset_0_0_0_1px_rgba(255,255,255,0.8)]"
        style={{ background: 'linear-gradient(180deg, #FFFBF6, #FFF4F0)', animation: 'fPop .45s cubic-bezier(.2,.9,.3,1.2) both' }}>
        {/* Adornos dentro del contenedor del alto del contenido (vea ConfirmarEnvio) */}
        <div className="relative px-10 pt-8 pb-7 max-sm:px-6 max-sm:pt-7 max-sm:pb-6">
        <div aria-hidden="true" className="pointer-events-none absolute inset-2 rounded-[4px] border border-[rgba(201,138,162,0.55)]" />
        {esquina('none', 'top-2.5 left-2.5')}
        {esquina('scaleX(-1)', 'top-2.5 right-2.5')}
        {esquina('scaleY(-1)', 'bottom-2.5 left-2.5')}
        {esquina('scale(-1,-1)', 'right-2.5 bottom-2.5')}

        <div className="text-center">
          <h3 id="tutor-titulo" className="m-0 font-pinyon text-[36px] leading-[1.1] font-normal text-[#8E2A55] max-sm:text-[31px]">Autorización de tu familia</h3>
          <img loading="lazy" decoding="async" src={img.divisor} alt="" aria-hidden="true" className="mx-auto mt-0.5 h-[24px] w-[170px]" />
          <p id="tutor-texto" className="mx-auto mt-2 mb-0 max-w-[400px] font-cormorant text-[17px] leading-snug font-semibold text-[#5E2A3F]">
            Como tienes menos de {EDAD_AUTORIZA} años, la ley pide que tu madre, padre o tutor autorice el uso de tus datos.
            Pídele que complete esta parte.
          </p>
        </div>

        <fieldset className="m-0 mt-5 border-0 p-0">
          <legend className="xf-label mb-[7px]">¿Quién autoriza? *</legend>
          <div className="flex flex-wrap gap-2.5">
            {PARENTESCOS.map((p, i) => (
              <label key={p} className="xf-chip">
                <input ref={i === 0 ? primero : undefined} data-tutor={i === 0 ? 'parentesco' : undefined} type="radio" name="tutor_parentesco_modal" value={p}
                  checked={valores.parentesco === p} onChange={() => poner('parentesco', p)} {...invalido('parentesco')} />
                <span>{p}</span>
              </label>
            ))}
          </div>
          {error('parentesco')}
        </fieldset>

        <div className="mt-4 flex gap-3 max-sm:flex-col">
          <div className="xf-field flex-[1.6]">
            <label className="xf-label" htmlFor="tutor_nombre">Nombres y apellidos *</label>
            <input className="xf-input" id="tutor_nombre" data-tutor="nombre" type="text" placeholder={`De tu ${quien}`} maxLength={80} autoComplete="off"
              value={valores.nombre} onChange={(e) => poner('nombre', e.currentTarget.value)} onBlur={() => salir('nombre')} {...invalido('nombre')} />
            {error('nombre')}
          </div>
          <div className="xf-field flex-1">
            <label className="xf-label" htmlFor="tutor_dni">DNI *</label>
            <input className="xf-input" id="tutor_dni" data-tutor="dni" type="text" inputMode="numeric" maxLength={8} placeholder="12345678" autoComplete="off"
              value={valores.dni} onChange={(e) => poner('dni', e.currentTarget.value.replace(/\D/g, ''))} onBlur={() => salir('dni')} {...invalido('dni')} />
            {error('dni')}
          </div>
        </div>

        <label className="xf-ok mt-4">
          <input type="checkbox" data-tutor="acepta" checked={!!valores.acepta} onChange={(e) => poner('acepta', e.currentTarget.checked ? 'si' : '')} {...invalido('acepta')} />
          <span><svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M3 7.2l2.6 2.6L11 4.4" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg></span>
          <em className="font-cormorant text-[15px] leading-[1.3] text-[#5E2A3F] not-italic">
            Como {quien} de <b className="text-[#8E2A55]">{menor}</b>, autorizo el uso de sus datos para gestionar su asistencia (Ley N.° 29733).{' '}
            <a href="#privacidad" className="font-bold text-[#9E3561] underline" onClick={(e) => { e.preventDefault(); e.stopPropagation(); onVerPolitica() }}>Ver política</a> *
          </em>
        </label>
        {error('acepta')}

        <div className="xf-botones mt-6 flex flex-wrap items-center justify-center gap-3">
          <button type="button" onClick={onCancelar}
            className="h-11 cursor-pointer rounded-full border-[1.5px] border-[#E2B3C4] bg-white/80 px-6 font-cinzel text-[12px] font-bold tracking-[.12em] text-[#8E2A55] transition-colors hover:border-[#C2577F] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#C2577F]">
            Cancelar
          </button>
          <button type="button" onClick={guardar} className="xf-btn h-11! px-6! text-[12px]!"><Brillo />Guardar autorización</button>
        </div>
      </div>
    </div>
    </div>,
    document.body,
  )
}

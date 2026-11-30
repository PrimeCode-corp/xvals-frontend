import { useEffect, useRef, useState, type ClipboardEvent, type KeyboardEvent as KeyboardEventReact, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { API_SIMULADA, ErrorApi, OTP_PRUEBA, enviarOtp, verificarOtp, type Canal, type VerificacionApi } from '../../api'
import { EVENTO, QUINCEANERA, SOPORTE } from '../../datos'
import { BotonSoporte } from './BotonSoporte'
import { enlaceSoporte, telefonoVisible } from './soporte'
import { nombreInvitado } from '../../invitacion'
import { useInvitado } from '../../store/invitado'
import { img } from '../hero/assets'
import { conf } from './assets'
import { Brillo } from '../hero/Decor'
import { Ficha, Renglon } from './Ficha'

/** Verificación vigente: el permiso para responder y los datos completos del invitado. */
export type Verificacion = VerificacionApi & { vence: number; /** Por dónde se verificó (y se envía la confirmación). */ canal: Canal }

const LARGO_OTP = 6

const ICONOS: Record<Canal, ReactNode> = {
  whatsapp: <path d="M4 20l1.3-4A8 8 0 1 1 8 18.7z" />,
  correo: <><rect x="3" y="5.5" width="18" height="13" rx="2" /><path d="M3.5 7l8.5 6 8.5-6" /></>,
}

const BOTON_SECUNDARIO =
  'h-11 cursor-pointer rounded-full border-[1.5px] border-[#E2B3C4] bg-white/80 px-6 font-cinzel text-[12px] font-bold tracking-[.12em] text-[#8E2A55] transition-colors hover:border-[#C2577F] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#C2577F]'
const ENLACE =
  'cursor-pointer border-0 bg-transparent p-0 font-cormorant text-[15px] font-bold text-[#9E3561] underline underline-offset-2 disabled:cursor-default disabled:text-[#B79AA7] disabled:no-underline'

/** Seis casillas para el código: avanza sola, acepta pegar el código completo y retrocede al borrar. */
function CasillasOtp({ valor, onCambio, invalido, describedBy }: { valor: string; onCambio: (v: string) => void; invalido: boolean; describedBy?: string }) {
  const refs = useRef<(HTMLInputElement | null)[]>([])
  useEffect(() => refs.current[0]?.focus(), [])
  const digitos = valor.padEnd(LARGO_OTP, ' ').slice(0, LARGO_OTP).split('')
  const poner = (desde: number, nuevos: string) => {
    const arr = [...digitos]
    nuevos.split('').forEach((d, k) => { if (desde + k < LARGO_OTP) arr[desde + k] = d })
    onCambio(arr.join('').trimEnd())
    refs.current[Math.min(desde + nuevos.length, LARGO_OTP - 1)]?.focus()
  }
  const tecla = (i: number) => (e: KeyboardEventReact<HTMLInputElement>) => {
    if (e.key === 'Backspace' && digitos[i] === ' ' && i > 0) {
      e.preventDefault()
      const arr = [...digitos]
      arr[i - 1] = ' '
      onCambio(arr.join('').trimEnd())
      refs.current[i - 1]?.focus()
    } else if (e.key === 'ArrowLeft' && i > 0) refs.current[i - 1]?.focus()
    else if (e.key === 'ArrowRight' && i < LARGO_OTP - 1) refs.current[i + 1]?.focus()
  }
  const pegar = (e: ClipboardEvent<HTMLInputElement>) => {
    const d = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, LARGO_OTP)
    if (!d) return
    e.preventDefault()
    poner(0, d)
  }
  return (
    <div className="flex justify-center gap-2" role="group" aria-label="Código de verificación">
      {digitos.map((d, i) => (
        <input key={i} ref={(el) => { refs.current[i] = el }} value={d.trim()} inputMode="numeric" maxLength={2}
          autoComplete={i === 0 ? 'one-time-code' : 'off'} aria-label={`Dígito ${i + 1}`} aria-invalid={invalido || undefined} aria-describedby={describedBy}
          className="xf-input size-12! p-0! text-center text-[24px]! font-bold!"
          onKeyDown={tecla(i)} onPaste={pegar}
          onChange={(e) => {
            const nuevos = e.currentTarget.value.replace(/\D/g, '')
            if (!nuevos) {
              const arr = [...digitos]
              arr[i] = ' '
              onCambio(arr.join('').trimEnd())
              return
            }
            // Si escribió sobre un dígito, queda el último tecleado; si el autocompletado trae el código entero, se reparte.
            poner(i, nuevos.length >= LARGO_OTP ? nuevos.slice(0, LARGO_OTP) : nuevos.slice(-1))
          }} />
      ))}
    </div>
  )
}

/**
 * Confirmación final, en tres pasos:
 *  1. Elegir dónde recibir el código de verificación (WhatsApp o correo, enmascarados; solo los que existan).
 *     Si ya hay un medio elegido (el del formulario o el recordado de antes), el código sale por ahí al abrir y se salta este paso.
 *  2. Escribir el código.
 *  3. Ver los datos completos (DNI, correo, teléfono) y confirmar.
 * Así, quien solo tenga el enlace no puede ver esos datos ni responder por el invitado.
 */
export function ModalConfirmarEnvio({ modo = 'enviar', canal: canalElegido, onCanal, asistencia, respuesta, codigo, verificacion, aviso, contacto, onVerificado, onConfirmar, onVolver }: {
  /**
   * 'enviar': verificar y luego confirmar el envío con sus datos a la vista.
   * Solo verificar (al verificar, el padre cierra el modal y sigue): 'ver' para mostrar sus datos,
   * 'reconfirmar' para volver a confirmar su asistencia después de haber dicho que no, 'reverificar' para reenviar
   * una respuesta cuyo permiso ya se usó o venció (401 con `pedir_otp`).
   */
  modo?: 'enviar' | 'ver' | 'reconfirmar' | 'reverificar'
  /** Medio ya elegido (en el formulario o antes): el código sale por ahí al abrir. Sin él, se pregunta. */
  canal?: Canal | null
  /** Avisa por dónde salió el código, para recordarlo la próxima vez. */
  onCanal?: (c: Canal) => void
  /** Aviso que se muestra arriba (p. ej. la advertencia del backend al pedir otro código). */
  aviso?: string
  /** A dónde se puede enviar el código (enmascarado), si el backend lo manda; si no, los de la invitación. */
  contacto?: { whatsapp?: string | null; correo?: string | null }
  asistencia: 'si' | 'no'
  /** Lo que se va a enviar (para mostrar el apellido materno y la edad que escribió). */
  respuesta: Record<string, FormDataEntryValue>
  codigo: string | null
  /** Verificación previa aún vigente (p. ej. si edita su respuesta): salta directo a los datos. */
  verificacion: Verificacion | null
  onVerificado: (v: Verificacion) => void
  onConfirmar: (token: string) => void
  onVolver: () => void
}) {
  const inv = useInvitado()
  const nombre = nombreInvitado(inv) || 'un invitado'
  const escrito = (campo: string) => String(respuesta[campo] ?? '').trim()
  const nombreCompleto = [inv.nombres, inv.apPaterno, escrito('ap_materno') || inv.apMaterno].filter(Boolean).join(' ')
  const edad = escrito('edad')
  const contactos = contacto ?? inv.contacto
  const canales = (['whatsapp', 'correo'] as const).filter((c) => contactos?.[c])
  const destino = (c: Canal) => (c === 'whatsapp' ? `+51 ${contactos?.whatsapp}` : contactos?.correo ?? '')

  /**
   * Medio ya elegido: el de la respuesta (lo que marcó en el formulario) o el recordado. El código va por ahí mismo,
   * sin volver a preguntar; si no hay ninguno, se pregunta.
   */
  const elegido = canales.find((c) => c === (escrito('canal_confirmacion') || canalElegido)) ?? null
  const [paso, setPaso] = useState<'canal' | 'codigo' | 'datos'>(() => (verificacion && verificacion.vence > Date.now() ? 'datos' : elegido ? 'codigo' : 'canal'))
  /** Al abrir ya está en el paso del código: falta pedirlo. */
  const [pedirAlAbrir] = useState(paso === 'codigo')
  /**
   * Con el medio ya elegido no se muestra el paso de elegirlo: "Volver" cierra el modal y el cambio de medio se hace
   * con el enlace "Recibirlo por…", que envía el código directo por el otro.
   */
  const [sinElegirCanal, setSinElegirCanal] = useState(pedirAlAbrir)
  const [canal, setCanal] = useState<Canal | null>(elegido ?? (canales.length === 1 ? canales[0] : null))
  const [otp, setOtp] = useState('')
  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [reenviarEn, setReenviarEn] = useState(0)
  /** Canal por el que salió el último código: la espera de 30 s es por invitación, sumando los dos canales. */
  const [ultimoCanal, setUltimoCanal] = useState<Canal | null>(null)

  // Cuenta regresiva para reenviar el código.
  useEffect(() => {
    if (reenviarEn <= 0) return
    const t = window.setTimeout(() => setReenviarEn((s) => s - 1), 1000)
    return () => window.clearTimeout(t)
  }, [reenviarEn])

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && onVolver()
    window.addEventListener('keydown', tecla)
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', tecla)
      document.body.style.overflow = overflow
    }
  }, [onVolver])

  const pedirCodigo = async (medio: Canal | null = canal) => {
    if (!codigo || !medio) return
    setCargando(true)
    setError(null)
    try {
      const r = await enviarOtp(codigo, medio)
      setCanal(medio)
      setOtp('')
      setReenviarEn(r.reenviar_en)
      setUltimoCanal(medio)
      onCanal?.(medio)
      setPaso('codigo')
    } catch (e) {
      const st = e instanceof ErrorApi ? e.status : 0
      const espera = st === 429 ? Number((e as ErrorApi).datos.reenviar_en) || 0 : 0
      const otro = canales.find((c) => c !== medio)
      if (espera) {
        // No salió un código nuevo: el vigente es el del último medio usado (si se cambió de medio, se vuelve a ese).
        const vigente = ultimoCanal ?? medio
        setCanal(vigente)
        setReenviarEn(espera)
        setError(vigente === medio
          ? `Ya te enviamos un código hace poco. Podrás pedir otro en ${espera} s.`
          : `Ya te enviamos un código a tu ${vigente === 'whatsapp' ? 'WhatsApp' : 'correo'} hace poco: úsalo, o pide otro en ${espera} s.`)
        setPaso('codigo')
      } else if (st === 502 && otro) {
        // Meta o Mailtrap no lo entregaron: se ofrece el otro medio.
        setCanal(otro)
        setSinElegirCanal(false)
        setPaso('canal')
        setError(`No pudimos enviar el código a tu ${medio === 'whatsapp' ? 'WhatsApp' : 'correo'}. Prueba por ${otro === 'whatsapp' ? 'WhatsApp' : 'correo'}.`)
      } else setError('No pudimos enviar el código. Inténtalo de nuevo en unos minutos.')
    } finally {
      setCargando(false)
    }
  }

  // Con el canal ya elegido en el formulario, el código sale al abrir el modal (una sola vez, aun con StrictMode).
  const pedidoInicial = useRef(false)
  useEffect(() => {
    if (pedidoInicial.current || !pedirAlAbrir) return
    pedidoInicial.current = true
    void pedirCodigo()
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const verificar = async (valor = otp) => {
    if (!codigo || !canal || !/^\d{6}$/.test(valor) || cargando) return
    setCargando(true)
    setError(null)
    try {
      const r = await verificarOtp(codigo, canal, valor)
      onVerificado({ ...r, canal, vence: Date.now() + r.expira_en * 1000 })
      if (modo === 'enviar') setPaso('datos')
    } catch (e) {
      const st = e instanceof ErrorApi ? e.status : 0
      const quedan = e instanceof ErrorApi ? Number(e.datos.intentos_restantes) : NaN
      setOtp('')
      if (st === 400) setError(quedan > 0 ? `Código incorrecto. Te ${quedan === 1 ? 'queda 1 intento' : `quedan ${quedan} intentos`}.` : 'Código incorrecto.')
      else if (st === 410) setError('El código venció o ya no es válido. Pide uno nuevo.')
      else if (st === 429) setError('Agotaste los intentos. Pide un código nuevo.')
      else setError('No pudimos verificar el código. Inténtalo de nuevo.')
    } finally {
      setCargando(false)
    }
  }

  const esquina = (transform: string, pos: string) => (
    <img loading="lazy" decoding="async" src={conf.esquinaDorada} alt="" aria-hidden="true" className={`pointer-events-none absolute size-9 ${pos}`} style={{ transform }} />
  )
  const avisoError = error && (
    <p id="otp-error" role="alert" className="m-0 mt-3 flex items-center justify-center gap-1.5 font-cormorant text-[15px] font-bold text-[#A3305F] italic">
      <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#C2577F" /><path d="M12 7v6.2M12 16.6v.2" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" /></svg>
      {error}
    </p>
  )
  const compromiso =
    asistencia === 'si' ? (
      <>Al confirmar, te comprometes a acompañar a {QUINCEANERA.nombre} el <b className="text-[#8E2A55]">{EVENTO.diaSemana.toLowerCase()} {EVENTO.dia} de {EVENTO.mes}</b> a
        las <b className="text-[#8E2A55]">{EVENTO.hora}</b> en <b className="text-[#8E2A55]">{EVENTO.lugar}</b>. La familia reservará tu lugar contando contigo.</>
    ) : (
      <>Registraremos que <b className="text-[#8E2A55]">no asistirás</b> a los XV años de {QUINCEANERA.nombre}.</>
    )
  /** Solo verificar ('ver', 'reconfirmar'): 2 pasos; enviar: 3 (el último, revisar y confirmar). */
  const pasos = ([...(sinElegirCanal ? [] : ['canal']), 'codigo', ...(modo === 'enviar' ? ['datos'] : [])] as const) as readonly ('canal' | 'codigo' | 'datos')[]

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(110,40,70,0.38)] p-4 backdrop-blur-[3px]" style={{ animation: 'fIn .25s ease both' }}
      onClick={(e) => e.target === e.currentTarget && onVolver()}>
      <div role="dialog" aria-modal="true" aria-labelledby="envio-titulo"
        className="max-h-[94dvh] w-full max-w-[500px] overflow-y-auto rounded-[8px] border-[1.5px] border-[#E7B7C7] text-center shadow-[0_22px_46px_rgba(110,40,70,0.32),inset_0_0_0_1px_rgba(255,255,255,0.8)]"
        style={{ background: 'linear-gradient(180deg, #FFFBF6, #FFF4F0)', animation: 'fPop .45s cubic-bezier(.2,.9,.3,1.2) both' }}>
        {/* Filete y esquinas van dentro de este contenedor (alto del contenido), no del que se desplaza:
            si no, al desplazarse quedaban a media altura y los botones parecían salirse de la tarjeta. */}
        <div className="relative px-10 pt-8 pb-7 max-sm:px-6 max-sm:pt-7 max-sm:pb-6">
        <div aria-hidden="true" className="pointer-events-none absolute inset-2 rounded-[4px] border border-[rgba(201,138,162,0.55)]" />
        {esquina('none', 'top-2.5 left-2.5')}
        {esquina('scaleX(-1)', 'top-2.5 right-2.5')}
        {esquina('scaleY(-1)', 'bottom-2.5 left-2.5')}
        {esquina('scale(-1,-1)', 'right-2.5 bottom-2.5')}

        <h3 id="envio-titulo" className="m-0 font-pinyon text-[38px] leading-[1.1] max-sm:text-[33px] font-normal text-[#8E2A55]">
          {paso === 'datos' ? (asistencia === 'si' ? '¿Confirmas tu asistencia?' : '¿Confirmas tu respuesta?') : 'Verifica que eres tú'}
        </h3>
        <img loading="lazy" decoding="async" src={img.divisor} alt="" aria-hidden="true" className="mx-auto mt-0.5 h-[24px] w-[170px]" />

        {/* Indicador de pasos */}
        {pasos.length > 1 && <ol aria-label={`Paso ${pasos.indexOf(paso) + 1} de ${pasos.length}`} className="mx-auto mt-2 mb-0 flex list-none items-center justify-center gap-2 p-0">
          {pasos.map((p, i) => (
            <li key={p} aria-hidden="true"
              className={`h-1.5 rounded-full transition-all ${paso === p ? 'w-8 bg-[#C2577F]' : pasos.indexOf(paso) > i ? 'w-4 bg-[#E2A9BC]' : 'w-4 bg-[#F1D6DF]'}`} />
          ))}
        </ol>}

        {aviso && paso !== 'datos' && (
          <p role="alert" className="mx-auto mt-3 mb-0 flex max-w-[400px] items-start justify-center gap-1.5 rounded-[6px] border border-[#E8C9A0] bg-[#FDF5E6] px-3 py-2 font-cormorant text-[15.5px] leading-snug font-semibold text-[#7A4B12]">
            <svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true" className="mt-0.5 flex-none"><path d="M12 3 2 21h20L12 3z" fill="#C8913A" /><path d="M12 10v5M12 17.6v.2" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" /></svg>
            {aviso}
          </p>
        )}
        {paso === 'canal' && (
          <>
            <p className="mx-auto mt-3 mb-0 max-w-[400px] font-cormorant text-[17px] leading-snug font-semibold text-[#5E2A3F]">
              {modo === 'ver' ? 'Para mostrarte tus datos' : modo === 'reconfirmar' ? 'Para confirmar tu asistencia' : modo === 'reverificar' ? 'Para enviar tu respuesta' : 'Para proteger tus datos'}, te enviaremos un <b className="text-[#8E2A55]">código de verificación</b>.
              {canales.length > 1 ? ' ¿Dónde prefieres recibirlo?' : canales.length === 1 ? ' Lo recibirás en:' : ''}
            </p>
            {canales.length > 0 ? (
              <div role="radiogroup" aria-label="Dónde recibir el código" className="mx-auto mt-4 flex max-w-[360px] flex-col gap-2.5">
                {canales.map((c) => (
                  <label key={c}
                    className={`flex cursor-pointer items-center gap-3 rounded-[4px] border px-4 py-2.5 text-left transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-[#C2577F] ${canal === c ? 'border-[#C2577F] bg-[#FFF4F6] shadow-[inset_0_0_0_1px_#C2577F]' : 'border-[#E2C6AF] bg-[#FFFDF7] hover:border-[#C98AA2]'}`}>
                    <input type="radio" name="otp_canal" value={c} checked={canal === c} onChange={() => setCanal(c)} className="sr-only" />
                    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" className="flex-none" fill="none" stroke="#B4446F" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">{ICONOS[c]}</svg>
                    <span className="min-w-0 flex-1">
                      <span className="block font-cormorant text-[15px] leading-tight text-[#8A5A6E] italic">{c === 'whatsapp' ? 'Por WhatsApp' : 'Por correo'}</span>
                      <span className="block truncate font-cormorant text-[18.5px] leading-tight font-bold text-[#4A2235]">{destino(c)}</span>
                    </span>
                    <span aria-hidden="true" className={`grid size-5 flex-none place-items-center rounded-full border-[1.5px] ${canal === c ? 'border-[#C2577F] bg-[#C2577F]' : 'border-[#D9A9BB] bg-white'}`}>
                      {canal === c && <span className="size-2 rounded-full bg-white" />}
                    </span>
                  </label>
                ))}
              </div>
            ) : (
              <div className="mx-auto mt-4 max-w-[400px] rounded-[8px] border border-dashed border-[#DDB0C1] bg-[rgba(246,232,238,0.55)] px-4 py-3">
                <p className="m-0 font-cormorant text-[15.5px] leading-snug font-semibold text-[#5E2A3F]">
                  Tu invitación no tiene un WhatsApp ni un correo para enviarte el código. Escríbenos y lo resolvemos.
                </p>
                <div className="mt-2">
                  <BotonSoporte href={enlaceSoporte(nombre, codigo, 'No puedo verificar mi invitación: no tiene WhatsApp ni correo registrados.')}>Escribir a soporte</BotonSoporte>
                </div>
              </div>
            )}
            {canales.length > 0 && (
              <p className="m-0 mt-3 font-cormorant text-[14px] text-[#8A5A6E] italic">
                ¿No reconoces {canales.length > 1 ? 'estos datos' : 'este dato'}?{' '}
                <a className="font-bold text-[#9E3561] underline" target="_blank" rel="noopener noreferrer"
                  href={enlaceSoporte(nombre, codigo, `Quiero corregir mis datos de contacto de la invitación a los XV años de ${QUINCEANERA.nombre}: `)}>Escríbenos</a>
              </p>
            )}
            {avisoError}
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button type="button" onClick={onVolver} className={BOTON_SECUNDARIO}>Volver</button>
              {canales.length > 0 && (
                <button type="button" onClick={() => void pedirCodigo()} disabled={!canal || cargando} className="xf-btn h-11! px-6! text-[12px]! disabled:opacity-60"><Brillo />
                  {cargando ? 'Enviando…' : 'Enviar código'}
                </button>
              )}
            </div>
          </>
        )}

        {paso === 'codigo' && canal && (
          <>
            <p className="mx-auto mt-3 mb-0 max-w-[400px] font-cormorant text-[17px] leading-snug font-semibold text-[#5E2A3F]">
              {ultimoCanal || reenviarEn > 0 ? `Escribe el código de ${LARGO_OTP} dígitos que enviamos a tu` : 'Te estamos enviando un código de verificación a tu'}{' '}
              {canal === 'whatsapp' ? 'WhatsApp' : 'correo'}{' '}
              <b className="whitespace-nowrap text-[#8E2A55]">{destino(canal)}</b>.
            </p>
            <div className="mt-4">
              <CasillasOtp valor={otp} invalido={!!error} describedBy={error ? 'otp-error' : undefined}
                onCambio={(v) => {
                  setOtp(v)
                  setError(null)
                  if (/^\d{6}$/.test(v)) void verificar(v)
                }} />
            </div>
            {API_SIMULADA && <p className="m-0 mt-2 font-cormorant text-[13px] text-[#B79AA7] italic">Modo de prueba: el código es {OTP_PRUEBA}</p>}
            {avisoError}
            <div className="mt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
              <button type="button" className={ENLACE} disabled={reenviarEn > 0 || cargando} onClick={() => void pedirCodigo()}>
                {reenviarEn > 0 ? `Reenviar código en ${reenviarEn} s` : 'Reenviar código'}
              </button>
              {canales.length > 1 && (
                // Envía el código directo por el otro medio (la espera de 30 s es por invitación: hasta entonces, deshabilitado).
                <button type="button" className={ENLACE} disabled={reenviarEn > 0 || cargando}
                  onClick={() => { setError(null); void pedirCodigo(canal === 'whatsapp' ? 'correo' : 'whatsapp') }}>
                  Recibirlo por {canal === 'whatsapp' ? 'correo' : 'WhatsApp'}
                </button>
              )}
            </div>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              {sinElegirCanal
                ? <button type="button" onClick={onVolver} className={BOTON_SECUNDARIO}>Volver</button>
                : <button type="button" onClick={() => { setPaso('canal'); setError(null) }} className={BOTON_SECUNDARIO}>Atrás</button>}
              <button type="button" onClick={() => void verificar()} disabled={!/^\d{6}$/.test(otp) || cargando} className="xf-btn h-11! px-6! text-[12px]! disabled:opacity-60"><Brillo />
                {cargando ? 'Verificando…' : 'Verificar'}
              </button>
            </div>
          </>
        )}

        {paso === 'datos' && verificacion && (
          <>
            <p className="mx-auto mt-3 mb-0 max-w-[400px] font-cormorant text-[17px] leading-snug font-semibold text-[#5E2A3F]">{compromiso}</p>
            <Ficha>
              {/* El nombre completo va centrado, como el destinatario de una tarjeta (en un renglón no cabe) */}
              {nombreCompleto && (
                <div className="mb-1 border-b border-[#EBD7C4] pb-2.5 text-center">
                  <dt className="sr-only">Nombre</dt>
                  <dd className="m-0 font-cormorant text-[21px] leading-tight font-bold text-[#4A2235]">{nombreCompleto}</dd>
                </div>
              )}
              {edad && <Renglon etiqueta="Edad" valor={`${edad} ${edad === '1' ? 'año' : 'años'}`} />}
              {verificacion.datos.tipo_doc && verificacion.datos.documento && <Renglon etiqueta={verificacion.datos.tipo_doc} valor={verificacion.datos.documento} />}
              {verificacion.datos.correo && <Renglon etiqueta="Correo" valor={verificacion.datos.correo} />}
              {verificacion.datos.telefono && (
                <Renglon etiqueta="Teléfono" valor={telefonoVisible(verificacion.datos.telefono)} />
              )}
              {(escrito('canal_confirmacion') === 'whatsapp' || escrito('canal_confirmacion') === 'correo') && (
                <Renglon etiqueta="Confirmación por" valor={escrito('canal_confirmacion') === 'whatsapp' ? 'WhatsApp' : 'Correo'} />
              )}
            </Ficha>
            <p className="mx-auto mt-4 mb-0 max-w-[380px] font-cormorant text-[15px] leading-snug text-[#7A5566] italic">
              ¿Algún dato no es correcto? Escríbenos al <span className="whitespace-nowrap not-italic">{SOPORTE.telefono}</span> y lo corregimos.
            </p>
            <a target="_blank" rel="noopener noreferrer" className="mt-1 inline-block font-cormorant text-[17px] font-bold text-[#B23A64] underline underline-offset-3 hover:text-[#8E2A55]"
              href={enlaceSoporte(nombre, codigo, `Quiero corregir un dato de mi invitación a los XV años de ${QUINCEANERA.nombre}: `)}>
              Corregir
            </a>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button type="button" onClick={onVolver} className={BOTON_SECUNDARIO}>Volver</button>
              <button type="button" onClick={() => onConfirmar(verificacion.token)} className="xf-btn h-11! px-6! text-[12px]!"><Brillo />
                <svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7.5-4.6-9.5-9.2C1.2 8.6 3.3 5 6.8 5c2.1 0 3.6 1.2 5.2 3 1.6-1.8 3.1-3 5.2-3 3.5 0 5.6 3.6 4.3 6.8C19.5 16.4 12 21 12 21z" fill="currentColor" /></svg>
                {asistencia === 'si' ? 'Sí, confirmo' : 'No podré asistir'}
              </button>
            </div>
          </>
        )}
        </div>
      </div>
    </div>,
    document.body,
  )
}

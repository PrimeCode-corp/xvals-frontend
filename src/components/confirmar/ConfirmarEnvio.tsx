import { useEffect, useRef, useState, type ClipboardEvent, type KeyboardEvent as KeyboardEventReact, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { API_SIMULADA, ErrorApi, OTP_PRUEBA, enviarOtp, esPlazoVencido, verificarOtp, type Canal, type VerificacionApi } from '../../api'
import { QUINCEANERA } from '../../datos'
import { BotonSoporte } from './BotonSoporte'
import { enlaceSoporte } from './soporte'
import { nombreInvitado } from '../../invitacion'
import { marcarPlazoVencido, useInvitado } from '../../store/invitado'
import { img } from '../hero/assets'
import { conf } from './assets'
import { Brillo } from '../hero/Decor'

/** Verificación vigente: el permiso para responder y los datos completos del invitado. */
export type Verificacion = VerificacionApi & { vence: number; /** Por dónde se verificó (y se envía la confirmación). */ canal: Canal }

const LARGO_OTP = 6

const otroCanal = (c: Canal): Canal => (c === 'whatsapp' ? 'correo' : 'whatsapp')
const nombreCanal = (c: Canal) => (c === 'whatsapp' ? 'WhatsApp' : 'correo')
/** Espera legible: segundos hasta un minuto; después, minutos (el tope por hora puede pedir varios). */
const tiempo = (s: number) => (s < 60 ? `${s} s` : `${Math.ceil(s / 60)} min`)

const ICONOS: Record<Canal, ReactNode> = {
  whatsapp: <path d="M4 20l1.3-4A8 8 0 1 1 8 18.7z" />,
  correo: <><rect x="3" y="5.5" width="18" height="13" rx="2" /><path d="M3.5 7l8.5 6 8.5-6" /></>,
}

const BOTON_SECUNDARIO =
  'h-11 cursor-pointer rounded-full border-[1.5px] border-[#E2B3C4] bg-white/80 px-6 font-cinzel text-[12px] font-bold tracking-[.12em] text-[#8E2A55] transition-colors hover:border-[#C2577F] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#C2577F]'
const ENLACE =
  'cursor-pointer border-0 bg-transparent p-0 font-cormorant text-[15px] font-bold text-[#9E3561] underline underline-offset-2 disabled:cursor-default disabled:text-[#B79AA7] disabled:no-underline'

/**
 * Dígitos recién escritos o pegados en una casilla, sin el que ya tenía (`previo`). `fin` es el cursor, que queda
 * justo después de lo insertado. Si lo insertado reemplazó al dígito anterior (estaba seleccionado), es todo el valor.
 */
function digitosInsertados(valor: string, fin: number, previo: string): string {
  const n = valor.length - previo.length
  const sinPrevio = previo && n > 0 && fin >= n && valor.slice(0, fin - n) + valor.slice(fin) === previo
  return (sinPrevio ? valor.slice(fin - n, fin) : valor).replace(/\D/g, '')
}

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
    <div className="mx-auto flex w-full max-w-[336px] justify-center gap-2 max-sm:gap-1.5" role="group" aria-label="Código de verificación">
      {digitos.map((d, i) => (
        <input key={i} ref={(el) => { refs.current[i] = el }} value={d.trim()} inputMode="numeric"
          autoComplete={i === 0 ? 'one-time-code' : 'off'} aria-label={`Dígito ${i + 1}`} aria-invalid={invalido || undefined} aria-describedby={describedBy}
          className="xf-input h-12! w-12! min-w-0 p-0! text-center text-[24px]! font-bold! max-sm:w-auto! max-sm:flex-1 max-sm:max-w-12"
          onKeyDown={tecla(i)} onPaste={pegar}
          onChange={(e) => {
            const { value, selectionStart } = e.currentTarget
            if (!/\d/.test(value)) {
              const arr = [...digitos]
              arr[i] = ' '
              onCambio(arr.join('').trimEnd())
              return
            }
            // Sin `maxLength`: el teclado de Android pega el código (el chip del portapapeles, tras "Copiar código" en la
            // notificación) como texto escrito, sin evento `paste`; con un tope de 2 llegaban solo los dos primeros dígitos.
            const nuevos = digitosInsertados(value, selectionStart ?? value.length, d.trim())
            if (!nuevos) return // escribió algo que no es un dígito: la casilla queda como estaba
            // El código entero (pegado o autocompletado) se reparte desde la primera casilla; lo demás, desde esta.
            poner(nuevos.length >= LARGO_OTP ? 0 : i, nuevos.slice(0, LARGO_OTP))
          }} />
      ))}
    </div>
  )
}

/**
 * Verificación por código antes de responder o de ver sus datos:
 *  1. Elegir dónde recibir el código (WhatsApp o correo, enmascarados; solo los que existan). Si ya hay un medio
 *     elegido (el del formulario o el recordado de antes), el código sale por ahí al abrir y se salta este paso.
 *  2. Escribir el código. Al verificarse, el padre cierra el modal y sigue: envía la respuesta sin otra confirmación
 *     y la tarjeta de la sección muestra sus datos completos (DNI, correo, teléfono).
 * Así, quien solo tenga el enlace no puede ver esos datos ni responder por el invitado.
 */
export function ModalConfirmarEnvio({ modo = 'enviar', canal: canalElegido, onCanal, respuesta, codigo, aviso, contacto, onVerificado, onVolver }: {
  /**
   * Para qué se verifica (cambia el texto): 'enviar' su respuesta del formulario o de "No podré asistir",
   * 'ver' para mostrar sus datos,
   * 'reconfirmar' para volver a confirmar su asistencia después de haber dicho que no, 'reverificar' para reenviar
   * una respuesta cuyo permiso ya se usó o venció (401 con `pedir_otp`), 'datos' para completar los datos que le
   * faltan (/i/<token>/datos).
   */
  modo?: 'enviar' | 'ver' | 'reconfirmar' | 'reverificar' | 'datos'
  /** Medio ya elegido (en el formulario o antes): el código sale por ahí al abrir. Sin él, se pregunta. */
  canal?: Canal | null
  /** Avisa por dónde salió el código, para recordarlo la próxima vez. */
  onCanal?: (c: Canal) => void
  /** Aviso que se muestra arriba (p. ej. la advertencia del backend al pedir otro código). */
  aviso?: string
  /** A dónde se puede enviar el código (enmascarado), si el backend lo manda; si no, los de la invitación. */
  contacto?: { whatsapp?: string | null; correo?: string | null }
  /** Lo que se va a enviar (de ahí sale el medio que eligió en el formulario). */
  respuesta: Record<string, FormDataEntryValue>
  codigo: string | null
  onVerificado: (v: Verificacion) => void
  onVolver: () => void
}) {
  const inv = useInvitado()
  const nombre = nombreInvitado(inv) || 'un invitado'
  const escrito = (campo: string) => String(respuesta[campo] ?? '').trim()
  const contactos = contacto ?? inv.contacto
  const canales = (['correo', 'whatsapp'] as const).filter((c) => contactos?.[c])
  const destino = (c: Canal) => (c === 'whatsapp' ? `+51 ${contactos?.whatsapp}` : contactos?.correo ?? '')

  /**
   * Medio ya elegido: el de la respuesta (lo que marcó en el formulario) o el recordado. El código va por ahí mismo,
   * sin volver a preguntar; si no hay ninguno, se pregunta.
   */
  const elegido = canales.find((c) => c === (escrito('canal_confirmacion') || canalElegido)) ?? null
  const [paso, setPaso] = useState<'canal' | 'codigo'>(elegido ? 'codigo' : 'canal')
  /** Al abrir ya está en el paso del código: falta pedirlo. */
  const [pedirAlAbrir] = useState(paso === 'codigo')
  /**
   * Con el medio ya elegido no se muestra el paso de elegirlo: "Volver" cierra el modal y el cambio de medio se hace
   * con el enlace "Recibirlo por…", que envía el código directo por el otro.
   */
  const [sinElegirCanal] = useState(pedirAlAbrir)
  const [canal, setCanal] = useState<Canal | null>(elegido ?? (canales.length === 1 ? canales[0] : null))
  const [otp, setOtp] = useState('')
  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  /**
   * Segundos que faltan para poder pedir otro código, por canal: la espera de 30 s es de cada canal (pedir por el otro
   * sale de inmediato). El tope de envíos por hora (o un backend anterior, sin `motivo`) bloquea los dos.
   */
  const [espera, setEspera] = useState<Record<Canal, number>>({ whatsapp: 0, correo: 0 })
  /** Canal por el que salió el último código: el único vigente (un código nuevo anula el anterior de cualquier canal). */
  const [ultimoCanal, setUltimoCanal] = useState<Canal | null>(null)
  /**
   * Medio por el que no se pudo enviar el código (502) estando en el paso del código: se queda en esa pantalla y,
   * debajo, ofrece enviarlo por el otro medio (en lugar de volver a la de elegir).
   */
  const [fallo, setFallo] = useState<Canal | null>(null)

  // Cuenta regresiva para pedir otro código (las dos a la vez).
  const esperando = espera.whatsapp > 0 || espera.correo > 0
  useEffect(() => {
    if (!esperando) return
    const t = window.setTimeout(() => setEspera((e) => ({ whatsapp: Math.max(0, e.whatsapp - 1), correo: Math.max(0, e.correo - 1) })), 1000)
    return () => window.clearTimeout(t)
  }, [esperando, espera])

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
      setEspera((e) => ({ ...e, [medio]: r.reenviar_en }))
      setUltimoCanal(medio)
      setFallo(null)
      onCanal?.(medio)
      setPaso('codigo')
    } catch (e) {
      if (esPlazoVencido(e)) {
        // Pasó la fecha límite (quien no respondió ya no recibe códigos): no es un error del envío. Se cierra el modal
        // y la página pasa al estado cerrado (sin respuesta: el aviso "Tu invitación expiró").
        marcarPlazoVencido(e.datos)
        onVolver()
        return
      }
      const st = e instanceof ErrorApi ? e.status : 0
      const segundos = st === 429 ? Number((e as ErrorApi).datos.reenviar_en) || 0 : 0
      const motivo = st === 429 ? (e as ErrorApi).datos.motivo : undefined
      const otro = canales.find((c) => c !== medio)
      setFallo(null)
      // El envío fallido cuenta para la espera de su canal (Django respondería 429 antes de 30 s); el otro queda libre.
      if (st === 502) setEspera((e) => ({ ...e, [medio]: Math.max(e[medio], 30) }))
      if (st === 502 && otro && paso === 'codigo') {
        // Meta o Mailtrap no lo entregaron: sin cambiar de pantalla, el aviso y el enlace al otro medio van debajo.
        setFallo(medio)
      } else if (segundos) {
        // No salió un código nuevo: el vigente es el del último envío exitoso (si se cambió de medio, se vuelve a ese).
        const vigente = ultimoCanal ?? medio
        const porCanal = motivo === 'espera_reenvio'
        // `espera_reenvio`: solo ese canal espera. `limite_envios` o sin `motivo` (backend anterior): los dos.
        setEspera((e) => (porCanal ? { ...e, [medio]: segundos } : { whatsapp: segundos, correo: segundos }))
        setCanal(vigente)
        if (motivo === 'limite_envios') {
          setError(ultimoCanal
            ? `Pediste varios códigos seguidos. Usa el último que te enviamos a tu ${nombreCanal(vigente)}, o pide otro en ${tiempo(segundos)}.`
            : `Pediste varios códigos seguidos. Usa el último que recibiste, o pide otro en ${tiempo(segundos)}.`)
        } else if (vigente === medio) {
          setError(`Ya te enviamos un código hace poco. Podrás pedir otro en ${tiempo(segundos)}.`)
        } else if (porCanal) {
          // Ese medio aún espera (p. ej. se pidió en otra pestaña), pero el vigente es el que salió aquí por el otro.
          setError(`Hace poco te enviamos un código a tu ${nombreCanal(medio)}; podrás pedir otro por ahí en ${tiempo(segundos)}. Usa el de tu ${nombreCanal(vigente)}.`)
        } else {
          setError(`Ya te enviamos un código a tu ${nombreCanal(vigente)} hace poco: úsalo, o pide otro en ${tiempo(segundos)}.`)
        }
        setPaso('codigo')
      } else if (st === 502 && otro) {
        // En el paso de elegir el medio: se queda ahí, con el otro medio ya elegido.
        setCanal(otro)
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
    setFallo(null)
    try {
      const r = await verificarOtp(codigo, canal, valor)
      onVerificado({ ...r, canal, vence: Date.now() + r.expira_en * 1000 })
    } catch (e) {
      const st = e instanceof ErrorApi ? e.status : 0
      const quedan = e instanceof ErrorApi ? Number(e.datos.intentos_restantes) : NaN
      setOtp('')
      // El 410 de verificar es "el código venció"; uno con `motivo: plazo_vencido` sería el cierre de respuestas.
      if (esPlazoVencido(e)) {
        marcarPlazoVencido(e.datos)
        onVolver()
        return
      }
      if (st === 400) setError(quedan > 0 ? `Código incorrecto. Te ${quedan === 1 ? 'queda 1 intento' : `quedan ${quedan} intentos`}.` : 'Código incorrecto.')
      else if (st === 410) setError('El código venció o ya no es válido. Pide uno nuevo.')
      else if (st === 429) setError('Agotaste los intentos. Pide un código nuevo.')
      else setError('No pudimos verificar el código. Inténtalo de nuevo.')
    } finally {
      setCargando(false)
    }
  }

  const esquina = (transform: string, pos: string) => (
    <img loading="lazy" decoding="async" src={conf.esquinaDorada} alt="" aria-hidden="true" className={`pointer-events-none absolute size-9 max-sm:size-7 ${pos}`} style={{ transform }} />
  )
  const avisoError = error && (
    <p id="otp-error" role="alert" className="m-0 mt-3 flex items-center justify-center gap-1.5 font-cormorant text-[15px] font-bold text-[#A3305F] italic">
      <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#C2577F" /><path d="M12 7v6.2M12 16.6v.2" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" /></svg>
      {error}
    </p>
  )
  /** Elegir el medio (si no se sabe) y escribir el código; con un solo paso no se muestra el indicador. */
  const pasos: readonly ('canal' | 'codigo')[] = sinElegirCanal ? ['codigo'] : ['canal', 'codigo']

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(110,40,70,0.38)] p-4 backdrop-blur-[3px] max-sm:p-2.5" style={{ animation: 'fIn .25s ease both' }}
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
          Verifica que eres tú
        </h3>
        <img loading="lazy" decoding="async" src={img.divisor} alt="" aria-hidden="true" className="mx-auto mt-0.5 h-[24px] w-[170px]" />

        {/* Indicador de pasos */}
        {pasos.length > 1 && <ol aria-label={`Paso ${pasos.indexOf(paso) + 1} de ${pasos.length}`} className="mx-auto mt-2 mb-0 flex list-none items-center justify-center gap-2 p-0">
          {pasos.map((p, i) => (
            <li key={p} aria-hidden="true"
              className={`h-1.5 rounded-full transition-all ${paso === p ? 'w-8 bg-[#C2577F]' : pasos.indexOf(paso) > i ? 'w-4 bg-[#E2A9BC]' : 'w-4 bg-[#F1D6DF]'}`} />
          ))}
        </ol>}

        {aviso && (
          <p role="alert" className="mx-auto mt-3 mb-0 flex max-w-[400px] items-start justify-center gap-1.5 rounded-[6px] border border-[#E8C9A0] bg-[#FDF5E6] px-3 py-2 font-cormorant text-[15.5px] leading-snug font-semibold text-[#7A4B12]">
            <svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true" className="mt-0.5 flex-none"><path d="M12 3 2 21h20L12 3z" fill="#C8913A" /><path d="M12 10v5M12 17.6v.2" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" /></svg>
            {aviso}
          </p>
        )}
        {paso === 'canal' && (
          <>
            <p className="mx-auto mt-3 mb-0 max-w-[400px] font-cormorant text-[17px] leading-snug font-semibold text-[#5E2A3F]">
              {modo === 'ver' ? 'Para mostrarte tus datos' : modo === 'reconfirmar' ? 'Para confirmar tu asistencia' : modo === 'reverificar' ? 'Para enviar tu respuesta' : modo === 'datos' ? 'Para completar tus datos' : 'Para proteger tus datos'}, te enviaremos un <b className="text-[#8E2A55]">código de verificación</b>.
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
            <div className="xf-botones mt-6 flex flex-wrap items-center justify-center gap-3">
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
              {/* La espera que deja un 502 (envío fallido) no significa que haya un código enviado por ese medio */}
              {ultimoCanal || (espera[canal] > 0 && fallo !== canal) ? `Escribe el código de ${LARGO_OTP} dígitos que enviamos a tu`
                : fallo ? 'Intentamos enviarte un código de verificación a tu' : 'Te estamos enviando un código de verificación a tu'}{' '}
              {canal === 'whatsapp' ? 'WhatsApp' : 'correo'}{' '}
              <b className="whitespace-nowrap text-[#8E2A55]">{destino(canal)}</b>.
            </p>
            <div className="mt-4">
              <CasillasOtp valor={otp} invalido={!!error} describedBy={error ? 'otp-error' : fallo ? 'otp-fallo' : undefined}
                onCambio={(v) => {
                  setOtp(v)
                  setError(null)
                  if (/^\d{6}$/.test(v)) void verificar(v)
                }} />
            </div>
            {API_SIMULADA && <p className="m-0 mt-2 font-cormorant text-[13px] text-[#B79AA7] italic">Modo de prueba: el código es {OTP_PRUEBA}</p>}
            {avisoError}
            {/* No se pudo enviar por un medio: el aviso y, al lado, el envío directo por el otro (sin cambiar de pantalla) */}
            {fallo && (
              <p id="otp-fallo" role="alert" className="m-0 mt-3 flex flex-wrap items-center justify-center gap-x-1.5 font-cormorant text-[15px] font-bold text-[#A3305F] italic">
                <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#C2577F" /><path d="M12 7v6.2M12 16.6v.2" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" /></svg>
                No pudimos enviar el código a tu {fallo === 'whatsapp' ? 'WhatsApp' : 'correo'}.
                {/* Solo lo frena la espera del otro medio (la del que falló no cuenta: cada canal tiene la suya) */}
                <button type="button" className={`${ENLACE} not-italic`} disabled={espera[otroCanal(fallo)] > 0 || cargando}
                  onClick={() => void pedirCodigo(otroCanal(fallo))}>
                  Enviar por {nombreCanal(otroCanal(fallo))}{espera[otroCanal(fallo)] > 0 && ` en ${tiempo(espera[otroCanal(fallo)])}`}
                </button>
              </p>
            )}
            <div className="mt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
              <button type="button" className={ENLACE} disabled={espera[canal] > 0 || cargando} onClick={() => void pedirCodigo()}>
                {/* Tras un envío fallido por este medio no hay nada que "reenviar": es reintentar */}
                {`${fallo === canal ? 'Reintentar' : 'Reenviar código'}${espera[canal] > 0 ? ` en ${tiempo(espera[canal])}` : ''}`}
              </button>
              {canales.length > 1 && !fallo && (
                // Envía el código directo por el otro medio: solo espera si ese medio tiene su propia espera (o el tope por hora).
                <button type="button" className={ENLACE} disabled={espera[otroCanal(canal)] > 0 || cargando}
                  onClick={() => { setError(null); void pedirCodigo(otroCanal(canal)) }}>
                  Recibirlo por {nombreCanal(otroCanal(canal))}{espera[otroCanal(canal)] > 0 && ` en ${tiempo(espera[otroCanal(canal)])}`}
                </button>
              )}
            </div>
            <div className="xf-botones mt-6 flex flex-wrap items-center justify-center gap-3">
              {sinElegirCanal
                ? <button type="button" onClick={onVolver} className={BOTON_SECUNDARIO}>Volver</button>
                : <button type="button" onClick={() => { setPaso('canal'); setError(null) }} className={BOTON_SECUNDARIO}>Atrás</button>}
              <button type="button" onClick={() => void verificar()} disabled={!/^\d{6}$/.test(otp) || cargando} className="xf-btn h-11! px-6! text-[12px]! disabled:opacity-60"><Brillo />
                {cargando ? 'Verificando…' : 'Verificar'}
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

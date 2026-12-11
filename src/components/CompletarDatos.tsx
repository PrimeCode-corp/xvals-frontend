import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ErrorApi, completarDatos, datosFaltantes, type DatoFaltante, type DatosCompletados } from '../api'
import { QUINCEANERA } from '../datos'
import { INVITADO_GENERICO, enlaceConfirmar, enlaceInvitacion } from '../invitacion'
import { marcarBloqueo, useCodigoInvitacion, useInvitado } from '../store/invitado'
import { img } from './hero/assets'
import { Brillo } from './hero/Decor'
import { conf } from './confirmar/assets'
import { REGLAS_DATOS, erroresDeApi, textoDeApi } from './confirmar/campos-datos'
import { CampoDato } from './confirmar/CampoDato'
import { canalInicial, canalesDe, guardarCanal } from './confirmar/canal'
import type { Verificacion } from './confirmar/ConfirmarEnvio'
import { precargarModales } from './confirmar/cargar-modales'
import { ModalConfirmarEnvio } from './confirmar/modales'
import { FloraQueCrece } from './vestimenta/FloraQueCrece'
import { Footer } from './footer/Footer'
import './confirmar/confirmar.css'

/*
 * Página para completar los datos que le faltan (`/i/<token>/datos`). El anfitrión puede volver obligatorio un dato
 * (DNI o un apellido; el correo y el celular no se piden aquí: los registra él en el panel) después de registrar a
 * sus invitados; el panel les envía este enlace
 * ("Pedir datos faltantes"), por correo o con la plantilla de la invitación de WhatsApp, así que la página se
 * explica sola. Pasos: verificar con el código (como al confirmar) → escribir lo que falta → POST …/datos/.
 * Exige los obligatorios vacíos (`datos_faltantes`) y, en el mismo formulario, acepta los opcionales vacíos
 * (`datos_opcionales`, marcados «(opcional)»: se envían solo si se llenan). Sin obligatorios pendientes no hay formulario.
 * Ese permiso no se consume: sirve igual para quien ya confirmó. Va en su propio chunk, sin entrada, hero ni música.
 */

/** Orden de los campos en el formulario (el mismo que en el de confirmación). */
const ORDEN: readonly DatoFaltante[] = ['nombres', 'ap_paterno', 'ap_materno', 'dni']

/** "tu apellido materno y tu DNI": lo que le falta, para el texto de la página. */
const NOMBRE_DATO: Record<DatoFaltante, string> = {
  dni: 'tu DNI',
  nombres: 'tu nombre',
  ap_paterno: 'tu apellido paterno',
  ap_materno: 'tu apellido materno',
}
const enumerar = (datos: readonly DatoFaltante[]) => {
  const n = datos.map((d) => NOMBRE_DATO[d])
  return n.length > 1 ? `${n.slice(0, -1).join(', ')} y ${n[n.length - 1]}` : n[0] ?? ''
}

const BOTON_SECUNDARIO =
  'inline-flex h-11 items-center rounded-full border-[1.5px] border-[#E2B3C4] bg-white/80 px-6 font-cinzel text-[12px] font-bold tracking-[.12em] text-[#8E2A55] no-underline transition-colors hover:border-[#C2577F] hover:text-[#8E2A55] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#C2577F]'

function Tarjeta() {
  const inv = useInvitado()
  const codigo = useCodigoInvitacion()
  /** Nombre que escribió aquí (sin nombre en la invitación): se usa en el "¡Listo!". */
  const [escrito, setEscrito] = useState<{ nombres?: string; ap_paterno?: string; ap_materno?: string }>({})
  /**
   * Lo que le falta: según la invitación y, tras verificar, según Django. Un obligatorio se pide siempre (Django manda:
   * si lo exige, Ajustes cambió); a los opcionales se les quitan los apellidos que el panel desactivó.
   */
  const ordenar = (lista: readonly DatoFaltante[]) => ORDEN.filter((d) => lista.includes(d))
  const filtrar = (lista: readonly DatoFaltante[]) =>
    ordenar(lista).filter((d) => !(d === 'ap_materno' && inv.sinApMaterno) && !(d === 'ap_paterno' && inv.sinApPaterno))
  const [faltan, setFaltan] = useState<DatoFaltante[]>(() => ordenar(inv.datosFaltantes ?? []))
  /** Opcionales vacíos (`datos_opcionales`): se ofrecen junto a los obligatorios, sin exigirlos. */
  const [opcionales, setOpcionales] = useState<DatoFaltante[]>(() => filtrar(inv.datosOpcionales ?? []))
  /** Campos del formulario, en orden: los obligatorios y los opcionales (un dato no está en ambas listas). */
  const campos = ORDEN.filter((d) => faltan.includes(d) || opcionales.includes(d))
  const [paso, setPaso] = useState<'inicio' | 'formulario' | 'listo'>('inicio')
  const [verificacion, setVerificacion] = useState<Verificacion | null>(null)
  /** Respondió que no asistirá: Django no le pide datos (`datos_faltantes` viene vacío), aunque abra un enlace antiguo. */
  const [noAsiste, setNoAsiste] = useState(inv.respuesta?.asistencia === 'no')
  /** Verificación abierta: al empezar, o porque el permiso venció al enviar (con el aviso de Django y lo escrito). */
  const [verificar, setVerificar] = useState<{ aviso?: string; contacto?: { whatsapp?: string | null; correo?: string | null }; pendiente?: DatosCompletados } | null>(null)
  const canales = canalesDe(inv.contacto)
  const [canal, setCanal] = useState(() => canalInicial(codigo, canales, inv.canalPreferido))
  const recordarCanal = (c: (typeof canales)[number]) => {
    setCanal(c)
    guardarCanal(codigo, c)
  }

  const [errores, setErrores] = useState<Record<string, string>>({})
  const [activo, setActivo] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [errorEnvio, setErrorEnvio] = useState<string | null>(null)
  const formulario = useRef<HTMLFormElement>(null)
  const titulo = useRef<HTMLHeadingElement>(null)

  useEffect(() => precargarModales(), [])
  // Al cambiar de paso el foco vuelve al título (lectores de pantalla y teclado no se quedan en un botón que ya no está).
  useEffect(() => { if (paso !== 'inicio') titulo.current?.focus() }, [paso])
  /** Campo con error de Django por enfocar cuando ya esté en pantalla (puede haber aparecido con ese mismo error). */
  const porEnfocar = useRef<DatoFaltante | null>(null)
  useEffect(() => {
    const campo = porEnfocar.current
    if (!campo) return
    porEnfocar.current = null
    formulario.current?.querySelector<HTMLElement>(`[name="${campo}"]`)?.focus()
  })

  const revisar = (campo: DatoFaltante, valor: string) => {
    // Opcional: vacío está bien; escrito, se valida.
    const error = !valor.trim() && !faltan.includes(campo) ? null : REGLAS_DATOS[campo](valor.trim())
    setErrores((antes) => {
      if ((antes[campo] ?? null) === error) return antes
      const nuevos = { ...antes }
      if (error) nuevos[campo] = error
      else delete nuevos[campo]
      return nuevos
    })
  }
  const validacion = (campo: DatoFaltante) => ({
    name: campo,
    'aria-invalid': errores[campo] ? true : undefined,
    'aria-describedby': errores[campo] ? `${campo}-aviso` : undefined,
    onFocus: () => setActivo(campo),
    onBlur: (e: { currentTarget: { value: string } }) => {
      revisar(campo, e.currentTarget.value)
      setActivo(null)
    },
    onChange: (e: { currentTarget: { value: string } }) => { if (errores[campo]) revisar(campo, e.currentTarget.value) },
  })

  const alVerificar = (v: Verificacion) => {
    setVerificacion(v)
    if (typeof v.bloqueada === 'boolean') marcarBloqueo(v.bloqueada)
    const pendiente = verificar?.pendiente
    setVerificar(null)
    // Django dice qué falta de verdad (pudo completarlo en otra pestaña o el anfitrión cargarlo); sin el campo, lo de antes.
    const ahora = v.datos_faltantes ? ordenar(datosFaltantes(v.datos_faltantes)) : faltan
    setFaltan(ahora)
    if (Array.isArray(v.datos_opcionales)) setOpcionales(filtrar(datosFaltantes(v.datos_opcionales)))
    if (v.respuesta) setNoAsiste(v.respuesta.asistencia === 'no')
    // Nada que completar (lo completó antes o ya no asiste): se queda en el aviso de "no falta nada", no en el "¡Listo!".
    if (!ahora.length) {
      setPaso('inicio')
      return
    }
    setPaso('formulario')
    if (pendiente) void guardar(pendiente, v.token)
  }

  const guardar = async (datos: DatosCompletados, token: string) => {
    if (!codigo) return
    setEnviando(true)
    setErrorEnvio(null)
    try {
      const r = await completarDatos(codigo, datos, token)
      setEscrito((antes) => ({ ...antes, nombres: datos.nombres ?? antes.nombres, ap_paterno: datos.ap_paterno ?? antes.ap_paterno, ap_materno: datos.ap_materno ?? antes.ap_materno }))
      const quedan = ordenar(datosFaltantes(r.datos_faltantes))
      setFaltan(quedan)
      if (Array.isArray(r.datos_opcionales)) setOpcionales(filtrar(datosFaltantes(r.datos_opcionales)))
      // Completó lo que faltaba: la invitación ya abre ("Ver la invitación" y "Confirmar asistencia" la cargan de nuevo).
      if (typeof r.bloqueada === 'boolean') marcarBloqueo(r.bloqueada)
      if (quedan.length) setErrorEnvio('Aún falta completar algún dato.')
      else setPaso('listo')
    } catch (e) {
      if (e instanceof ErrorApi && e.status === 401) {
        // Permiso vencido o ya usado: se pide otro código y, al verificarse, se reenvía lo mismo.
        setVerificacion(null)
        const aviso = [e.datos.advertencia, e.datos.error].find((t): t is string => typeof t === 'string' && !!t.trim())
        const contacto = e.datos.contacto && typeof e.datos.contacto === 'object'
          ? (e.datos.contacto as { whatsapp?: string | null; correo?: string | null })
          : undefined
        setVerificar({ aviso: aviso ?? 'Para guardar tus datos necesitamos verificar otra vez que eres tú.', contacto, pendiente: datos })
      } else if (e instanceof ErrorApi && e.status === 400) {
        const todos = erroresDeApi(e.datos)
        const errs = erroresDeApi(e.datos, ORDEN)
        const primero = ORDEN.find((d) => errs[d])
        if (primero) {
          // Un dato que Django exige y no estaba en el formulario (Ajustes cambió): aparece como obligatorio.
          setFaltan((antes) => ORDEN.filter((d) => antes.includes(d) || (errs[d] && !opcionales.includes(d))))
          setErrores(errs)
          setActivo(primero)
          porEnfocar.current = primero
        } else {
          // Nada que marcar en un campo: el texto de Django, no un "revisa los campos" sin campo marcado.
          setErrores({})
          setErrorEnvio(textoDeApi(e.datos, todos))
        }
      } else setErrorEnvio('No pudimos guardar tus datos. Revisa tu conexión e inténtalo de nuevo.')
    } finally {
      setEnviando(false)
    }
  }

  const enviar = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    const valores: DatosCompletados = {}
    const nuevos: Record<string, string> = {}
    for (const d of campos) {
      const v = String(form.get(d) ?? '').trim()
      // Opcional sin llenar: no se valida ni se envía.
      if (!v && !faltan.includes(d)) continue
      const error = REGLAS_DATOS[d](v)
      if (error) nuevos[d] = error
      else valores[d] = v
    }
    setErrores(nuevos)
    const primero = campos.find((d) => nuevos[d])
    if (primero) {
      setActivo(primero)
      e.currentTarget.querySelector<HTMLElement>(`[name="${primero}"]`)?.focus()
      return
    }
    if (verificacion && verificacion.vence > Date.now()) void guardar(valores, verificacion.token)
    else setVerificar({ pendiente: valores })
  }

  const esquina = (transform: string, pos: string) => (
    <img loading="lazy" decoding="async" src={conf.esquinaDorada} alt="" aria-hidden="true" className={`absolute size-[42px] max-sm:size-8 ${pos}`} style={{ transform }} />
  )
  const verInvitacion = <a href={enlaceInvitacion(codigo)} className="xf-btn h-11! px-6! text-[12px]! no-underline"><Brillo />Ver la invitación</a>
  const texto = 'mx-auto m-0 max-w-[420px] font-cormorant text-[18px] leading-snug font-semibold text-[#5E2A3F]'

  return (
    <div className="relative w-full max-w-[560px] rounded-[8px] border-[1.5px] border-[#E7B7C7] px-[42px] pt-[34px] pb-[30px] text-center shadow-[0_22px_46px_rgba(110,40,70,0.22),inset_0_0_0_1px_rgba(255,255,255,0.8)] max-sm:px-6 max-sm:pt-7"
      style={{ background: 'linear-gradient(180deg, rgba(255,251,246,.97), rgba(255,244,240,.95))', animation: 'vRise .8s ease both' }}>
      <div aria-hidden="true" className="pointer-events-none absolute inset-2 rounded-[4px] border border-[rgba(201,138,162,0.55)]" />
      {esquina('none', 'top-2.5 left-2.5')}
      {esquina('scaleX(-1)', 'top-2.5 right-2.5')}
      {esquina('scaleY(-1)', 'bottom-2.5 left-2.5')}
      {esquina('scale(-1,-1)', 'right-2.5 bottom-2.5')}
      <FloraQueCrece src={img.floraHeader} className="-top-[34px] -left-[30px] h-[70px] w-[214px] max-sm:-left-4 max-sm:w-[160px]" animacion="1.4s cubic-bezier(.3,.7,.2,1) .3s" />
      <FloraQueCrece src={img.floraHeader} className="-top-[34px] -right-[30px] h-[70px] w-[214px] max-sm:-right-4 max-sm:w-[160px]" espejo animacion="1.4s cubic-bezier(.3,.7,.2,1) .3s" />

      <p className="m-0 font-cinzel text-[11px] font-bold tracking-[.24em] text-[#B0874A] uppercase">XV años de {QUINCEANERA.nombre}</p>
      <h1 ref={titulo} tabIndex={-1} className="m-0 mt-1 font-pinyon text-[44px] leading-[1.05] font-normal text-[#8E2A55] outline-none max-sm:text-[38px]">
        {paso === 'listo' ? '¡Listo!' : !faltan.length ? (noAsiste ? 'No necesitas completar nada' : 'Tus datos están completos') : 'Completa tus datos'}
      </h1>
      <img src={img.divisor} alt="" aria-hidden="true" className="mx-auto mt-0.5 h-[26.6px] w-[190px]" />
      <p className="m-0 mt-2 font-cormorant text-[23px] leading-tight font-bold text-[#6B2440] italic">
        {[escrito.nombres ?? inv.nombres, escrito.ap_paterno ?? inv.apPaterno, escrito.ap_materno ?? inv.apMaterno].filter(Boolean).join(' ') || INVITADO_GENERICO}
      </p>

      {paso === 'listo' ? (
        <div role="status" className="mt-3 flex flex-col items-center gap-4" style={{ animation: 'fPop .6s ease both' }}>
          <p className={texto}>Gracias por completar tus datos. Ya quedaron registrados para los XV años de {QUINCEANERA.nombre}.</p>
          <div className="xf-botones flex flex-wrap items-center justify-center gap-3">
            {/* Si aún no respondió, lo natural es confirmar; si ya lo hizo, volver a la invitación. */}
            {!inv.respuesta && <a href={enlaceConfirmar(codigo)} className={BOTON_SECUNDARIO}>Confirmar asistencia</a>}
            {verInvitacion}
          </div>
        </div>
      ) : !faltan.length ? (
        <div className="mt-3 flex flex-col items-center gap-4">
          {noAsiste ? (
            // Respondió que no asistirá: no se le piden datos. Si cambia de opinión, confirma desde la invitación.
            <>
              <p className={texto}>Registramos que no podrás asistir, así que no necesitamos más datos. ¡Gracias por avisarnos!</p>
              {/* Pasada la fecha límite ya no puede cambiar su respuesta: no se le ofrece */}
              {!inv.respuestasCerradas && (
                <p className="m-0 max-w-[400px] font-cormorant text-[15.5px] leading-snug text-[#8A5A6E] italic">
                  Si cambias de opinión, puedes confirmar tu asistencia desde tu invitación.
                </p>
              )}
            </>
          ) : (
            <p className={texto}>No te falta ningún dato. ¡Gracias! Puedes volver a tu invitación.</p>
          )}
          <div className="xf-botones flex flex-wrap items-center justify-center gap-3">
            {noAsiste && !inv.respuestasCerradas && <a href={enlaceConfirmar(codigo)} className={BOTON_SECUNDARIO}>Confirmar asistencia</a>}
            {verInvitacion}
          </div>
        </div>
      ) : paso === 'inicio' ? (
        <div className="mt-3 flex flex-col items-center gap-4">
          <p className={texto}>
            Para tu registro en los XV años de {QUINCEANERA.nombre} necesitamos <b className="text-[#8E2A55]">{enumerar(faltan)}</b>.
          </p>
          <p className="m-0 max-w-[400px] font-cormorant text-[15.5px] leading-snug text-[#8A5A6E] italic">
            Primero te enviaremos un código para verificar que eres tú. Solo te tomará un minuto.
          </p>
          <button type="button" onClick={() => setVerificar({})} className="xf-btn h-11! px-7! text-[12px]!"><Brillo />Completar mis datos</button>
          <a href={enlaceInvitacion(codigo)} className="font-cormorant text-[15px] font-bold text-[#9E3561] underline underline-offset-2">Ver la invitación</a>
        </div>
      ) : (
        <form ref={formulario} onSubmit={enviar} noValidate aria-label="Completar mis datos" className="mt-4 text-left">
          <div className="xf-campos flex flex-col gap-3.5">
            {campos.map((d) => (
              <CampoDato key={d} campo={d} validacion={validacion(d)} aviso={activo === d ? errores[d] : undefined} requerido={faltan.includes(d)} />
            ))}
          </div>
          <div className="mt-6 text-center">
            <button type="submit" className="xf-btn" disabled={enviando}><Brillo />{enviando ? 'Guardando…' : 'Guardar mis datos'}</button>
            <p role="status" aria-live="polite" className="m-0 mt-2 min-h-[1.25em] font-cormorant text-[14px] leading-tight font-semibold text-[#A3305F] italic">
              {Object.keys(errores).length ? 'Revisa los campos marcados.' : errorEnvio}
            </p>
          </div>
        </form>
      )}

      {verificar && (
        <ModalConfirmarEnvio modo="datos" canal={canal} onCanal={recordarCanal} respuesta={{}} codigo={codigo}
          aviso={verificar.aviso} contacto={verificar.contacto} onVerificado={alVerificar} onVolver={() => setVerificar(null)} />
      )}
    </div>
  )
}

/** Vista `/i/<token>/datos`: la tarjeta para completar los datos y el pie. */
export default function CompletarDatos() {
  return (
    <>
      <main className="relative flex min-h-[var(--alto-pantalla)] items-center justify-center px-4 pt-16 pb-12 font-cormorant">
        <Tarjeta />
      </main>
      <Footer />
    </>
  )
}

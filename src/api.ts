/*
 * API de invitaciones (Django). Detalle completo en docs/API-DJANGO.md.
 *
 *   GET  /api/invitacion/<codigo>/                  → nombres + contactos enmascarados (sin datos sensibles) + si ya respondió
 *   POST /api/invitacion/<codigo>/otp/              → envía un código de verificación por WhatsApp o correo
 *   POST /api/invitacion/<codigo>/otp/verificar/    → valida el código: devuelve un permiso (token) y los datos completos
 *   POST /api/invitacion/<codigo>/datos/            → completa los datos obligatorios que le faltan (mismo permiso; no lo consume)
 *   POST /api/respuestas/                           → registra la respuesta (requiere el permiso: Authorization: Bearer <token>)
 *
 * Mientras VITE_API_URL no esté definida, se simulan las respuestas con datos de prueba:
 * solo el código de invitación CODIGO_PRUEBA es válido y el código de verificación es OTP_PRUEBA.
 */

import { API_SIMULADA, ErrorApi } from './config/entorno'

/** El cliente Axios se carga en la primera llamada real (no hace falta para mostrar la invitación). */
const cliente = () => import('./config/axios').then((m) => m.cliente)

export { API_SIMULADA, ErrorApi }

export type Canal = 'whatsapp' | 'correo'

/**
 * Datos obligatorios que el anfitrión pidió después de registrar al invitado y que aún le faltan (`datos_faltantes`).
 * El invitado los completa en el formulario de confirmación o en /i/<token>/datos.
 */
export type DatoFaltante = 'nombres' | 'dni' | 'ap_paterno' | 'ap_materno' | 'correo' | 'telefono'
export const DATOS_FALTANTES: readonly DatoFaltante[] = ['nombres', 'dni', 'ap_paterno', 'ap_materno', 'correo', 'telefono']
/** Solo los valores conocidos (un backend más nuevo podría mandar otros). Ausente (backend anterior) = ninguno. */
export const datosFaltantes = (lista: unknown): DatoFaltante[] =>
  Array.isArray(lista) ? DATOS_FALTANTES.filter((d) => lista.includes(d)) : []

/** Al abrir la invitación: solo nombres y a dónde se puede enviar el código (enmascarado). */
export type InvitacionApi = {
  codigo: string
  invitado: {
    /** null solo con `modo_formulario` (el anfitrión lo registró con su correo o celular y él escribe su nombre). */
    nombres: string | null
    /** null si falta o si el panel lo desactivó (`campos.ap_paterno: false`). */
    ap_paterno: string | null
    ap_materno: string | null
  }
  /** Destinos enmascarados; null si la invitación no tiene ese dato. */
  contacto: {
    whatsapp: string | null
    correo: string | null
  }
  /** Si ya respondió: qué respondió (sin más detalles; esos llegan tras verificar). null si aún no responde. */
  respuesta: { asistencia: 'si' | 'no'; registrada: string } | null
  /**
   * Ya confirmó alguna vez con sus datos (una respuesta "si" con edad); un "no" posterior no lo borra. Con `true`, un
   * "si" sin esos campos reutiliza los de su última confirmación (docs/RESPUESTA-PEDIDOS-INVITACION.md, puntos 1 y 2).
   * Ausente se trata como `false`.
   */
  datos_registrados?: boolean
  /**
   * Medio que eligió para que le escribamos: el último `canal_confirmacion` que envió o, si no hay, el canal con el
   * que verificó su última respuesta (docs/RESPUESTA-PEDIDOS-INVITACION.md, punto 5). Con él, el código sale por ahí
   * sin volver a preguntar, también en otro dispositivo. null = aún no responde (se pregunta).
   */
  canal_preferido?: Canal | null
  /**
   * Campos que el anfitrión activó en el panel. Con `ap_paterno: false` o `ap_materno: false` el formulario no pide
   * ese apellido (`invitado.ap_*` viene en null y Django no lo guarda). Con `alergias: false` o `mensaje: false` no se
   * muestra ni se envía ese campo (ni el mensaje del "no podré asistir"). Ausente (backend anterior) = activo.
   */
  campos?: { ap_paterno?: boolean; ap_materno?: boolean; alergias?: boolean; mensaje?: boolean }
  /**
   * Campos activos que además son obligatorios en el "si" con formulario (400 con `errores.alergias|mensaje` si van
   * vacíos). El "si" que reutiliza la confirmación anterior y el "no" no los exigen. Ausente = no obligatorios.
   */
  campos_obligatorios?: { alergias?: boolean; mensaje?: boolean }
  /** Datos obligatorios que le faltan (vea DatoFaltante). [] o ausente: no falta nada. [] si respondió "no". */
  datos_faltantes?: DatoFaltante[]
  /**
   * Lo que se le exigiría al confirmar "si": igual que `datos_faltantes`, salvo para quien respondió "no" (ahí
   * `datos_faltantes` viene [] y esta trae los obligatorios vacíos reales). Ausente (backend anterior) = `datos_faltantes`.
   */
  datos_faltantes_si_asiste?: DatoFaltante[]
  /**
   * El anfitrión lo registró solo con su correo o celular: el formulario pide únicamente lo que está en
   * `datos_faltantes` (nombres y apellidos incluidos; el materno activo se pide siempre, opcional si no está ahí). Ausente = false.
   */
  modo_formulario?: boolean
  /**
   * Invitación bloqueada por datos incompletos (aviso "Faltan datos" en el panel): no se abre la invitación ni la
   * confirmación, solo /i/<token>/datos. Ausente = no bloqueada. `/api/respuestas/` responde 409 `datos_incompletos`.
   */
  bloqueada?: boolean
  motivo_bloqueo?: 'datos_incompletos' | null
}

/** Detalle de la respuesta registrada (solo tras verificar). */
export type DetalleRespuesta = {
  asistencia: 'si' | 'no'
  edad: string | null
  alergias: string | null
  mensaje: string | null
}

/** Tras verificar el código: el permiso para responder y los datos completos para revisarlos. */
export type VerificacionApi = {
  token: string
  /** Segundos que dura el permiso. */
  expira_en: number
  datos: {
    /** null si el anfitrión no cargó el documento. */
    tipo_doc: 'DNI' | 'Carné ext.' | 'Pasaporte' | null
    documento: string | null
    correo: string | null
    /** Celular peruano: 9 dígitos sin +51. De otro país: E.164 (`+1…`). */
    telefono: string | null
  }
  /** La respuesta que ya registró (null si aún no responde). */
  respuesta: DetalleRespuesta | null
  /** Lo que aún le falta completar (como en el GET de la invitación). Ausente = nada. */
  datos_faltantes?: DatoFaltante[]
  /**
   * Invitación bloqueada por datos incompletos (aviso "Faltan datos" en el panel): no se abre la invitación ni la
   * confirmación, solo /i/<token>/datos. Ausente = no bloqueada. `/api/respuestas/` responde 409 `datos_incompletos`.
   */
  bloqueada?: boolean
  motivo_bloqueo?: 'datos_incompletos' | null
  /**
   * Lo que se le exigiría al confirmar "si": igual que `datos_faltantes`, salvo para quien respondió "no" (ahí
   * `datos_faltantes` viene [] y esta trae los obligatorios vacíos reales). Ausente (backend anterior) = `datos_faltantes`.
   */
  datos_faltantes_si_asiste?: DatoFaltante[]
}

/** Lo que se envía a `POST /api/invitacion/<codigo>/datos/`: solo los datos que le faltan. */
export type DatosCompletados = Partial<Record<DatoFaltante, string>>
/** 200 de `…/datos/`: qué se guardó, los datos completos actualizados y lo que aún falta (normalmente []). */
export type CompletarDatosApi = {
  completados: DatoFaltante[]
  /**
   * Invitación bloqueada por datos incompletos (aviso "Faltan datos" en el panel): no se abre la invitación ni la
   * confirmación, solo /i/<token>/datos. Ausente = no bloqueada. `/api/respuestas/` responde 409 `datos_incompletos`.
   */
  bloqueada?: boolean
  motivo_bloqueo?: 'datos_incompletos' | null
  datos: VerificacionApi['datos']
  respuesta: DetalleRespuesta | null
  datos_faltantes: DatoFaltante[]
  /**
   * Lo que se le exigiría al confirmar "si": igual que `datos_faltantes`, salvo para quien respondió "no" (ahí
   * `datos_faltantes` viene [] y esta trae los obligatorios vacíos reales). Ausente (backend anterior) = `datos_faltantes`.
   */
  datos_faltantes_si_asiste?: DatoFaltante[]
}

/** Lo que el formulario envía. Los datos de la invitación no se reenvían: Django los tiene por el código. */
export type RespuestaApi = {
  codigo: string | null
  asistencia: 'si' | 'no'
  /**
   * Solo los campos que el invitado completó o eligió (edad, ap_materno, alergias, mensaje, canal_confirmacion,
   * consentimiento, tutor_*…). `canal_confirmacion` ('whatsapp' | 'correo'): por dónde quiere recibir la confirmación
   * (pedido en docs/PEDIDO-BACKEND-CANAL-CONFIRMACION.md; sin él, Django usa el medio del código).
   */
  [campo: string]: string | null
}

/* ── Simulación (hasta tener el backend) ─────────────────────────────── */

/** Único código de invitación válido en la API simulada: http://localhost:5173/i/tuiacE6HW_A2 (o /?i=tuiacE6HW_A2) */
export const CODIGO_PRUEBA = 'tuiacE6HW_A2'
/** Código de verificación que "llega" en la API simulada. */
export const OTP_PRUEBA = '123456'

const esperar = (ms: number) => new Promise((r) => window.setTimeout(r, ms))

/** Datos de prueba (completos, como los tiene Django). */
const PRUEBA: { nombres: string | null; ap_paterno: string | null; ap_materno: string | null; tipo_doc: 'DNI'; documento: string; correo: string; telefono: string } = {
  nombres: 'Jhosep Marcelo',
  ap_paterno: 'Gómez',
  ap_materno: null,
  tipo_doc: 'DNI',
  documento: '74526016',
  correo: 'invitado@ejemplo.com',
  telefono: '965938082',
}

/** Enmascarado como lo haría Django: "in*******@ejemplo.com" y "*** *** 082". */
export const enmascararCorreo = (c: string) => {
  const [usuario, dominio] = c.split('@')
  return `${usuario.slice(0, 2)}${'*'.repeat(Math.max(3, usuario.length - 2))}@${dominio}`
}
export const enmascararCelular = (t: string) => `*** *** ${t.slice(-3)}`

/** Como Django: un solo código vigente por invitación (del canal por el que salió); 30 s entre envíos sumando canales. */
const sim = { intentos: 5, enviadoEn: 0, canal: null as Canal | null, anulado: false, permiso: false }

/** La API simulada recuerda la respuesta en este navegador (para probar lo que se ve al volver a abrir el enlace). */
const CLAVE_SIM = `xv-sim-respuesta-${CODIGO_PRUEBA}`
/** Datos de su última confirmación ("si"), como los guarda Django para reutilizarlos. */
const CLAVE_SIM_SI = `xv-sim-ultima-confirmacion-${CODIGO_PRUEBA}`
/** Su `canal_preferido`: el último `canal_confirmacion` que envió (una respuesta sin él no lo cambia). */
const CLAVE_SIM_CANAL = `xv-sim-canal-preferido-${CODIGO_PRUEBA}`
/** Datos que le faltaban y ya completó (vea `&faltan`), con su valor. */
const CLAVE_SIM_COMPLETADOS = `xv-sim-datos-completados-${CODIGO_PRUEBA}`
/** Modo debug (VITE_DEBUG=true en el .env): habilita herramientas de prueba como `&reiniciar`. */
export const DEBUG = import.meta.env.VITE_DEBUG === 'true'
// Debug: `&reiniciar` en el enlace borra la respuesta de prueba guardada en este navegador.
if (DEBUG && new URLSearchParams(window.location.search).has('reiniciar')) {
  localStorage.removeItem(CLAVE_SIM)
  localStorage.removeItem(CLAVE_SIM_SI)
  localStorage.removeItem(CLAVE_SIM_CANAL)
  localStorage.removeItem(CLAVE_SIM_COMPLETADOS)
}
/** Debug: `&sin-materno` en el enlace simula un panel con el apellido materno desactivado (`campos.ap_materno: false`). */
const SIM_SIN_MATERNO = DEBUG && new URLSearchParams(window.location.search).has('sin-materno')
/** Debug: `&sin-paterno`, lo mismo con el apellido paterno (`campos.ap_paterno: false`). */
const SIM_SIN_PATERNO = DEBUG && new URLSearchParams(window.location.search).has('sin-paterno')
/**
 * Modo del simulador: registro interno (`modo_formulario: false`, el anfitrión registra los datos y el formulario no
 * los pide) por defecto. Debug: `&registro-externo` (alias `&modo-formulario`) simula registro externo: registrado
 * solo con su celular, sin nombre ni apellidos, y le faltan nombres, apellidos, DNI y correo.
 */
const SIM_MODO_FORMULARIO = DEBUG && ['registro-externo', 'modo-formulario'].some((p) => new URLSearchParams(window.location.search).has(p))
/**
 * Debug: alergias y mensaje configurables. `&sin-alergias` / `&sin-mensaje` los desactivan (`campos.<campo>: false`);
 * `&alergias-obligatorio` / `&mensaje-obligatorio` los vuelven obligatorios (`campos_obligatorios.<campo>: true`).
 */
const SIM_PARAMS = new URLSearchParams(window.location.search)
const SIM_CAMPOS = { alergias: !(DEBUG && SIM_PARAMS.has('sin-alergias')), mensaje: !(DEBUG && SIM_PARAMS.has('sin-mensaje')) }
const SIM_OBLIGATORIOS = {
  alergias: DEBUG && SIM_PARAMS.has('alergias-obligatorio'),
  mensaje: DEBUG && SIM_PARAMS.has('mensaje-obligatorio'),
}
const leer = (clave: string): RespuestaApi | null => {
  try { return JSON.parse(localStorage.getItem(clave) ?? 'null') as RespuestaApi | null } catch { return null }
}
const respuestaGuardada = () => leer(CLAVE_SIM)
/**
 * Debug: `&faltan=dni,telefono` (cualquiera de dni, ap_paterno, ap_materno, correo, telefono) simula un invitado al que el
 * anfitrión le pidió esos datos después de registrarlo. Lo que complete se recuerda hasta `&reiniciar`.
 */
/**
 * Debug: `&bloqueada` simula una invitación bloqueada por datos incompletos mientras le falte algo (sin `&faltan`, le
 * falta el DNI): solo abre /datos y, al completarlos ahí, se desbloquea.
 */
const SIM_BLOQUEADA = DEBUG && new URLSearchParams(window.location.search).has('bloqueada')
const SIM_FALTAN = DEBUG
  ? datosFaltantes([
      ...(new URLSearchParams(window.location.search).get('faltan')?.split(',') ?? []),
      // Registro externo sin `&faltan`: recién registrado con su celular (le falta todo lo demás). Con `&faltan=…`
      // (incluso vacío) le falta exactamente eso.
      ...(SIM_MODO_FORMULARIO && !SIM_PARAMS.has('faltan') ? ['nombres', 'ap_paterno', 'ap_materno', 'dni', 'correo'] : []),
      ...(SIM_BLOQUEADA ? ['dni'] : []),
    ])
  : []
/** Bloqueada mientras Django la marque con datos faltantes. */
const simBloqueo = () => {
  const bloqueada = SIM_BLOQUEADA && simFaltantes().length > 0
  return { bloqueada, motivo_bloqueo: bloqueada ? ('datos_incompletos' as const) : null }
}
const simCompletados = (): DatosCompletados => {
  try { return JSON.parse(localStorage.getItem(CLAVE_SIM_COMPLETADOS) ?? '{}') as DatosCompletados } catch { return {} }
}
/**
 * Lo que aún le falta: lo pedido con `&faltan`, menos lo ya completado (el apellido materno, también si lo escribió al
 * responder). Es lo que se le exigiría al confirmar "si"; lo que Django informa está en `simFaltantes`.
 */
const simFaltantesReales = (): DatoFaltante[] => {
  const hechos = simCompletados()
  const materno = respuestaGuardada()?.ap_materno
  const paterno = respuestaGuardada()?.ap_paterno
  const nombres = respuestaGuardada()?.nombres
  return SIM_FALTAN.filter((d) => !hechos[d] && !(d === 'nombres' && nombres)
    && !(d === 'ap_materno' && (materno || SIM_SIN_MATERNO)) && !(d === 'ap_paterno' && (paterno || SIM_SIN_PATERNO)))
}
/** `datos_faltantes` como lo informa Django: vacío mientras su respuesta vigente es "no" (a quien no asiste no se le exige nada). */
const simFaltantes = (): DatoFaltante[] => (respuestaGuardada()?.asistencia === 'no' ? [] : simFaltantesReales())
/** Datos de prueba sin los que le faltan, con los que ya completó. */
const simDatos = () => {
  const hechos = simCompletados()
  const falta = (d: DatoFaltante) => SIM_FALTAN.includes(d) && !hechos[d]
  return {
    nombres: falta('nombres') ? null : hechos.nombres ?? PRUEBA.nombres,
    ap_paterno: falta('ap_paterno') ? null : hechos.ap_paterno ?? PRUEBA.ap_paterno,
    ap_materno: falta('ap_materno') ? null : hechos.ap_materno ?? PRUEBA.ap_materno,
    tipo_doc: falta('dni') ? null : PRUEBA.tipo_doc,
    documento: falta('dni') ? null : hechos.dni ?? PRUEBA.documento,
    correo: falta('correo') ? null : hechos.correo ?? PRUEBA.correo,
    telefono: falta('telefono') ? null : hechos.telefono ?? PRUEBA.telefono,
  }
}
/** Debug: `&contacto=whatsapp|correo|ninguno` limita los contactos que muestra (chips del canal de confirmación). */
const SIM_CONTACTO = DEBUG ? SIM_PARAMS.get('contacto') : null
const simContacto = () => {
  const d = simDatos()
  const ver = (c: string) => !SIM_CONTACTO || SIM_CONTACTO === c
  return {
    whatsapp: d.telefono && ver('whatsapp') ? enmascararCelular(d.telefono) : null,
    correo: d.correo && ver('correo') ? enmascararCorreo(d.correo) : null,
  }
}
const simDatosVerificados = (): VerificacionApi['datos'] => {
  const { tipo_doc, documento, correo, telefono } = simDatos()
  return { tipo_doc, documento, correo, telefono }
}
const simDetalle = (g: RespuestaApi | null): DetalleRespuesta | null =>
  g ? { asistencia: g.asistencia, edad: g.edad ?? null, alergias: g.alergias ?? null, mensaje: g.mensaje ?? null } : null
/** Valida como Django los datos que faltan; devuelve los errores por campo (vacío si todo está bien). */
const simValidarDatos = (cuerpo: Record<string, unknown>, faltan: DatoFaltante[]) => {
  const errores: Record<string, string[]> = {}
  for (const d of faltan) {
    const v = String(cuerpo[d] ?? '').trim()
    if (d === 'dni' && !/^\d{8}$/.test(v)) errores.dni = [v ? 'El DNI tiene 8 dígitos.' : 'Ingresa tu DNI.']
    if (d === 'correo' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) errores.correo = [v ? 'Ingresa un correo válido.' : 'Ingresa tu correo.']
    if (d === 'telefono' && !/^(\+?51)?9\d{8}$/.test(v.replace(/[\s-]/g, ''))) errores.telefono = [v ? 'Ingresa un celular válido.' : 'Ingresa tu celular.']
    if (d === 'ap_materno' && !/^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ' -]{2,40}$/.test(v)) errores.ap_materno = [v ? 'Usa solo letras (2 a 40).' : 'Ingresa tu apellido materno.']
    if (d === 'nombres' && !/^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ' -]{2,60}$/.test(v)) errores.nombres = [v ? 'Usa solo letras (2 a 60).' : 'Ingresa tu nombre.']
    if (d === 'ap_paterno' && !/^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ' -]{2,40}$/.test(v)) errores.ap_paterno = [v ? 'Usa solo letras (2 a 40).' : 'Ingresa tu apellido paterno.']
  }
  return errores
}
/** Guarda los datos que faltaban (el celular, como Django, sin +51). Devuelve los que quedaron completos. */
const simGuardarDatos = (cuerpo: Record<string, unknown>, faltan: DatoFaltante[]) => {
  const hechos = simCompletados()
  for (const d of faltan) {
    const v = String(cuerpo[d] ?? '').trim()
    if (v) hechos[d] = d === 'telefono' ? v.replace(/[\s-]/g, '').replace(/^\+?51/, '') : v
  }
  localStorage.setItem(CLAVE_SIM_COMPLETADOS, JSON.stringify(hechos))
  return faltan.filter((d) => hechos[d])
}

async function simular<T>(metodo: string, ruta: string, cuerpo?: unknown): Promise<T> {
  await esperar(500)
  console.info(`[API simulada] ${metodo} ${ruta}`, cuerpo ?? '')
  const [, , , codigo, paso, accion] = ruta.split('/')
  if (ruta.startsWith('/api/invitacion/') && codigo !== CODIGO_PRUEBA) throw new ErrorApi(404)

  const guardada = respuestaGuardada()
  if (metodo === 'GET') {
    return {
      codigo,
      invitado: {
        nombres: simDatos().nombres ?? guardada?.nombres ?? null,
        ap_paterno: SIM_SIN_PATERNO ? null : simDatos().ap_paterno ?? guardada?.ap_paterno ?? null,
        ap_materno: SIM_SIN_MATERNO ? null : simDatos().ap_materno ?? guardada?.ap_materno ?? null,
      },
      campos: { ap_paterno: !SIM_SIN_PATERNO, ap_materno: !SIM_SIN_MATERNO, ...SIM_CAMPOS },
      modo_formulario: SIM_MODO_FORMULARIO,
      campos_obligatorios: SIM_OBLIGATORIOS,
      datos_faltantes_si_asiste: simFaltantesReales(),
      ...simBloqueo(),
      contacto: simContacto(),
      datos_faltantes: simFaltantes(),
      respuesta: guardada ? { asistencia: guardada.asistencia, registrada: String(guardada.registrada ?? '') } : null,
      datos_registrados: !!leer(CLAVE_SIM_SI),
      // Sin preferencia guardada, el canal con el que verificó su última respuesta.
      canal_preferido: guardada ? ((localStorage.getItem(CLAVE_SIM_CANAL) as Canal | null) ?? guardada.verificado_por ?? null) : null,
    } as T
  }
  if (paso === 'otp' && !accion) {
    const espera = 30 - Math.floor((Date.now() - sim.enviadoEn) / 1000)
    if (sim.enviadoEn && espera > 0) throw new ErrorApi(429, { reenviar_en: espera })
    sim.enviadoEn = Date.now()
    sim.intentos = 5
    sim.anulado = false
    sim.canal = (cuerpo as { canal: Canal }).canal
    return { reenviar_en: 30, expira_en: 300 } as T
  }
  if (paso === 'otp' && accion === 'verificar') {
    const { otp, canal } = cuerpo as { otp: string; canal: Canal }
    // Sin código activo para ese canal, ya usado o anulado tras 5 fallos → 410.
    if (sim.anulado || !sim.canal || canal !== sim.canal) throw new ErrorApi(410, { error: 'El código venció o ya no es válido.' })
    if (otp !== OTP_PRUEBA) {
      sim.intentos--
      if (sim.intentos <= 0) {
        sim.anulado = true
        throw new ErrorApi(429, { intentos_restantes: 0 })
      }
      throw new ErrorApi(400, { intentos_restantes: sim.intentos })
    }
    sim.anulado = true // un código verificado ya no sirve otra vez
    sim.permiso = true
    return {
      token: 'token-de-prueba',
      expira_en: 1800,
      datos: simDatosVerificados(),
      respuesta: simDetalle(guardada),
      datos_faltantes: simFaltantes(),
      datos_faltantes_si_asiste: simFaltantesReales(),
      ...simBloqueo(),
    } as T
  }
  // POST /api/invitacion/<codigo>/datos/: mismo permiso que /respuestas/, pero no lo consume.
  if (paso === 'datos') {
    if (!sim.permiso) {
      throw new ErrorApi(401, { pedir_otp: true, advertencia: 'Para completar tus datos necesitamos verificar otra vez que eres tú.', contacto: simContacto() })
    }
    const datos = cuerpo as Record<string, unknown>
    let completados: DatoFaltante[]
    if (guardada?.asistencia === 'no') {
      // Quien no asiste: no se le exige nada (nunca 400). Guarda los datos válidos de campos vacíos; lo inválido se ignora.
      const validos = simFaltantesReales().filter((d) => datos[d] && !Object.keys(simValidarDatos(datos, [d])).length)
      completados = validos.length ? simGuardarDatos(datos, validos) : []
    } else {
      const faltan = simFaltantes()
      const errores = simValidarDatos(datos, faltan)
      if (Object.keys(errores).length) throw new ErrorApi(400, { error: 'Revisa los datos marcados.', errores })
      completados = simGuardarDatos(datos, faltan)
    }
    return { completados, datos: simDatosVerificados(), respuesta: simDetalle(guardada), datos_faltantes: simFaltantes(), datos_faltantes_si_asiste: simFaltantesReales(), ...simBloqueo() } as T
  }
  // POST /api/respuestas/
  // El permiso del código sirve para una sola respuesta: para cambiarla hay que verificar otra vez.
  if (!sim.permiso) {
    throw new ErrorApi(401, {
      pedir_otp: true,
      advertencia: 'Para cambiar tu respuesta necesitamos verificar otra vez que eres tú.',
      contacto: simContacto(),
    })
  }
  // Bloqueada por datos incompletos: 409 sin consumir el permiso (se completan en /datos/).
  if (simBloqueo().bloqueada) {
    throw new ErrorApi(409, { motivo: 'datos_incompletos', error: 'Completa tus datos antes de responder.', datos_faltantes: simFaltantes() })
  }
  let nueva = cuerpo as RespuestaApi
  // Campos que el panel desactivó: Django los ignora si llegan.
  for (const c of ['alergias', 'mensaje'] as const) if (!SIM_CAMPOS[c] && c in nueva) {
    const { [c]: _, ...resto } = nueva
    nueva = resto as RespuestaApi
  }
  // DNI, correo y celular que le faltan: obligatorios en el "si" con formulario (con edad); en el "no" y en el "si"
  // rápido se aceptan sin exigirlos. El apellido materno sigue su regla de siempre (lo pide el formulario).
  // Registro externo: se exige todo lo que falta (aunque su respuesta vigente sea "no"; ahí `datos_faltantes` viene
  // vacío). Registro interno: no se exige ningún dato de registro en /respuestas/ (se completan en /datos/).
  const faltanAhora = SIM_MODO_FORMULARIO ? simFaltantesReales() : []
  if (nueva.asistencia === 'si' && nueva.edad) {
    const errores = simValidarDatos(nueva, faltanAhora)
    // Alergias y mensaje obligatorios (activos): solo en el "si" con formulario.
    if (SIM_CAMPOS.alergias && SIM_OBLIGATORIOS.alergias && !String(nueva.alergias ?? '').trim()) errores.alergias = ['Indica tus alergias o restricciones alimentarias (si no tienes, escribe «Ninguna»).']
    if (!errores.alergias && SIM_CAMPOS.mensaje && SIM_OBLIGATORIOS.mensaje && !String(nueva.mensaje ?? '').trim()) errores.mensaje = ['Escribe unas palabras para la quinceañera.']
    if (Object.keys(errores).length) throw new ErrorApi(400, { error: 'Revisa los datos del formulario.', errores })
  }
  const validos = faltanAhora.filter((d) => nueva[d] && !Object.keys(simValidarDatos(nueva, [d])).length)
  if (validos.length) simGuardarDatos(nueva, validos)
  if (nueva.asistencia === 'si') {
    if (guardada?.asistencia === 'si') throw new ErrorApi(409, { error: 'Tu asistencia ya está confirmada.' })
    // Un "si" sin edad reutiliza los datos de su última confirmación (lo que se pidió a Django).
    const anterior = leer(CLAVE_SIM_SI)
    if (!nueva.edad) {
      if (!anterior) throw new ErrorApi(400, { edad: ['Ingresa una edad entre 1 y 120.'] })
      // El canal no se hereda de esa confirmación: sigue la regla de abajo (elegido → preferido → código).
      const { canal_confirmacion: _, ...datosAnteriores } = anterior
      nueva = { ...datosAnteriores, ...nueva }
    }
    localStorage.setItem(CLAVE_SIM_SI, JSON.stringify(nueva))
  }
  // Conserva el apellido materno ya escrito si la nueva respuesta no lo trae (p. ej. al cambiar a "no asistiré").
  localStorage.setItem(CLAVE_SIM, JSON.stringify({ nombres: guardada?.nombres, ap_paterno: guardada?.ap_paterno, ap_materno: guardada?.ap_materno, ...nueva, verificado_por: sim.canal, registrada: new Date().toISOString() }))
  sim.permiso = false
  // Debug: con `xv-sim-sin-otp-vigente` en localStorage no avisa (para probar el camino del 401 con pedir_otp).
  // Confirmación por el medio elegido (queda como preferido); si no eligió, por el preferido y si no, por el del código.
  const elegido = nueva.canal_confirmacion === 'whatsapp' || nueva.canal_confirmacion === 'correo' ? nueva.canal_confirmacion : null
  if (elegido) localStorage.setItem(CLAVE_SIM_CANAL, elegido)
  const canal = elegido ?? (localStorage.getItem(CLAVE_SIM_CANAL) as Canal | null) ?? sim.canal
  const confirmacion = canal ? { canal, enviada: true } : null
  return (localStorage.getItem('xv-sim-sin-otp-vigente') ? { success: true, confirmacion } : { success: true, otp_vigente: false, confirmacion }) as T
}

/* ── Llamadas ────────────────────────────────────────────────────────── */

async function llamar<T>(metodo: 'GET' | 'POST', ruta: string, cuerpo?: unknown, token?: string): Promise<T> {
  if (API_SIMULADA) return simular<T>(metodo, ruta, cuerpo)
  const r = await (await cliente()).request<T>({
    method: metodo,
    url: ruta,
    data: cuerpo,
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  })
  return r.data
}

const ruta = (codigo: string) => `/api/invitacion/${encodeURIComponent(codigo)}`

declare global {
  interface Window {
    /** `GET /api/invitacion/<codigo>/` adelantado por el script de index.html, mientras bajaba este JS. */
    __xvInvitacion?: { codigo: string; respuesta: Promise<{ status: number; datos: unknown }> }
  }
}

/**
 * Datos de la invitación. La primera vez usa la petición que index.html ya lanzó al abrir la página
 * (mismo endpoint, mismas cabeceras): si respondió, se trata igual que una respuesta de Axios; si no
 * llegó (red, CORS, tiempo agotado), se pide de nuevo con el cliente normal.
 */
export async function obtenerInvitacion(codigo: string): Promise<InvitacionApi> {
  const temprana = window.__xvInvitacion
  window.__xvInvitacion = undefined
  if (!API_SIMULADA && temprana?.codigo === codigo) {
    const r = await temprana.respuesta.catch(() => null)
    if (r) {
      if (r.status >= 200 && r.status < 300) return r.datos as InvitacionApi
      throw new ErrorApi(r.status, r.datos && typeof r.datos === 'object' ? (r.datos as Record<string, unknown>) : {})
    }
  }
  return llamar<InvitacionApi>('GET', `${ruta(codigo)}/`)
}

/** Envía (o reenvía) el código de verificación. 429 con `reenviar_en` si se pidió hace muy poco. */
export const enviarOtp = (codigo: string, canal: Canal) =>
  llamar<{ reenviar_en: number; expira_en: number }>('POST', `${ruta(codigo)}/otp/`, { canal })

/** 400 con `intentos_restantes` si el código es incorrecto; 410 si venció; 429 si se agotaron los intentos. */
export const verificarOtp = (codigo: string, canal: Canal, otp: string) =>
  llamar<VerificacionApi>('POST', `${ruta(codigo)}/otp/verificar/`, { canal, otp })

/**
 * `otp_vigente: false` en la respuesta: el permiso ya se usó y un cambio de respuesta pide otro código.
 * 401 si el permiso falta, venció o ya se usó; trae `pedir_otp: true`, un aviso (`advertencia`, o `error`) y `contacto`
 * (a dónde se puede enviar el código, enmascarado).
 */
/** Por dónde salió la confirmación al invitado (`enviada: false` si no se pudo enviar). Pedido a Django. */
export type ConfirmacionEnviada = { canal: Canal; enviada: boolean }

/**
 * Completa los datos que le faltan (solo los de `datos_faltantes`; Django ignora el resto y nunca sobrescribe lo que
 * registró el anfitrión). Usa el permiso del código sin consumirlo. 400 con `errores` por campo; 401 como /respuestas/.
 */
export const completarDatos = (codigo: string, datos: DatosCompletados, token: string) =>
  llamar<CompletarDatosApi>('POST', `${ruta(codigo)}/datos/`, datos, token)

export const enviarRespuesta = (respuesta: RespuestaApi, token: string) =>
  llamar<{ success?: boolean; otp_vigente?: boolean; confirmacion?: ConfirmacionEnviada | null }>('POST', '/api/respuestas/', respuesta, token)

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
import { textoFechaLimite } from './fecha-limite'

/** El cliente Axios se carga en la primera llamada real (no hace falta para mostrar la invitación). */
const cliente = () => import('./config/axios').then((m) => m.cliente)

export { API_SIMULADA, ErrorApi }

export type Canal = 'whatsapp' | 'correo'

/**
 * Datos obligatorios que el anfitrión pidió después de registrar al invitado y que aún le faltan (`datos_faltantes`).
 * El invitado los completa en el formulario de confirmación o en /i/<token>/datos.
 *
 * El correo y el celular no están: son datos de contacto que registra el anfitrión en el panel. Al invitado no se le
 * piden ni se envían, aunque Django los liste como faltantes u opcionales (`datosFaltantes` los descarta).
 */
export type DatoFaltante = 'nombres' | 'dni' | 'ap_paterno' | 'ap_materno'
export const DATOS_FALTANTES: readonly DatoFaltante[] = ['nombres', 'dni', 'ap_paterno', 'ap_materno']
/** Datos de contacto: nunca van en lo que envía el invitado (ni en /respuestas/ ni en /datos/). */
export const DATOS_CONTACTO: readonly string[] = ['correo', 'telefono']
/** Solo los valores conocidos (un backend podría mandar otros, o el correo y el celular). Ausente (backend anterior) = ninguno. */
export const datosFaltantes = (lista: unknown): DatoFaltante[] =>
  Array.isArray(lista) ? DATOS_FALTANTES.filter((d) => lista.includes(d)) : []

/** Al abrir la invitación: solo nombres y a dónde se puede enviar el código (enmascarado). */
export type InvitacionApi = {
  codigo: string
  invitado: {
    /** null si el anfitrión no lo registró (p. ej. solo con su celular): lo escribe en el formulario. */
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
  /**
   * Datos obligatorios que le faltan (vea DatoFaltante). [] o ausente: no falta nada. [] si respondió "no". Estas
   * listas llegan sin revisar (podrían traer `correo` o `telefono`): léalas siempre con `datosFaltantes()`.
   */
  datos_faltantes?: DatoFaltante[]
  /**
   * Lo que se le exigiría al confirmar "si": igual que `datos_faltantes`, salvo para quien respondió "no" (ahí
   * `datos_faltantes` viene [] y esta trae los obligatorios vacíos reales). Ausente (backend anterior) = `datos_faltantes`.
   */
  datos_faltantes_si_asiste?: DatoFaltante[]
  /**
   * Datos activos en Ajustes, no obligatorios y vacíos (de ap_materno, dni): el formulario del "sí"
   * los ofrece como opcionales y los envía solo si se llenan. Ausente = []. (`modo_formulario` ya no se lee: no hay
   * modos; el formulario pide lo vacío: `datos_faltantes_si_asiste` obligatorio, esta lista opcional.)
   */
  datos_opcionales?: DatoFaltante[]
  /**
   * Invitación bloqueada por datos incompletos (aviso "Faltan datos" en el panel): no se abre la invitación ni la
   * confirmación, solo /i/<token>/datos. Ausente = no bloqueada. `/api/respuestas/` responde 409 `datos_incompletos`.
   */
  bloqueada?: boolean
  motivo_bloqueo?: 'datos_incompletos' | null
  /**
   * Fecha límite para responder, configurada en el panel: ISO 8601 con el desfase de la zona del evento
   * ("2026-12-20T18:00:00-05:00"), o null sin límite. Se muestra tal como viene escrita (vea fecha-limite.ts).
   * Ausente (backend anterior) = sin límite.
   */
  fecha_limite_respuesta?: string | null
  /**
   * El servidor ya cerró las respuestas públicas (pasó la fecha límite): ni "si" ni "no". Lo calcula Django; no se
   * deduce del reloj del teléfono. Quien no respondió ve "Tu invitación expiró"; quien respondió ve su respuesta sin
   * poder cambiarla. Ausente = abiertas.
   */
  respuestas_cerradas?: boolean
}

/** Detalle de la respuesta registrada (solo tras verificar). */
export type DetalleRespuesta = {
  asistencia: 'si' | 'no'
  edad: string | null
  alergias: string | null
  mensaje: string | null
}

/**
 * `respuesta` que llega del backend (verificación, 201 de /respuestas/, su 409 "ya confirmada"), leída sin confiar en
 * ella: un objeto con `asistencia` "si" | "no" y el resto string (o número en `edad`) o null. Si no tiene esa forma, null.
 */
export function leerDetalle(valor: unknown): DetalleRespuesta | null {
  if (!valor || typeof valor !== 'object') return null
  const r = valor as Record<string, unknown>
  if (r.asistencia !== 'si' && r.asistencia !== 'no') return null
  const texto = (v: unknown) => (typeof v === 'string' ? v : typeof v === 'number' && Number.isFinite(v) ? String(v) : null)
  return { asistencia: r.asistencia, edad: texto(r.edad), alergias: texto(r.alergias), mensaje: texto(r.mensaje) }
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
  /** Opcionales vacíos (como en el GET). Ausente = []. */
  datos_opcionales?: DatoFaltante[]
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
  /** Pases extra asignados al invitado (entero ≥ 0). Ausente (backend anterior) = no se muestra. */
  pases_extra?: number
  /** Fecha límite y cierre de respuestas, como en el GET de la invitación. */
  fecha_limite_respuesta?: string | null
  respuestas_cerradas?: boolean
}

/** Lo que se envía a `POST /api/invitacion/<codigo>/datos/`: los obligatorios que le faltan y los opcionales que llenó. */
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
  /** Opcionales que siguen vacíos (como en el GET). Ausente = []. */
  datos_opcionales?: DatoFaltante[]
  /**
   * Lo que se le exigiría al confirmar "si": igual que `datos_faltantes`, salvo para quien respondió "no" (ahí
   * `datos_faltantes` viene [] y esta trae los obligatorios vacíos reales). Ausente (backend anterior) = `datos_faltantes`.
   */
  datos_faltantes_si_asiste?: DatoFaltante[]
  /** Pases extra asignados (como en la verificación). Ausente (backend anterior) = no se muestra. */
  pases_extra?: number
  /** Fecha límite y cierre de respuestas, como en el GET de la invitación. */
  fecha_limite_respuesta?: string | null
  respuestas_cerradas?: boolean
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

/**
 * 410 `plazo_vencido`: pasó la fecha límite para responder (`POST /api/respuestas/`, o `…/otp/` de quien aún no
 * respondió). Trae `fecha_limite_respuesta` y `error` (texto con la fecha). No es el 410 de un código vencido
 * (`…/otp/verificar/`) ni el del enlace vencido (GET): se distingue por `motivo`.
 */
export const esPlazoVencido = (e: unknown): e is ErrorApi =>
  e instanceof ErrorApi && e.status === 410 && e.datos.motivo === 'plazo_vencido'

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

/**
 * Como Django: un solo código vigente por invitación (del canal por el que salió, el último envío exitoso); 30 s entre
 * envíos por el mismo canal (cada canal con su espera) y a lo sumo 5 envíos por hora sumando los dos.
 */
const sim = {
  intentos: 5,
  enviadoEn: { whatsapp: 0, correo: 0 } as Record<Canal, number>,
  /** Momentos de los envíos exitosos (para el tope de 5 por hora). */
  envios: [] as number[],
  canal: null as Canal | null,
  anulado: false,
  permiso: false,
}
const ESPERA_OTP_S = 30
const ENVIOS_POR_HORA = 5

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
/*
 * Ya no hay modos de registro: `&registro-externo` / `&modo-formulario` no tienen efecto. Por defecto, el caso más
 * común: invitado con nombre registrado y sin obligatorios faltantes. `&faltan=` (obligatorios vacíos) y
 * `&opcionales=` (opcionales vacíos) arman cualquier combinación.
 */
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
/**
 * Debug: fecha límite para responder. `&plazo=cerrado` (ya pasó: respuestas cerradas desde el GET),
 * `&plazo=abierto` (fecha futura: todo como siempre), `&plazo=vence` (el GET dice abierta pero el servidor ya cerró:
 * el envío, y el código de quien no respondió, dan 410 `plazo_vencido`, como si venciera con la página abierta) y
 * `&plazo=<segundos>` (vence esos segundos después de abrir, de verdad: prueba la revisión automática al llegar la hora).
 * Sin el parámetro, sin fecha límite.
 */
const SIM_PLAZO = DEBUG ? SIM_PARAMS.get('plazo') : null
/** ISO 8601 en la hora de Lima (-05:00), como lo manda Django. */
const isoLima = (ms: number) => `${new Date(ms - 5 * 3600_000).toISOString().slice(0, 19)}-05:00`
const SIM_LIMITE: string | null =
  SIM_PLAZO === 'cerrado' ? '2026-12-01T18:00:00-05:00'
    : SIM_PLAZO === 'abierto' ? '2026-12-20T18:00:00-05:00'
      // Venció justo al abrir: el GET aún la dio abierta, pero el servidor ya no acepta respuestas.
      : SIM_PLAZO === 'vence' ? isoLima(Date.now())
        : SIM_PLAZO && Number(SIM_PLAZO) > 0 ? isoLima(Date.now() + Number(SIM_PLAZO) * 1000)
          : null
/** Si el servidor ya cerró las respuestas: en el GET (`vence` aún no) o al recibir un envío (`vence` sí). */
const simCerrada = (alEnviar: boolean) =>
  SIM_PLAZO === 'cerrado' || (alEnviar && SIM_PLAZO === 'vence')
  || (!!SIM_LIMITE && SIM_PLAZO !== 'abierto' && SIM_PLAZO !== 'vence' && Date.now() >= Date.parse(SIM_LIMITE))
const simPlazo = () => ({ fecha_limite_respuesta: SIM_LIMITE, respuestas_cerradas: simCerrada(false) })
const simErrorPlazo = () => new ErrorApi(410, {
  motivo: 'plazo_vencido',
  error: `El plazo para responder esta invitación venció el ${textoFechaLimite(SIM_LIMITE) ?? '—'}.`,
  fecha_limite_respuesta: SIM_LIMITE,
})
const leer = (clave: string): RespuestaApi | null => {
  try { return JSON.parse(localStorage.getItem(clave) ?? 'null') as RespuestaApi | null } catch { return null }
}
const respuestaGuardada = () => leer(CLAVE_SIM)
/**
 * Debug: `&faltan=dni,ap_materno` (cualquiera de nombres, dni, ap_paterno, ap_materno) simula un invitado al que el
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
      ...(SIM_BLOQUEADA ? ['dni'] : []),
    ])
  : []
/** Debug: `&opcionales=dni,ap_materno` (de ap_materno, dni): activos, no obligatorios y vacíos. */
const SIM_OPCIONALES = DEBUG
  ? datosFaltantes(SIM_PARAMS.get('opcionales')?.split(',') ?? []).filter((d) => d !== 'nombres' && d !== 'ap_paterno' && !SIM_FALTAN.includes(d))
  : []
/** `datos_opcionales`: los opcionales que siguen vacíos (lo que completó, o escribió al responder, ya no). */
const simOpcionales = (): DatoFaltante[] => {
  const hechos = simCompletados()
  const materno = respuestaGuardada()?.ap_materno
  return SIM_OPCIONALES.filter((d) => !hechos[d] && !(d === 'ap_materno' && (materno || SIM_SIN_MATERNO)))
}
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
  const falta = (d: DatoFaltante) => (SIM_FALTAN.includes(d) || SIM_OPCIONALES.includes(d)) && !hechos[d]
  return {
    nombres: falta('nombres') ? null : hechos.nombres ?? PRUEBA.nombres,
    ap_paterno: falta('ap_paterno') ? null : hechos.ap_paterno ?? PRUEBA.ap_paterno,
    ap_materno: falta('ap_materno') ? null : hechos.ap_materno ?? PRUEBA.ap_materno,
    tipo_doc: falta('dni') ? null : PRUEBA.tipo_doc,
    documento: falta('dni') ? null : hechos.dni ?? PRUEBA.documento,
    // Contacto: lo registra el anfitrión (para probar una invitación sin alguno, `&contacto=`).
    correo: PRUEBA.correo,
    telefono: PRUEBA.telefono,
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
/**
 * `pases_extra` (tras verificar y en …/datos/): 0 por defecto. Debug: `&pases=2` fija otro número; `&pases=no`
 * simula un backend anterior que no lo manda (no se muestra el renglón).
 */
const SIM_PASES_PARAM = DEBUG ? SIM_PARAMS.get('pases') : null
const SIM_PASES = SIM_PASES_PARAM === 'no' ? {} : { pases_extra: Math.max(0, Math.floor(Number(SIM_PASES_PARAM) || 0)) }
const simDatosVerificados = (): VerificacionApi['datos'] => {
  const { tipo_doc, documento, correo, telefono } = simDatos()
  return { tipo_doc, documento, correo, telefono }
}
const simDetalle = (g: RespuestaApi | null): DetalleRespuesta | null =>
  g ? { asistencia: g.asistencia, edad: g.edad ?? null, alergias: g.alergias ?? null, mensaje: g.mensaje ?? null } : null
/** `respuesta` del 201 de /respuestas/ y de su 409: la vigente, con alergias/mensaje en null si el panel los desactivó. */
const simVigente = (g: RespuestaApi): DetalleRespuesta => {
  const d = simDetalle(g) as DetalleRespuesta
  return { ...d, alergias: SIM_CAMPOS.alergias ? d.alergias : null, mensaje: SIM_CAMPOS.mensaje ? d.mensaje : null }
}
/** Valida como Django los datos que faltan; devuelve los errores por campo (vacío si todo está bien). */
const simValidarDatos = (cuerpo: Record<string, unknown>, faltan: DatoFaltante[]) => {
  const errores: Record<string, string[]> = {}
  for (const d of faltan) {
    const v = String(cuerpo[d] ?? '').trim()
    if (d === 'dni' && !/^\d{8}$/.test(v)) errores.dni = [v ? 'El DNI tiene 8 dígitos.' : 'Ingresa tu DNI.']
    if (d === 'ap_materno' && !/^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ' -]{2,40}$/.test(v)) errores.ap_materno = [v ? 'Usa solo letras (2 a 40).' : 'Ingresa tu apellido materno.']
    if (d === 'nombres' && !/^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ' -]{2,60}$/.test(v)) errores.nombres = [v ? 'Usa solo letras (2 a 60).' : 'Ingresa tu nombre.']
    if (d === 'ap_paterno' && !/^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ' -]{2,40}$/.test(v)) errores.ap_paterno = [v ? 'Usa solo letras (2 a 40).' : 'Ingresa tu apellido paterno.']
  }
  return errores
}
/** Guarda los datos que faltaban. Devuelve los que quedaron completos. */
const simGuardarDatos = (cuerpo: Record<string, unknown>, faltan: DatoFaltante[]) => {
  const hechos = simCompletados()
  for (const d of faltan) {
    const v = String(cuerpo[d] ?? '').trim()
    if (v) hechos[d] = v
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
      campos_obligatorios: SIM_OBLIGATORIOS,
      datos_faltantes_si_asiste: simFaltantesReales(),
      datos_opcionales: simOpcionales(),
      ...simBloqueo(),
      contacto: simContacto(),
      datos_faltantes: simFaltantes(),
      respuesta: guardada ? { asistencia: guardada.asistencia, registrada: String(guardada.registrada ?? '') } : null,
      datos_registrados: !!leer(CLAVE_SIM_SI),
      // Sin preferencia guardada, el canal con el que verificó su última respuesta.
      canal_preferido: guardada ? ((localStorage.getItem(CLAVE_SIM_CANAL) as Canal | null) ?? guardada.verificado_por ?? null) : null,
      ...simPlazo(),
    } as T
  }
  if (paso === 'otp' && !accion) {
    const pedido = (cuerpo as { canal: Canal }).canal
    // Pasada la fecha límite, quien no respondió ya no recibe códigos (quien respondió sí: ver o completar sus datos).
    if (simCerrada(true) && !guardada) throw simErrorPlazo()
    const ahora = Date.now()
    // Espera por canal (se evalúa primero, como Django): repetir el mismo antes de 30 s; el otro canal sale de
    // inmediato. Un envío fallido (502) también cuenta para su canal; el simulador no falla, así que no se da aquí.
    const espera = ESPERA_OTP_S - Math.floor((ahora - sim.enviadoEn[pedido]) / 1000)
    if (sim.enviadoEn[pedido] && espera > 0) {
      throw new ErrorApi(429, { motivo: 'espera_reenvio', reenviar_en: espera, error: 'Espera unos segundos para pedir otro código.' })
    }
    // Tope por hora (los dos canales juntos): bloquea ambos hasta que el más antiguo de la hora salga de la ventana.
    sim.envios = sim.envios.filter((t) => ahora - t < 3600_000)
    if (sim.envios.length >= ENVIOS_POR_HORA) {
      const reenviar_en = Math.ceil((sim.envios[0] + 3600_000 - ahora) / 1000)
      throw new ErrorApi(429, { motivo: 'limite_envios', reenviar_en, error: 'Pediste demasiados códigos. Inténtalo más tarde.' })
    }
    sim.enviadoEn[pedido] = ahora
    sim.envios.push(ahora)
    sim.intentos = 5
    sim.anulado = false
    sim.canal = pedido
    return { reenviar_en: ESPERA_OTP_S, expira_en: 300 } as T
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
      datos_opcionales: simOpcionales(),
      ...simBloqueo(),
      ...SIM_PASES,
      ...simPlazo(),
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
      const validos = [...simFaltantesReales(), ...simOpcionales()].filter((d) => datos[d] && !Object.keys(simValidarDatos(datos, [d])).length)
      completados = validos.length ? simGuardarDatos(datos, validos) : []
    } else {
      // Exige los obligatorios vacíos; de los opcionales vacíos, acepta los que llegan (uno inválido: 400 en su clave).
      const faltan = [...simFaltantes(), ...simOpcionales().filter((d) => String(datos[d] ?? '').trim())]
      const errores = simValidarDatos(datos, faltan)
      if (Object.keys(errores).length) throw new ErrorApi(400, { error: 'Revisa los datos marcados.', errores })
      completados = simGuardarDatos(datos, faltan)
    }
    return { completados, datos: simDatosVerificados(), respuesta: simDetalle(guardada), datos_faltantes: simFaltantes(), datos_faltantes_si_asiste: simFaltantesReales(), datos_opcionales: simOpcionales(), ...simBloqueo(), ...SIM_PASES, ...simPlazo() } as T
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
  // Pasada la fecha límite: 410 para cualquier respuesta ("si" o "no"), sin guardar nada.
  if (simCerrada(true)) throw simErrorPlazo()
  // Bloqueada por datos incompletos: 409 sin consumir el permiso (se completan en /datos/).
  if (simBloqueo().bloqueada) {
    throw new ErrorApi(409, { motivo: 'datos_incompletos', error: 'Completa tus datos antes de responder.', datos_faltantes: simFaltantes() })
  }
  let nueva = cuerpo as RespuestaApi
  // Campos que el panel desactivó, y el correo y el celular (no se piden al invitado): Django los ignora si llegan.
  for (const c of [...(['alergias', 'mensaje'] as const).filter((c) => !SIM_CAMPOS[c]), ...DATOS_CONTACTO]) if (c in nueva) {
    const { [c]: _, ...resto } = nueva
    nueva = resto as RespuestaApi
  }
  // DNI y demás datos de registro que le faltan: obligatorios en el "si" con formulario (con edad); en el "no" y en el "si"
  // rápido se aceptan sin exigirlos. El apellido materno sigue su regla de siempre (lo pide el formulario).
  // Obligatorios vacíos: se exigen en el "si" con formulario (aunque su respuesta vigente sea "no"; ahí
  // `datos_faltantes` viene vacío). Los opcionales vacíos se aceptan si llegan, sin exigirlos.
  const faltanAhora = simFaltantesReales()
  if (nueva.asistencia === 'si' && nueva.edad) {
    const errores = simValidarDatos(nueva, faltanAhora)
    // Alergias y mensaje obligatorios (activos): solo en el "si" con formulario.
    if (SIM_CAMPOS.alergias && SIM_OBLIGATORIOS.alergias && !String(nueva.alergias ?? '').trim()) errores.alergias = ['Indica tus alergias o restricciones alimentarias (si no tienes, escribe «Ninguna»).']
    if (!errores.alergias && SIM_CAMPOS.mensaje && SIM_OBLIGATORIOS.mensaje && !String(nueva.mensaje ?? '').trim()) errores.mensaje = ['Escribe unas palabras para la quinceañera.']
    if (Object.keys(errores).length) throw new ErrorApi(400, { error: 'Revisa los datos del formulario.', errores })
  }
  const opcionalesMal = simValidarDatos(nueva, simOpcionales().filter((d) => String(nueva[d] ?? '').trim()))
  if (nueva.asistencia === 'si' && nueva.edad && Object.keys(opcionalesMal).length) {
    throw new ErrorApi(400, { error: 'Revisa los datos del formulario.', errores: opcionalesMal })
  }
  const validos = [...faltanAhora, ...simOpcionales()].filter((d) => nueva[d] && !Object.keys(simValidarDatos(nueva, [d])).length)
  if (validos.length) simGuardarDatos(nueva, validos)
  if (nueva.asistencia === 'si') {
    if (guardada?.asistencia === 'si') throw new ErrorApi(409, { error: 'Tu asistencia ya está confirmada.', respuesta: simVigente(guardada) })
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
  // Lo que quedó vigente (con lo reutilizado de la confirmación anterior), como Django.
  const respuesta = simVigente(nueva)
  return (localStorage.getItem('xv-sim-sin-otp-vigente') ? { success: true, confirmacion, respuesta } : { success: true, otp_vigente: false, confirmacion, respuesta }) as T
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

/**
 * Envía (o reenvía) el código de verificación. 429 con `reenviar_en` y `motivo`: `espera_reenvio` si se pidió por el
 * mismo canal hace menos de 30 s (la espera es por canal), `limite_envios` si se superaron los 5 envíos por hora
 * (sumando canales: bloquea ambos). Sin `motivo` (backend anterior): la espera es compartida por los dos canales.
 */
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
 * Completa los datos que le faltan (solo los de `datos_faltantes`, nunca correo ni celular; Django ignora el resto y nunca sobrescribe lo que
 * registró el anfitrión). Usa el permiso del código sin consumirlo. 400 con `errores` por campo; 401 como /respuestas/.
 */
export const completarDatos = (codigo: string, datos: DatosCompletados, token: string) =>
  llamar<CompletarDatosApi>('POST', `${ruta(codigo)}/datos/`, datos, token)

/**
 * 201 de /respuestas/: `respuesta` es lo que quedó vigente, incluido lo que Django reutilizó de una confirmación
 * anterior (alergias/mensaje en null si están inactivos). Ausente en un backend anterior. Léala con `leerDetalle`.
 * El 409 "ya confirmada" (sin `motivo`) también la trae, con lo vigente.
 */
export const enviarRespuesta = (respuesta: RespuestaApi, token: string) =>
  llamar<{ success?: boolean; otp_vigente?: boolean; confirmacion?: ConfirmacionEnviada | null; respuesta?: unknown }>('POST', '/api/respuestas/', respuesta, token)

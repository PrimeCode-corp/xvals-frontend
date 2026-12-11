import { ErrorApi, datosFaltantes, obtenerInvitacion } from './api'
import type { Canal, DatoFaltante } from './api'

/*
 * Datos del invitado: el enlace solo trae un código al azar (`/i/q2V8hX0bW4m1yZr9cT6kLA`), sin datos personales.
 * Con ese código se piden los datos a Django (vea docs/API-DJANGO.md).
 * Sin un código válido no se muestra la invitación: se muestra una pantalla de error (ErrorInvitacion).
 */

/** Lo que se sabe al abrir la invitación: nombres y a dónde enviar el código de verificación (enmascarado). */
export type DatosInvitado = {
  nombres?: string
  apPaterno?: string
  apMaterno?: string
  /** Destinos enmascarados ("*** *** 082", "in*******@ejemplo.com"); ausentes si no hay ese dato. */
  contacto?: { whatsapp?: string; correo?: string }
  /** Si ya respondió (al volver a abrir el enlace se muestra "Asistencia confirmada" en lugar del formulario). */
  respuesta?: { asistencia: 'si' | 'no' }
  /** Ya confirmó alguna vez con sus datos: al volver a confirmar no se le piden de nuevo. */
  datosRegistrados?: boolean
  /** Medio que eligió antes para que le escribamos (código y confirmación), según el backend. */
  canalPreferido?: Canal
  /** El anfitrión desactivó el apellido materno en el panel: el formulario no lo pide ni lo envía. */
  sinApMaterno?: boolean
  /** Lo mismo con el apellido paterno (`campos.ap_paterno: false`). */
  sinApPaterno?: boolean
  /** El panel desactivó las alergias o el mensaje (`campos.alergias|mensaje: false`): no se muestran ni se envían. */
  sinAlergias?: boolean
  sinMensaje?: boolean
  /** Alergias o mensaje obligatorios en el "sí" con formulario (`campos_obligatorios`; solo si el campo está activo). */
  alergiasObligatorio?: boolean
  mensajeObligatorio?: boolean
  /**
   * Bloqueada por datos incompletos: en lugar de la invitación (o de la confirmación) se ve el aviso "Tu invitación aún
   * no está lista"; solo /datos funciona. Se actualiza al completar ahí o si /respuestas/ responde 409 `datos_incompletos`.
   */
  bloqueada?: boolean
  /** Opcionales vacíos (`datos_opcionales`): el formulario del "sí" los ofrece como opcionales. */
  datosOpcionales?: DatoFaltante[]
  /** Datos obligatorios que aún le faltan (los completa en el formulario o en /i/<token>/datos). */
  datosFaltantes?: DatoFaltante[]
  /**
   * Lo que se le pide en el formulario del "sí": `datos_faltantes_si_asiste` (los faltantes reales, aunque su
   * respuesta vigente sea "no") o, si el backend aún no lo manda, `datos_faltantes`.
   */
  datosFaltantesSiAsiste?: DatoFaltante[]
  /** Fecha límite para responder (ISO con el desfase del evento, `fecha_limite_respuesta`); ausente = sin límite. */
  fechaLimiteRespuesta?: string
  /**
   * El servidor cerró las respuestas públicas (`respuestas_cerradas`, o un 410 `plazo_vencido`). Sin respuesta: aviso
   * "Tu invitación expiró" en lugar de la invitación. Con respuesta: la ve, pero ya no puede cambiarla.
   */
  respuestasCerradas?: boolean
}

export type EstadoInvitado =
  | { estado: 'cargando' }
  /** Sin código, código inválido/anulado/vencido o sin conexión: se muestra la pantalla de error. */
  | { estado: 'sin-datos'; motivo: 'sin-codigo' | 'invalido' | 'vencido' | 'error' }
  | { estado: 'listo'; codigo: string; datos: DatosInvitado }

/**
 * Enlace de la invitación: `/i/<token>` (como lo arma el backend) o `?i=<token>`. Con `/confirmar` al final
 * (`/i/<token>/confirmar`, o `?i=<token>&vista=confirmar`) se abre solo "Confirma tu asistencia" y el pie; con
 * `/datos` (o `&vista=datos`), la página para completar los datos que le faltan (el panel envía ese enlace).
 * La misma expresión está en el script de index.html que adelanta el pedido de los datos: cambiar ambas juntas.
 */
const RUTA = /^\/i\/([^/]+?)(?:\/(confirmar|datos))?\/?$/
const ruta = window.location.pathname.match(RUTA)
const vista = ruta ? ruta[2] : new URLSearchParams(window.location.search).get('vista')

/** Vista con solo la sección de confirmación y el pie (sin entrada, hero ni vestimenta). */
export const SOLO_CONFIRMAR = vista === 'confirmar'
/** Página para completar los datos que le faltan (`/i/<token>/datos`): sin entrada, hero ni vestimenta. */
export const SOLO_DATOS = vista === 'datos'
/** Vistas sin la entrada ni el hero (solo confirmar, completar datos): sin música ni descarga de la escena. */
export const SIN_ENTRADA = SOLO_CONFIRMAR || SOLO_DATOS

/** Enlace a la invitación completa (desde la vista de solo confirmar). */
export const enlaceInvitacion = (codigo: string | null) =>
  !codigo ? '/' : ruta ? `/i/${encodeURIComponent(codigo)}` : `/?i=${encodeURIComponent(codigo)}`

/** Enlace a la página para completar los datos que faltan. */
export const enlaceDatos = (codigo: string | null) =>
  !codigo ? '/' : ruta ? `/i/${encodeURIComponent(codigo)}/datos` : `/?i=${encodeURIComponent(codigo)}&vista=datos`

/** Enlace a la vista de solo confirmar (desde la página de completar datos). */
export const enlaceConfirmar = (codigo: string | null) =>
  !codigo ? '/' : ruta ? `/i/${encodeURIComponent(codigo)}/confirmar` : `/?i=${encodeURIComponent(codigo)}&vista=confirmar`

function leerCodigo(): string | undefined {
  const codigo = ruta ? decodeURIComponent(ruta[1]) : new URLSearchParams(window.location.search).get('i')
  return codigo?.trim() || undefined
}

/** Se lee una sola vez al cargar la página (el store de src/store/invitado.ts guarda el resultado). */
export const lectura: Promise<EstadoInvitado> = (async () => {
  const codigo = leerCodigo()
  if (!codigo) return { estado: 'sin-datos', motivo: 'sin-codigo' }
  try {
    const { invitado: i, contacto, respuesta, datos_registrados, canal_preferido, campos, campos_obligatorios, datos_faltantes, datos_faltantes_si_asiste, datos_opcionales, bloqueada, fecha_limite_respuesta, respuestas_cerradas } = await obtenerInvitacion(codigo)
    return {
      estado: 'listo',
      codigo,
      datos: {
        nombres: i.nombres || undefined,
        apPaterno: i.ap_paterno || undefined,
        apMaterno: i.ap_materno || undefined,
        contacto: { whatsapp: contacto?.whatsapp || undefined, correo: contacto?.correo || undefined },
        respuesta: respuesta ? { asistencia: respuesta.asistencia } : undefined,
        datosRegistrados: datos_registrados === true,
        canalPreferido: canal_preferido === 'whatsapp' || canal_preferido === 'correo' ? canal_preferido : undefined,
        sinApMaterno: campos?.ap_materno === false || undefined,
        sinApPaterno: campos?.ap_paterno === false || undefined,
        bloqueada: bloqueada === true || undefined,
        sinAlergias: campos?.alergias === false || undefined,
        sinMensaje: campos?.mensaje === false || undefined,
        alergiasObligatorio: (campos?.alergias !== false && campos_obligatorios?.alergias === true) || undefined,
        mensajeObligatorio: (campos?.mensaje !== false && campos_obligatorios?.mensaje === true) || undefined,
        datosFaltantes: datosFaltantes(datos_faltantes),
        datosFaltantesSiAsiste: datosFaltantes(Array.isArray(datos_faltantes_si_asiste) ? datos_faltantes_si_asiste : datos_faltantes),
        datosOpcionales: datosFaltantes(datos_opcionales),
        fechaLimiteRespuesta: typeof fecha_limite_respuesta === 'string' && fecha_limite_respuesta ? fecha_limite_respuesta : undefined,
        respuestasCerradas: respuestas_cerradas === true || undefined,
      },
    }
  } catch (e) {
    const status = e instanceof ErrorApi ? e.status : 0
    console.warn('No se pudieron obtener los datos de la invitación', status || e)
    return { estado: 'sin-datos', motivo: status === 404 ? 'invalido' : status === 410 ? 'vencido' : 'error' }
  }
})()

/** Nombre corto para saludar ("Jhosep Marcelo Gómez"), si se conoce. */
export const nombreInvitado = (d: DatosInvitado) => [d.nombres, d.apPaterno].filter(Boolean).join(' ')

/** Cómo se le nombra cuando aún no sabemos su nombre (registrado sin él): como en los mensajes del backend. */
export const INVITADO_GENERICO = 'Querido(a) invitado(a)'

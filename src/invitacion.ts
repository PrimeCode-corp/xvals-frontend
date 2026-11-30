import { ErrorApi, obtenerInvitacion } from './api'
import type { Canal } from './api'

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
}

export type EstadoInvitado =
  | { estado: 'cargando' }
  /** Sin código, código inválido/anulado/vencido o sin conexión: se muestra la pantalla de error. */
  | { estado: 'sin-datos'; motivo: 'sin-codigo' | 'invalido' | 'vencido' | 'error' }
  | { estado: 'listo'; codigo: string; datos: DatosInvitado }

/**
 * Enlace de la invitación: `/i/<token>` (como lo arma el backend) o `?i=<token>`. Con `/confirmar` al final
 * (`/i/<token>/confirmar`, o `?i=<token>&vista=confirmar`) se abre solo "Confirma tu asistencia" y el pie.
 * La misma expresión está en el script de index.html que adelanta el pedido de los datos: cambiar ambas juntas.
 */
const RUTA = /^\/i\/([^/]+?)(\/confirmar)?\/?$/
const ruta = window.location.pathname.match(RUTA)

/** Vista con solo la sección de confirmación y el pie (sin entrada, hero ni vestimenta). */
export const SOLO_CONFIRMAR = ruta ? !!ruta[2] : new URLSearchParams(window.location.search).get('vista') === 'confirmar'

/** Enlace a la invitación completa (desde la vista de solo confirmar). */
export const enlaceInvitacion = (codigo: string | null) =>
  !codigo ? '/' : ruta ? `/i/${encodeURIComponent(codigo)}` : `/?i=${encodeURIComponent(codigo)}`

function leerCodigo(): string | undefined {
  const codigo = ruta ? decodeURIComponent(ruta[1]) : new URLSearchParams(window.location.search).get('i')
  return codigo?.trim() || undefined
}

/** Se lee una sola vez al cargar la página (el store de src/store/invitado.ts guarda el resultado). */
export const lectura: Promise<EstadoInvitado> = (async () => {
  const codigo = leerCodigo()
  if (!codigo) return { estado: 'sin-datos', motivo: 'sin-codigo' }
  try {
    const { invitado: i, contacto, respuesta, datos_registrados, canal_preferido } = await obtenerInvitacion(codigo)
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

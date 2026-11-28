import { SOPORTE } from '../../datos'

/** Enlace de WhatsApp a soporte. Sin datos personales en el mensaje: basta el código de la invitación. */
export function enlaceSoporte(nombre: string, codigo: string | null, motivo: string) {
  const texto = `Hola, soy ${nombre}${codigo ? ` (código de invitación ${codigo})` : ''}. ${motivo}`
  return `https://wa.me/${SOPORTE.whatsapp}?text=${encodeURIComponent(texto)}`
}

/** Teléfono para mostrar: un celular peruano llega con 9 dígitos ("+51 987 654 321"); uno de otro país, en E.164. */
export const telefonoVisible = (t: string) =>
  t.startsWith('+') ? t : `+51 ${t.replace(/(\d{3})(\d{3})(\d{3})/, '$1 $2 $3')}`

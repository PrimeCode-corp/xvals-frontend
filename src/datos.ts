/** Datos generales de la fiesta (un solo lugar para cambiarlos). */
export const QUINCEANERA = {
  nombre: 'Amanda',
  /** Segundo nombre: la entrada y la página del libro abierto muestran "Amanda Claribel". */
  segundoNombre: 'Claribel',
  completo: 'Amanda Claribel Luna Guzmán',
}

export const FAMILIA = {
  /** Como se muestran en la invitación: un nombre y un apellido. */
  padres: ['David Luna', 'Claribel Guzmán'],
  padrinos: ['Manuel Diaz', 'Juanita Ramirez'],
  /** Nombres completos (por si se necesitan en otro lugar). */
  padresCompletos: ['David Luna Grandez', 'Claribel Guzmán Reaño'],
  padrinosCompletos: ['Manuel Diaz Guzmán', 'Juanita Janeth Ramirez Muñoz'],
}

export const EVENTO = {
  diaSemana: 'Domingo',
  dia: 20,
  mes: 'diciembre',
  anio: 2026,
  hora: '5:00 p. m.',
  lugar: 'Villa Paliperro',
  ciudad: 'Tarapoto',
  /** Código de vestimenta. */
  vestimenta: 'Elegante',
  regaloObligatorio: true,
  /** Titular de la cuenta de Yape para el regalo. */
  yapeTitular: 'David Luna',
  /** Enlace de Google Maps del lugar. */
  mapa: 'https://maps.app.goo.gl/qaJLSZeoLCaYVAxZ6',
}

/** Soporte de XVals: para corregir datos de la invitación. */
export const SOPORTE = {
  /** Número de WhatsApp con código de país, sin "+" ni espacios. */
  whatsapp: '51965938082',
  /** Cómo se muestra el número. */
  telefono: '+51 965 938 082',
}

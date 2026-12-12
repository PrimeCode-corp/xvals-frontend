/** Datos generales de la fiesta (un solo lugar para cambiarlos). */
export const QUINCEANERA = {
  nombre: 'Amanda',
  /** Segundo nombre: la entrada y la página del libro abierto muestran "Amanda Claribel". */
  segundoNombre: 'Claribel',
  completo: 'Amanda Claribel Luna Guzmán'
};

export const FAMILIA = {
  /** Como se muestran en la invitación: un nombre y un apellido. */
  padres: ['David Luna', 'Claribel Guzmán'],
  padrinos: ['Manuel Diaz', 'Juanita Ramirez'],
  /** Nombres completos (por si se necesitan en otro lugar). */
  padresCompletos: ['David Luna Grandez', 'Claribel Guzmán Reaño'],
  padrinosCompletos: ['Manuel Diaz Guzmán', 'Juanita Janeth Ramirez Muñoz']
};

/** Un punto del mapa (coordenadas en grados decimales). */
export type PuntoMapa = {
  nombre: string;
  /** Nombre corto para la etiqueta del mapa ilustrado. */
  nombreCorto?: string;
  direccion: string;
  lat: number;
  lng: number;
};

/** Una ruta en auto, con sus indicaciones paso a paso. */
export type RutaComoLlegar = {
  id: string;
  titulo: string;
  /** Distintivo corto, p. ej. «La más rápida». */
  etiqueta: string;
  minutos: number;
  km: number;
  pasos: { texto: string; distancia?: string }[];
};

/** Datos del modal «Cómo llegar» (Ubicacion.tsx): del punto de referencia (origen) al local (destino). El mapa ilustrado dibuja la primera ruta (mapaRuta.ts). */
export type ComoLlegar = {
  origen: PuntoMapa;
  destino: PuntoMapa;
  rutas: RutaComoLlegar[];
  minutosAPie?: number;
};

/** Cómo llegar al local actual. Si es null, el botón de ubicación abre `EVENTO.mapa` directamente. */
const COMO_LLEGAR: ComoLlegar | null = {
  origen: {
    nombre: 'Cinerama Plaza Tarapoto',
    nombreCorto: 'Cinerama Plaza',
    direccion: 'Av. Alfonso Ugarte 1360, Tarapoto 22201',
    lat: -6.4925149,
    lng: -76.3727829
  },
  destino: {
    nombre: 'Villa Paliperros',
    direccion: 'Jr. Pesquería s/n, Tarapoto 22200',
    lat: -6.4808925,
    lng: -76.3950704
  },
  rutas: [
    {
      id: 'belaunde',
      titulo: 'Por la carretera Fernando Belaúnde Terry (5N)',
      etiqueta: 'La más rápida',
      minutos: 10,
      km: 4.1,
      pasos: [
        { texto: 'Sal de Cinerama en dirección a G. de la Vega.', distancia: '260 m' },
        { texto: 'En la rotonda, sigue derecho por la Ctra. Fernando Belaúnde Terry / Carretera 5N.', distancia: '3.5 km' },
        { texto: 'Gira a la izquierda.', distancia: '180 m' },
        { texto: 'Gira otra vez a la izquierda. El local queda a la derecha.', distancia: '140 m' }
      ]
    },
    {
      id: 'francisco-torres',
      titulo: 'Por Jr. Francisco Torres',
      etiqueta: 'La más corta',
      minutos: 10,
      km: 3.4,
      pasos: [
        { texto: 'Sal hacia el oeste por Av. Alfonso Ugarte.', distancia: '47 m' },
        { texto: 'Toma Jr. Francisco Torres y luego Jr. Miguel Grau hasta la Ctra. Fernando Belaúnde Terry / Carretera 5N.', distancia: '2.9 km · unos 8 min' },
        { texto: 'Gira a la derecha hacia la carretera.', distancia: '210 m' },
        { texto: 'Continúa hasta el local.', distancia: '300 m' }
      ]
    }
  ],
  minutosAPie: 45
};

export const EVENTO = {
  diaSemana: 'Domingo',
  dia: 20,
  mes: 'diciembre',
  anio: 2026,
  hora: '5:00 p. m.',
  lugar: 'Villa Paliperros',
  ciudad: 'Tarapoto',
  /** Código de vestimenta. */
  vestimenta: 'Elegante',
  regaloObligatorio: true,
  /** Titular de la cuenta de Yape para el regalo. */
  yapeTitular: 'David Luna',
  /** Enlace de Google Maps del lugar. */
  mapa: 'https://maps.app.goo.gl/wg8uMSvat3XFf8kD9',
  /** Datos del modal «Cómo llegar» (null: el botón de ubicación abre `mapa`). */
  comoLlegar: COMO_LLEGAR as ComoLlegar | null
};

/** Soporte de XVals: para corregir datos de la invitación. */
export const SOPORTE = {
  /** Número de WhatsApp con código de país, sin "+" ni espacios. */
  whatsapp: '51933509738',
  /** Cómo se muestra el número. */
  telefono: '+51 933 509 738'
};

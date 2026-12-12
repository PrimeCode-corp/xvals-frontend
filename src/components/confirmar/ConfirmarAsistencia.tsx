import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
  type ReactNode,
  type RefObject
} from 'react';
import { createPortal } from 'react-dom';
import { img } from '../hero/assets';
import { Brillo, Destello, Mariposa } from '../hero/Decor';
import '../hero/hero.css';
import {
  candado,
  carruaje,
  centelleo,
  desenrollar,
  polvoDeHada,
  respuestaEnviada,
  rosasVuelan
} from '../hero/sonidos';
import {
  useEnPantalla,
  usePausaFueraDePantalla,
  useVisto,
  VUELOS_DER,
  VUELOS_IZQ,
  type Vuelo
} from '../vestimenta/animacion';
import { FloraQueCrece } from '../vestimenta/FloraQueCrece';
import '../vestimenta/vestimenta.css';
import { conf } from './assets';
import { Ficha, Renglon } from './Ficha';
import type { Verificacion } from './ConfirmarEnvio';
import { enlaceSoporte, telefonoVisible } from './soporte';
import { EDAD_AUTORIZA, type Tutor } from './tutor-datos';
import {
  ModalConfirmarEnvio,
  ModalPolitica,
  ModalQrYape,
  ModalTutor,
  ModalUbicacion
} from './modales';
import { predecodificar } from '../predecodificar';
import { altoPantalla as altoDePantalla } from '../hero/pantalla';
import { precargarModales } from './cargar-modales';
import './confirmar.css';
import { EVENTO, QUINCEANERA } from '../../datos';
import {
  INVITADO_GENERICO,
  enlaceDatos,
  nombreInvitado
} from '../../invitacion';
import { textoFechaLimite } from '../../fecha-limite';
import {
  actualizarFaltantes,
  marcarBloqueo,
  marcarPlazoVencido,
  marcarRespuesta,
  useCodigoInvitacion,
  useEstadoInvitado,
  useInvitado
} from '../../store/invitado';
import {
  DATOS_CONTACTO,
  DATOS_FALTANTES,
  ErrorApi,
  datosFaltantes,
  enviarRespuesta,
  esPlazoVencido,
  leerDetalle,
  type Canal,
  type DatoFaltante,
  type DetalleRespuesta,
  type RespuestaApi
} from '../../api';
import { REGLAS_DATOS, erroresDeApi, textoDeApi } from './campos-datos';
import { Aviso, CampoDato } from './CampoDato';
import { canalInicial, guardarCanal } from './canal';

/*
 * Réplica de "Libro de cuento · Formulario PC".
 * El contenido (formulario + regalo + datos del evento) se diseñó en un lienzo de 1196px con medidas fijas:
 * se conservan y el lienzo se escala para caber en pantallas bajas o angostas.
 */

const ANCHO = 1196;
const ALTO = 730;
/** Alto de la columna derecha: regalo (368) + separación (4) + "Te esperamos" (349). */
const ALTO_COLUMNA = 368 + 4 + 349;
/**
 * El formulario va del borde del marco del regalo (≈30px bajo el tope de su caja; la corona sobresale)
 * hasta el pie de los rodillos del pergamino (≈336px dentro de su caja de 349), para que ambas columnas
 * se vean del mismo alto. Medido sobre las imágenes (marco-regalo / pergamino).
 */
const FORM_DESDE = 30;
const FORM_HASTA = 368 + 4 + 336;
/**
 * Alto del formulario: no es fijo, depende de los campos que Ajustes activa y de los datos que le faltan. Cerrado (con
 * el candado) lleva debajo una copia invisible de sus campos abiertos (vea `campos` en Formulario), así mide lo mismo
 * que abierto en cualquier combinación, en PC y en celular, y al abrirse no salta. Ese alto (`reservado`) llega a la
 * sección para centrar la columna (PC) y escalar el lienzo (celular).
 */
/** PC: tramo de la columna derecha (marco del regalo → pie del pergamino) con el que el formulario se alinea. */
const TRAMO_COLUMNA = FORM_HASTA - FORM_DESDE;
/** La columna derecha queda centrada en el lienzo. */
const COLUMNA_TOP = (ALTO - ALTO_COLUMNA) / 2;
/**
 * PC: el formulario mide más que el tramo marco del regalo → pie del pergamino (FORM_HASTA − FORM_DESDE): la
 * columna baja la mitad de la diferencia para quedar centrada verticalmente respecto del formulario.
 */
const centrarColumnaPara = (altoForm: number) =>
  Math.max(0, (altoForm - TRAMO_COLUMNA) / 2);
/** El lienzo se centra en el espacio que queda bajo este margen (como `top:20px` del diseño). */
const MARGEN_SUP = 20;
/** PC: aire bajo el formulario cuando el lienzo crece (vea altoPC): el mismo que tiene encima, para que quede centrado. */
const PIE_LIENZO_PC = COLUMNA_TOP + FORM_DESDE;

/** Destellos: [posición, tamaño px, duración, retraso]. */
const DESTELLOS: [CSSProperties, number, string, string][] = [
  [{ left: '13%', top: '40%' }, 16, '2.6s', '0s'],
  [{ left: '30%', top: '12%' }, 12, '3s', '0.8s'],
  [{ left: '33%', top: '74%' }, 14, '2.2s', '1.4s'],
  [{ right: '13%', top: '44%' }, 18, '2.8s', '0.4s'],
  [{ right: '31%', top: '18%' }, 12, '2.4s', '1.1s'],
  [{ right: '30%', top: '80%' }, 14, '3.2s', '0.2s'],
  [{ left: '18%', top: '8%' }, 10, '2.7s', '1.8s'],
  [{ right: '18%', top: '6%' }, 10, '2.5s', '0.6s']
];

/**
 * Rosas que cubren el regalo y salen volando para descubrirlo:
 * [giro°, dx, dy, giro extra°, espejo, left%, top%, ancho, alto, tono°, saturación, brillo, retraso s].
 */
type Rosa = [
  number,
  number,
  number,
  number,
  0 | 1,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number
];
const ROSAS: Rosa[] = [
  [168, -229, -331, -133, 0, -0.3, 0.6, 147, 143, 0, 1.01, 1.05, 1.27],
  [163, -205, -342, -147, 0, 15.1, 1.0, 129, 125, 0, 1.08, 0.99, 1.25],
  [106, -125, -322, -219, 0, 29.1, -3.0, 123, 120, 0, 1.0, 0.95, 1.27],
  [105, -46, -373, -250, 0, 43.2, -3.9, 119, 115, 10, 1.14, 0.99, 1.21],
  [97, 23, -242, -139, 0, 54.6, 1.3, 142, 138, 0, 0.87, 1.04, 1.36],
  [69, 102, -298, -120, 0, 69.5, 0.6, 131, 127, 18, 0.94, 1.05, 1.39],
  [231, 140, -273, -228, 0, 84.0, -1.1, 145, 141, -14, 0.97, 0.96, 1.27],
  [133, 211, -350, -241, 1, 98.3, 1.4, 116, 112, 0, 0.94, 0.98, 1.24],
  [226, -277, -166, -179, 0, 4.2, 27.3, 121, 117, 0, 1.0, 0.98, 1.27],
  [326, -150, -181, -138, 1, 19.3, 23.9, 130, 126, 18, 1.03, 0.98, 1.39],
  [97, -73, -153, -133, 1, 34.6, 22.0, 116, 112, 10, 1.14, 1.02, 1.34],
  [13, -13, -161, -123, 0, 47.6, 25.8, 120, 116, 10, 0.87, 0.98, 1.51],
  [132, 57, -244, 169, 0, 58.5, 20.7, 131, 127, 0, 1.11, 1.0, 1.45],
  [225, 137, -111, -210, 1, 76.7, 28.6, 135, 131, 10, 1.07, 0.99, 1.57],
  [302, 226, -173, -187, 0, 90.7, 25.8, 130, 127, 0, 1.0, 1.02, 1.31],
  [108, 312, -212, 190, 0, 106.1, 22.6, 115, 112, 10, 1.05, 0.97, 1.25],
  [317, -235, -12, -190, 1, -0.4, 53.1, 147, 143, 0, 1.06, 1.05, 1.52],
  [99, -241, -68, 220, 0, 12.9, 46.7, 131, 127, 18, 0.99, 0.96, 1.62],
  [255, -119, 3, -177, 1, 25.8, 53.7, 116, 113, -14, 0.92, 0.97, 1.56],
  [227, -68, -24, 156, 1, 40.1, 51.3, 131, 127, 10, 1.01, 0.95, 1.78],
  [341, 29, -57, -177, 0, 55.5, 52.8, 134, 130, 10, 0.89, 1.0, 1.84],
  [205, 120, -8, -150, 1, 72.2, 54.1, 128, 124, 0, 1.14, 1.01, 1.73],
  [308, 207, -48, 228, 1, 87.5, 48.2, 147, 143, 0, 0.92, 1.05, 1.54],
  [247, 268, -107, 252, 0, 99.6, 45.4, 134, 130, 0, 1.08, 1.0, 1.45],
  [59, -227, 75, -163, 1, 3.9, 78.3, 135, 131, 18, 1.01, 1.01, 1.23],
  [218, -191, 30, -189, 0, 16.1, 75.4, 133, 129, 0, 1.13, 1.0, 1.43],
  [89, -67, 80, 193, 1, 34.7, 78.0, 129, 125, 10, 1.04, 1.05, 1.33],
  [70, -23, 71, -207, 0, 44.2, 77.8, 116, 112, 18, 0.89, 1.01, 1.34],
  [157, 54, 85, -241, 1, 59.2, 72.0, 134, 130, 0, 1.01, 1.04, 1.51],
  [267, 172, 102, -151, 1, 75.7, 78.6, 123, 120, 0, 0.89, 0.98, 1.49],
  [300, 229, 106, -133, 1, 90.6, 72.6, 118, 115, -14, 1.12, 1.06, 1.4],
  [181, 329, 115, 141, 0, 101.3, 75.1, 142, 137, 0, 0.9, 0.97, 1.24],
  [48, -217, 178, 192, 1, -1.3, 101.7, 135, 131, 18, 0.96, 1.02, 1.29],
  [129, -201, 186, -165, 1, 11.5, 97.0, 129, 126, 10, 1.02, 0.97, 1.22],
  [101, -130, 238, 139, 0, 29.1, 98.4, 142, 138, 18, 1.06, 1.03, 1.27],
  [25, -27, 138, -152, 1, 44.4, 99.1, 140, 136, -14, 0.95, 1.02, 1.41],
  [360, 46, 238, -136, 0, 57.6, 100.3, 129, 125, 0, 0.93, 0.99, 1.22],
  [35, 90, 183, 255, 1, 68.7, 97.0, 128, 124, 0, 1.04, 1.04, 1.32],
  [16, 171, 281, -180, 0, 83.2, 101.0, 142, 137, -14, 1.01, 1.02, 1.31],
  [202, 295, 277, -202, 1, 99.2, 97.9, 138, 134, 10, 1.08, 0.99, 1.34],
  [26, 210, 57, -126, 0, 89.8, 74.8, 105, 102, 10, 0.89, 1.06, 1.28],
  [73, -129, 50, -214, 0, 24.5, 70.6, 56, 54, -14, 1.04, 1.03, 1.47],
  [264, -74, 96, 158, 0, 36.4, 74.4, 79, 77, 18, 1.06, 0.97, 1.49],
  [316, -130, -141, -207, 0, 27.9, 23.9, 74, 72, 18, 0.93, 1.03, 1.34],
  [172, 207, -214, -232, 0, 91.3, 16.1, 104, 101, 18, 1.1, 1.03, 1.3],
  [235, -27, 86, -180, 1, 44.4, 74.7, 63, 61, 0, 0.99, 0.99, 1.44],
  [108, 18, -91, -217, 0, 54.4, 43.2, 99, 97, -14, 0.93, 0.97, 1.71],
  [205, -76, 107, 151, 1, 35.8, 72.6, 79, 76, 18, 0.92, 0.99, 1.59],
  [266, -86, -147, -145, 1, 36.6, 36.3, 63, 61, -14, 1.09, 0.97, 1.66],
  [23, -281, -170, -246, 1, 5.8, 15.9, 76, 73, 0, 0.88, 1.04, 1.22],
  [275, -39, 96, -189, 1, 42.2, 71.2, 102, 99, 0, 1.06, 1.05, 1.52],
  [300, -61, 142, -232, 1, 41.1, 82.6, 101, 98, 10, 1.12, 0.98, 1.35],
  [153, -163, 42, -162, 1, 16.2, 63.5, 85, 82, 0, 1.12, 1.03, 1.43],
  [66, -278, -59, -182, 0, 1.7, 48.1, 71, 69, 10, 0.9, 1.03, 1.55],
  [175, -127, -29, -188, 1, 31.2, 54.8, 89, 87, 0, 0.92, 0.96, 1.6],
  [237, 199, 241, 232, 0, 79.8, 97.6, 71, 69, 18, 1.11, 1.0, 1.36],
  [229, 151, -202, -120, 1, 77.2, 14.5, 73, 71, 0, 1.1, 0.96, 1.38],
  [30, -93, 67, -229, 1, 27.0, 71.7, 89, 87, 0, 1.01, 1.01, 1.46],
  [200, -206, 115, -135, 1, 15.8, 83.2, 61, 59, 10, 1.07, 1.04, 1.29],
  [85, -203, -102, -246, 0, 12.2, 44.5, 96, 94, 10, 1.13, 1.03, 1.45],
  [72, 227, 120, 183, 0, 95.4, 75.5, 66, 64, 0, 0.89, 0.96, 1.31],
  [213, 76, 6, 177, 0, 67.8, 70.8, 87, 85, 10, 1.13, 0.97, 1.41],
  [224, -172, -242, -212, 1, 20.5, 14.8, 89, 87, 0, 0.93, 0.97, 1.33],
  [284, -113, -92, 197, 0, 30.7, 44.1, 81, 79, 18, 1.0, 1.01, 1.62],
  [204, -178, 174, -187, 0, 19.8, 93.4, 75, 73, -14, 0.95, 1.05, 1.29],
  [86, -79, -92, 204, 0, 36.1, 46.3, 57, 56, 0, 0.94, 1.05, 1.62]
];

/**
 * En pantallas angostas las columnas se apilan (formulario arriba, regalo y evento abajo) en un lienzo
 * de este ancho: el formulario (620) y el carruaje que sobresale a la derecha del pergamino (540 + 84).
 */
/*
 * Celular: solo el formulario y, debajo, el regalo (sin "Te esperamos"/carruaje: la fecha y el lugar ya
 * están en el libro). El formulario se arma más angosto (460 en vez de 620, clase xf-movil en
 * confirmar.css): así, escalado al ancho del libro del hero (vea HeroPC: ancho de pantalla − 32 px hasta
 * 472.5), letras y controles se ven ~35 % más grandes y el contenido crece hacia abajo. El regalo (540 de
 * ancho fijo) se achica para entrar en ese ancho.
 */
const ANCHO_MOVIL = 460;
const ESCALA_REGALO_MOVIL = ANCHO_MOVIL / 540;
/** Celular: margen sobre el formulario (bajo el medallón del arco, que allí sube) y separación del regalo. */
const ARRIBA_MOVIL = 62;
const SEPARACION_MOVIL = 8;
/**
 * Celular: alto (sin escalar) del lienzo con el formulario medido + separación + regalo. Si no cabe en la pantalla, el
 * lienzo se achica para que formulario y regalo se vean juntos, pero no menos de PISO_MOVIL de la escala por ancho:
 * con muchos campos (datos de registro vacíos) en un celular bajo, el regalo queda debajo (se llega desplazándose) antes que
 * volver ilegible el formulario.
 */
const altoMovil = (altoForm: number) =>
  altoForm + SEPARACION_MOVIL + 368 * ESCALA_REGALO_MOVIL;
const PISO_MOVIL = 0.8;
/** Celular: alto aproximado del formulario antes de medirlo (sin datos de registro que pedir, con todo activo). */
const FORM_MOVIL_INICIAL = 760;
const cajaDelLibro = (ancho: number, alto: number) => ({
  ancho: Math.min(((alto - 96) * 9) / 16, ancho - 32, 472.5),
  alto: Math.min(alto - 96, ((ancho - 32) * 16) / 9, 840)
});
const LIMITE_MOVIL = 768;

/** Escala del lienzo para que quepa en la sección (nunca mayor que el diseño) y si se apila en una columna. */
function useEscala(ref: RefObject<HTMLElement | null>) {
  // `movil` arranca ya bien (el observador corrige después la medida exacta): si empezara en false,
  // el primer render en el celular montaría las mariposas de escritorio y las descargaría.
  const [medida, setMedida] = useState(() => ({
    escala: 1,
    movil: document.documentElement.clientWidth < LIMITE_MOVIL,
    ancho: 0,
    alto: 0,
    disponible: 0
  }));
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => {
      const { width, height } = e.contentRect;
      // En el celular manda el ancho del libro, salvo que formulario y regalo no quepan juntos en la pantalla.
      // Alto fijo de la pantalla (vea fijarAltoPantalla): no cambia al desplazarse aunque se oculte la barra.
      const altoPantalla = altoDePantalla();
      const caja = cajaDelLibro(width, altoPantalla);
      // En PC esta escala supone el lienzo de ALTO; el componente la corrige con el alto real (vea escalaPC).
      setMedida(
        width < LIMITE_MOVIL
          ? // Celular: `escala` es la del ancho del libro; el componente la reduce si formulario + regalo no caben en `disponible`
            {
              escala: caja.ancho / ANCHO_MOVIL,
              movil: true,
              ancho: width,
              alto: height,
              disponible: altoPantalla - ARRIBA_MOVIL - 10
            }
          : {
              escala: Math.min(
                1,
                (height - MARGEN_SUP - 24) / ALTO,
                (width - 32) / ANCHO
              ),
              movil: false,
              ancho: width,
              alto: height,
              disponible: 0
            }
      );
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return medida;
}

/**
 * Alto real (sin escalar) del lienzo: el formulario cambia de alto según lo que se elija. `modo` vuelve a medir
 * si el lienzo cambia de elemento (celular ↔ PC).
 */
function useAltoLienzo(activo: boolean, modo: unknown) {
  const ref = useRef<HTMLDivElement>(null);
  const [alto, setAlto] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!activo || !el) return;
    // Caja completa (con relleno: el pie del lienzo de PC), no solo el contenido
    const ro = new ResizeObserver(([e]) =>
      setAlto(
        e.borderBoxSize?.[0]?.blockSize ??
          (e.target as HTMLElement).offsetHeight
      )
    );
    ro.observe(el);
    return () => ro.disconnect();
  }, [activo, modo]);
  return [ref, alto] as const;
}

/** Sonidos de la entrada (s desde que la sección entra en pantalla). */
function useSonidos(
  visto: boolean,
  enPantalla: RefObject<boolean>,
  movil: boolean
) {
  useEffect(() => {
    if (!visto) return;
    const timers: number[] = [];
    const en = (s: number, f: () => void) =>
      timers.push(
        window.setTimeout(() => {
          if (enPantalla.current) f();
        }, s * 1000)
      );
    en(0.3, () => polvoDeHada({ dur: 0.9, panDesde: -0.6, panHasta: -0.1 })); // título del formulario
    if (!movil) en(1.25, () => rosasVuelan({ pan: 0.4 })); // las rosas descubren el regalo (no en el celular)
    if (!movil) {
      en(1.2, () => desenrollar({ dur: 1.3, pan: 0.4 })); // pergamino de "Te esperamos" (no en el celular)
      en(2.2, () => carruaje({ dur: 1.7, pan: 0.45 })); // llega el carruaje
    }
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [visto, enPantalla, movil]);
}

/** Mariposas a cada lado de la sección: las primeras de VUELOS_IZQ/DER. */
const MARIPOSAS_POR_LADO = 2;

function Enjambre({
  vuelos,
  style
}: {
  vuelos: Vuelo[];
  style: CSSProperties;
}) {
  return (
    <div className='absolute' style={style}>
      {vuelos.map((v) => (
        <div
          key={v.path}
          className='absolute top-0 left-0'
          style={{
            width: v.w,
            height: v.h,
            animation: `${v.path} ${v.dur} ease-in-out ${v.delay} infinite`
          }}
        >
          <div
            className='relative size-full perspective-[160px]'
            style={{ animation: 'hTilt 3.2s ease-in-out infinite alternate' }}
          >
            <Mariposa src={img.mariposa} flap={v.flap} />
          </div>
        </div>
      ))}
    </div>
  );
}

/** Fondo: luz, arco, nubes, ramos, mariposas y destellos. */
function Decoracion({ movil }: { movil: boolean }) {
  const pausa = usePausaFueraDePantalla<HTMLDivElement>();
  return (
    <div
      ref={pausa}
      aria-hidden='true'
      className='pointer-events-none absolute inset-0'
    >
      {/* Viñeteado: se desvanece arriba para empatar con el borde inferior de la sección anterior */}
      <div
        className='absolute inset-0'
        style={{
          background:
            'radial-gradient(ellipse 70% 85% at 50% 48%, rgba(255, 246, 249, 0.75) 0%, rgba(255, 246, 249, 0.2) 45%, rgba(200, 90, 135, 0.22) 100%)',
          maskImage:
            'linear-gradient(to top, #000 calc(100% - 240px), transparent)'
        }}
      />
      <div
        className={`absolute ${movil ? 'top-8.5' : 'top-17.5'} bottom-10 left-[calc(50%-480px)] w-240 rounded-[480px_480px_28px_28px] border-[1.5px] border-[rgba(196,98,138,0.55)]`}
        style={{
          boxShadow:
            'inset 0 0 0 10px rgba(255, 255, 255, 0.22), inset 0 0 0 11.5px rgba(196, 98, 138, 0.35)',
          background:
            'radial-gradient(ellipse at 50% 35%, rgba(255, 250, 252, 0.7), rgba(255, 250, 252, 0.15) 70%)'
        }}
      />
      <img
        loading='lazy'
        decoding='async'
        src={img.mono}
        alt=''
        className={`absolute ${movil ? 'top-[26px]' : 'top-[62px]'} left-[calc(50%-17px)] h-[36px] w-[34px]`}
      />
      <img
        loading='lazy'
        decoding='async'
        src={img.nube}
        alt=''
        className='absolute -bottom-[3%] -left-[4%] w-[min(25vw,360px)] opacity-95'
      />
      <div className='absolute bottom-[2%] left-[1.5%] w-[min(16vw,230px)] rotate-8'>
        <img
          loading='lazy'
          decoding='async'
          src={img.decorIzq}
          alt=''
          className='w-full origin-[20%_80%] drop-shadow-[0_12px_16px_rgba(122,46,80,0.22)]'
          style={{ animation: 'hSway 11s ease-in-out infinite' }}
        />
      </div>
      <img
        loading='lazy'
        decoding='async'
        src={img.nube}
        alt=''
        className='absolute -bottom-[5%] -left-[2%] w-[min(16vw,230px)]'
        style={{ transform: 'scaleX(-1)' }}
      />
      <img
        loading='lazy'
        decoding='async'
        src={img.nube}
        alt=''
        className='absolute -right-[4%] -bottom-[4%] w-[min(24vw,345px)] opacity-95'
        style={{ transform: 'scaleX(-1)' }}
      />
      <div className='absolute right-[1.5%] bottom-[2%] w-[min(16vw,230px)] -rotate-8'>
        <img
          loading='lazy'
          decoding='async'
          src={img.decorDer}
          alt=''
          className='w-full origin-[80%_80%] drop-shadow-[0_12px_16px_rgba(122,46,80,0.22)]'
          style={{ animation: 'hSway 10s ease-in-out infinite' }}
        />
      </div>
      {/* En el celular no se montan: las mariposas recargan la animación y los destellos quedan tapados por las tarjetas */}
      {!movil && (
        <>
          {/* En su propia capa (z-3): por encima de las nubes de arriba (z-1) y de la costura (CosturaNubes, z-2) */}
          <div className='absolute inset-0 z-3'>
            <Enjambre
              vuelos={VUELOS_IZQ.slice(0, MARIPOSAS_POR_LADO)}
              style={{ left: '1%', top: '22%', width: '5%', height: '40%' }}
            />
            <Enjambre
              vuelos={VUELOS_DER.slice(0, MARIPOSAS_POR_LADO)}
              style={{ left: '94%', top: '20%', width: '5%', height: '30%' }}
            />
          </div>
          {DESTELLOS.map(([pos, size, dur, delay], i) => (
            <Destello
              key={i}
              symbol='hSpark'
              style={{
                ...pos,
                width: size,
                height: size,
                animation: `hTwinkle ${dur} ease-in-out ${delay} infinite`
              }}
            />
          ))}
        </>
      )}
      {/* Nubes de arriba (volteadas) */}
      <div className='absolute inset-0 z-1'>
        <img
          loading='lazy'
          decoding='async'
          src={img.nube}
          alt=''
          className='absolute -left-[4%] top-[calc(-0.05*max(720px,var(--alto-pantalla)))] w-[min(25vw,360px)] opacity-95'
          style={{ transform: 'scaleY(-1)' }}
        />
        <img
          loading='lazy'
          decoding='async'
          src={img.nube}
          alt=''
          className='absolute -left-[2%] top-[calc(-0.09*max(720px,var(--alto-pantalla)))] w-[min(16vw,230px)]'
          style={{ transform: 'scale(-1,-1)' }}
        />
        <img
          loading='lazy'
          decoding='async'
          src={img.nube}
          alt=''
          className='absolute -right-[4%] top-[calc(-0.06*max(720px,var(--alto-pantalla)))] w-[min(24vw,345px)] opacity-95'
          style={{ transform: 'scale(-1,-1)' }}
        />
      </div>
    </div>
  );
}

/** Ícono en círculo rosado (regalo, Yape, fecha, hora, lugar). */
function Icono({ children }: { children: ReactNode }) {
  return (
    <span className='grid size-7 flex-none place-items-center rounded-full bg-[#FBE3EC] shadow-[inset_0_0_0_1px_#EBB8C9]'>
      <svg
        width='16'
        height='16'
        viewBox='0 0 24 24'
        aria-hidden='true'
        fill='none'
        stroke='#9E3561'
        strokeWidth='1.7'
        strokeLinecap='round'
        strokeLinejoin='round'
      >
        {children}
      </svg>
    </span>
  );
}

function Dato({
  icono,
  children,
  tam = 16
}: {
  icono: ReactNode;
  children: ReactNode;
  tam?: number;
}) {
  return (
    <div className='flex items-center gap-2'>
      <Icono>{icono}</Icono>
      <span
        className='font-cormorant leading-[1.15] font-bold text-[#6B2440]'
        style={{ fontSize: tam }}
      >
        {children}
      </span>
    </div>
  );
}

/** Reglas de los campos que el invitado completa: devuelven el mensaje si algo falta o no es válido. */
/** Largo máximo del mensaje para la quinceañera. */
const LARGO_MENSAJE = 150;
const REGLAS: Record<string, (v: string) => string | null> = {
  edad: (v) => {
    if (!v) return 'Cuéntanos tu edad';
    const n = Number(v);
    return Number.isInteger(n) && n >= 1 && n <= 120
      ? null
      : 'Escribe una edad entre 1 y 120';
  },
  ...REGLAS_DATOS,
  alergias: (v) => (v.length > 120 ? 'Máximo 120 caracteres' : null),
  mensaje: (v) =>
    v.length > LARGO_MENSAJE ? `Máximo ${LARGO_MENSAJE} caracteres` : null,
  consentimiento: (v) =>
    v ? null : 'Necesitamos tu autorización para registrar tu respuesta',
  canal_confirmacion: (v) =>
    v === 'whatsapp' || v === 'correo'
      ? null
      : 'Elige dónde quieres recibir tu código y tu confirmación'
};
/** Orden en que aparecen en el formulario (para enfocar el primero que falte). */
const ORDEN_CAMPOS = [
  'nombres',
  'ap_paterno',
  'ap_materno',
  'edad',
  'dni',
  'alergias',
  'mensaje',
  'canal_confirmacion',
  'consentimiento'
];

/** Obligatorios para el "sí" según una verificación (`datos_faltantes_si_asiste`; backend anterior: `datos_faltantes`). */
const siAsisteDe = (v: {
  datos_faltantes?: unknown;
  datos_faltantes_si_asiste?: unknown;
}) =>
  datosFaltantes(
    Array.isArray(v.datos_faltantes_si_asiste)
      ? v.datos_faltantes_si_asiste
      : v.datos_faltantes
  );

/** La verificación con código aún sirve (se llama solo al enviar, fuera del render). */
const vigente = (vence: number) => vence > Date.now();

/** Nombre de cada medio de confirmación. */
const NOMBRE_CANAL: Record<Canal, string> = {
  whatsapp: 'WhatsApp',
  correo: 'Correo'
};

/** Globito bajo el campo con lo que falta, con una flechita que apunta al campo. */
/** Alergias y mensaje, configurables en el panel (activo / obligatorio). */
type PropsCampoLibre = {
  obligatorio?: boolean;
  /** Copia invisible (formulario cerrado, vea `campos` en Formulario): sin nombre, id ni eventos. */
  medidor?: boolean;
  className?: string;
  validacion?: {
    name: string;
    'aria-invalid'?: boolean;
    'aria-describedby'?: string;
    onFocus: () => void;
    onBlur: (e: { currentTarget: { value: string } }) => void;
    onChange: (e: { currentTarget: { value: string } }) => void;
  };
  aviso?: string;
};
const etiquetaLibre = (obligatorio?: boolean) =>
  obligatorio ? (
    ' *'
  ) : (
    <>
      {' '}
      <em>(opcional)</em>
    </>
  );

function CampoAlergias({
  obligatorio,
  medidor,
  validacion,
  aviso,
  className = ''
}: PropsCampoLibre) {
  return (
    <div className={`xf-field min-w-0 ${className}`}>
      <label className='xf-label' htmlFor={medidor ? undefined : 'alergias'}>
        Alergias<span className='xf-solo-pc'> o restricciones</span>
        {etiquetaLibre(obligatorio)}
      </label>
      <input
        className='xf-input'
        id={medidor ? undefined : 'alergias'}
        type='text'
        required={obligatorio}
        tabIndex={medidor ? -1 : undefined}
        placeholder={
          obligatorio
            ? 'Si no tienes, escribe «Ninguna»'
            : 'Ej.: mariscos, sin gluten'
        }
        maxLength={120}
        {...(medidor ? {} : validacion)}
      />
      {!medidor && <Aviso campo='alergias' texto={aviso} />}
    </div>
  );
}

function CampoMensaje({
  obligatorio,
  medidor,
  validacion,
  aviso,
  largo = 0,
  onLargo
}: PropsCampoLibre & { largo?: number; onLargo?: (n: number) => void }) {
  return (
    <div className='xf-field'>
      <div className='flex items-baseline justify-between gap-2'>
        <label className='xf-label' htmlFor={medidor ? undefined : 'mensaje'}>
          Unas palabras para {QUINCEANERA.nombre}
          {etiquetaLibre(obligatorio)}
        </label>
        <span
          aria-live={medidor ? undefined : 'polite'}
          className={`font-cormorant text-[13px] italic ${largo >= LARGO_MENSAJE ? 'font-bold text-[#A3305F]' : 'text-[#A9798C]'}`}
        >
          {largo}/{LARGO_MENSAJE}
        </span>
      </div>
      <textarea
        className='xf-input'
        id={medidor ? undefined : 'mensaje'}
        rows={2}
        required={obligatorio}
        tabIndex={medidor ? -1 : undefined}
        placeholder='Escríbele un deseo para su gran noche…'
        maxLength={LARGO_MENSAJE}
        {...(medidor ? {} : validacion)}
        onInput={(e) => onLargo?.(e.currentTarget.value.length)}
      />
      {!medidor && <Aviso campo='mensaje' texto={aviso} />}
    </div>
  );
}

const CORAZON =
  'M12 21s-7.5-4.6-9.5-9.2C1.2 8.6 3.3 5 6.8 5c2.1 0 3.6 1.2 5.2 3 1.6-1.8 3.1-3 5.2-3 3.5 0 5.6 3.6 4.3 6.8C19.5 16.4 12 21 12 21z';

/**
 * Modal para confirmar que no asistirá: explica qué pasa al confirmar y permite dejar un mensaje.
 * Se muestra en un portal (fuera del lienzo escalado) para que siempre tenga su tamaño real.
 */
function ModalNoAsistire({
  onConfirmar,
  onVolver,
  yaConfirmo = false,
  sinMensaje = false
}: {
  onConfirmar: (mensaje: string) => void;
  onVolver: () => void;
  /** Había confirmado que asistía. */
  yaConfirmo?: boolean;
  /** El panel desactivó el mensaje: no se pide. */
  sinMensaje?: boolean;
}) {
  const [mensaje, setMensaje] = useState('');
  const volver = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    volver.current?.focus();
    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && onVolver();
    window.addEventListener('keydown', tecla);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', tecla);
      document.body.style.overflow = overflow;
    };
  }, [onVolver]);

  const esquina = (transform: string, pos: string) => (
    <img
      loading='lazy'
      decoding='async'
      src={conf.esquinaDorada}
      alt=''
      aria-hidden='true'
      className={`absolute size-9 max-sm:size-7 ${pos}`}
      style={{ transform }}
    />
  );
  return createPortal(
    <div
      className='fixed inset-0 z-50 flex items-center justify-center bg-[rgba(110,40,70,0.38)] p-4 backdrop-blur-[3px] max-sm:p-2.5'
      style={{ animation: 'fIn .25s ease both' }}
      onClick={(e) => e.target === e.currentTarget && onVolver()}
    >
      <div
        role='dialog'
        aria-modal='true'
        aria-labelledby='no-asistire-titulo'
        aria-describedby='no-asistire-texto'
        className='relative w-full max-w-115 rounded-lg border-[1.5px] border-[#E7B7C7] px-10 pt-8 pb-7 text-center max-sm:px-6 max-sm:pt-7 max-sm:pb-6 shadow-[0_22px_46px_rgba(110,40,70,0.32),inset_0_0_0_1px_rgba(255,255,255,0.8)]'
        style={{
          background: 'linear-gradient(180deg, #FFFBF6, #FFF4F0)',
          animation: 'fPop .45s cubic-bezier(.2,.9,.3,1.2) both'
        }}
      >
        <div
          aria-hidden='true'
          className='pointer-events-none absolute inset-2 rounded-sm border border-[rgba(201,138,162,0.55)]'
        />
        {esquina('none', 'top-2.5 left-2.5')}
        {esquina('scaleX(-1)', 'top-2.5 right-2.5')}
        {esquina('scaleY(-1)', 'bottom-2.5 left-2.5')}
        {esquina('scale(-1,-1)', 'right-2.5 bottom-2.5')}
        <h3
          id='no-asistire-titulo'
          className='m-0 font-pinyon text-[38px] leading-[1.1] font-normal text-ciruela max-sm:text-[33px]'
        >
          ¿No podrás acompañarnos?
        </h3>
        <img
          loading='lazy'
          decoding='async'
          src={img.divisor}
          alt=''
          aria-hidden='true'
          className='mx-auto mt-0.5 h-6 w-42.5'
        />
        <p
          id='no-asistire-texto'
          className='mx-auto mt-3 mb-0 max-w-90 font-cormorant text-[18px] leading-snug font-semibold text-[#5E2A3F]'
        >
          {yaConfirmo ? (
            <>
              Tu asistencia está confirmada. Si continúas, la cambiaremos a{' '}
              <b className='text-ciruela'>no asistirás</b> a los XV años de{' '}
              {QUINCEANERA.nombre} y la familia liberará tu lugar. Antes
              verificaremos que eres tú con un código.
            </>
          ) : (
            <>
              Al confirmar, registraremos que{' '}
              <b className='text-ciruela'>no asistirás</b> a los XV años de{' '}
              {QUINCEANERA.nombre}. No necesitas llenar el resto del formulario:
              solo verificaremos que eres tú con un código.
            </>
          )}
        </p>
        <p className='mx-auto mt-2 mb-0 max-w-90 font-cormorant text-[15px] leading-snug text-[#8A5A6E] italic'>
          Si luego cambias de opinión, podrás volver a responder desde aquí.
        </p>
        {!sinMensaje && (
          <div className='xf-field mt-4 text-left'>
            <label className='xf-label' htmlFor='mensaje_no'>
              Mensaje para {QUINCEANERA.nombre} <em>(opcional)</em>
            </label>
            <input
              className='xf-input'
              id='mensaje_no'
              type='text'
              placeholder='Unas palabras para ella…'
              maxLength={LARGO_MENSAJE}
              value={mensaje}
              onChange={(e) => setMensaje(e.target.value)}
            />
          </div>
        )}
        <div className='xf-botones mt-5 flex flex-wrap items-center justify-center gap-3'>
          <button
            ref={volver}
            type='button'
            onClick={onVolver}
            className='h-11 cursor-pointer rounded-full border-[1.5px] border-[#E2B3C4] bg-white/80 px-6 font-cinzel text-[12px] font-bold tracking-[.12em] text-ciruela transition-colors hover:border-[#C2577F] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#C2577F]'
          >
            Volver
          </button>
          <button
            type='button'
            onClick={() => onConfirmar(sinMensaje ? '' : mensaje.trim())}
            className='xf-btn h-11! px-6! text-[12px]!'
          >
            <Brillo />
            No podré asistir
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}

/** Formulario de confirmación. Aún sin envío a un servidor: valida y muestra el agradecimiento. */
function Formulario({
  onReservado,
  pc = false
}: {
  onReservado?: (alto: number) => void;
  /** Lienzo de PC (no el del celular). */ pc?: boolean;
}) {
  const [asiste, setAsiste] = useState<boolean | null>(null);
  const [lazo, setLazo] = useState<'atado' | 'soltando' | 'suelto'>('atado');
  const [estado, setEstado] = useState<'editando' | 'enviando' | 'enviado'>(
    'editando'
  );
  /** Modal de "no podré asistir": guarda la respuesta que había antes, para volver a ella si se cancela. */
  const [confirmarNo, setConfirmarNo] = useState<{
    antes: boolean | null;
  } | null>(null);
  const primeraOpcion = useRef<HTMLInputElement>(null);
  const formulario = useRef<HTMLFormElement>(null);
  /** Datos que vinieron cifrados en el enlace: esos campos quedan bloqueados; el resto se completa a mano. */
  const inv = useInvitado();
  /**
   * Campos que Django exigió al rechazar un "si" (400 con `errores.<campo>`, o 409 `datos_incompletos` al reutilizar la
   * confirmación anterior) sin que el formulario los pidiera: el anfitrión cambió Ajustes con la página abierta, o un
   * backend anterior no manda `datos_faltantes_si_asiste`. Se muestran y se exigen (Django manda), aun las alergias
   * o el mensaje que la invitación traía desactivados.
   */
  const [faltanAdemas, setFaltanAdemas] = useState<
    (DatoFaltante | 'alergias' | 'mensaje')[]
  >([]);
  /** Datos de registro que envió en esta visita: ya no se piden y no hace falta ir a /datos por ellos. */
  const [completadosAqui, setCompletadosAqui] = useState<DatoFaltante[]>([]);
  const apellidoInactivo = (d: DatoFaltante) =>
    (d === 'ap_paterno' && !!inv.sinApPaterno) ||
    (d === 'ap_materno' && !!inv.sinApMaterno);
  /**
   * Regla única (sin modos de registro): el formulario pide lo que está vacío. Obligatorio: `datos_faltantes_si_asiste`
   * (o lo que Django reclamó con un 400), siempre, aunque la invitación diga que ese apellido está desactivado: Django
   * nunca lista uno inactivo. Opcional: `datos_opcionales`, sin un apellido desactivado. Nunca lo ya enviado.
   */
  const falta = (d: DatoFaltante) =>
    (!!inv.datosFaltantesSiAsiste?.includes(d) || faltanAdemas.includes(d)) &&
    !completadosAqui.includes(d);
  const opcional = (d: DatoFaltante) =>
    !falta(d) &&
    !!inv.datosOpcionales?.includes(d) &&
    !apellidoInactivo(d) &&
    !completadosAqui.includes(d);
  const pedir = (d: DatoFaltante) => falta(d) || opcional(d);
  /** Obligatorios para el "sí" que aún no envió (los de la invitación o los de la última verificación). */
  const faltanParaSi = (inv.datosFaltantesSiAsiste ?? []).filter(
    (d) => !completadosAqui.includes(d)
  );
  /** Alergias y mensaje: como los configuró el panel, salvo que Django los haya exigido (entonces, activos y obligatorios). */
  const conAlergias = !inv.sinAlergias || faltanAdemas.includes('alergias');
  const conMensaje = !inv.sinMensaje || faltanAdemas.includes('mensaje');
  const alergiasObligatorio =
    !!inv.alergiasObligatorio || faltanAdemas.includes('alergias');
  const mensajeObligatorio =
    !!inv.mensajeObligatorio || faltanAdemas.includes('mensaje');
  /** Campos que no se muestran (ni se validan ni se envían): datos que no se piden, alergias o mensaje desactivados. */
  const bloqueado: Record<string, boolean> = Object.fromEntries(
    DATOS_FALTANTES.map((d) => [d, !pedir(d)])
  );
  // Alergias y mensaje que el panel desactivó: no se muestran, no se validan ni se envían.
  bloqueado.alergias = !conAlergias;
  bloqueado.mensaje = !conMensaje;
  // Correo y celular: los registra el anfitrión en el panel; no se piden y nunca se envían.
  for (const c of DATOS_CONTACTO) bloqueado[c] = true;
  /**
   * Medios por los que puede recibir la confirmación: los que tiene la invitación (vienen enmascarados).
   * Se le pregunta cuál prefiere (`canal_confirmacion`); con uno solo, ya viene elegido. Por ahí mismo se le envía el código de verificación.
   */
  const canales = (['correo', 'whatsapp'] as const).filter(
    (c) => inv.contacto?.[c]
  );
  const destino = (c: Canal) =>
    c === 'whatsapp'
      ? `+51 ${inv.contacto?.whatsapp}`
      : (inv.contacto?.correo ?? '');

  const elegir = (valor: boolean) => {
    if (!valor) {
      // No se desata el lazo: primero se confirma en el modal.
      setConfirmarNo({ antes: asiste });
      setAsiste(false);
      return;
    }
    setAsiste(true);
    if (lazo !== 'atado') return;
    setLazo('soltando');
    candado({ retraso: 0.05 });
    centelleo({ retraso: 0.3, pan: -0.35 });
    window.setTimeout(() => setLazo('suelto'), 650);
  };

  const codigo = useCodigoInvitacion();
  /**
   * Medio ya elegido para recibir el código y la confirmación: el que marcó en el formulario o con el que pidió un
   * código antes (se recuerda por invitación en este navegador); si no, el que el backend tiene como preferido (eligió
   * en otro dispositivo o antes de recordarlo aquí); con un solo medio, ese. Con él, los modales de verificación envían el
   * código directo; sin él, preguntan por dónde.
   */
  const [canalGuardado, setCanalGuardado] = useState<Canal | null>(() =>
    canalInicial(codigo, canales, inv.canalPreferido)
  );
  const recordarCanal = (c: Canal) => {
    setCanalGuardado(c);
    guardarCanal(codigo, c);
  };
  const [errorEnvio, setErrorEnvio] = useState<string | null>(null);
  /**
   * Envía la respuesta a Django. Los datos bloqueados (los que vinieron de la API) no se envían: Django ya los tiene
   * por el código; solo van los campos que el invitado completó o eligió.
   */
  /**
   * Verificación por código (OTP): da el permiso para responder. Se reutiliza mientras esté vigente; se olvida si
   * Django avisa que ya se usó (`otp_vigente: false`) o lo rechaza (401), y entonces se pide otro código.
   */
  const [verificacion, setVerificacion] = useState<Verificacion | null>(null);
  /** Última verificación hecha: sus datos y su canal se siguen mostrando en la tarjeta aunque el permiso ya se haya usado. */
  const [verificada, setVerificada] = useState<Verificacion | null>(null);
  const guardarVerificacion = (v: Verificacion) => {
    recordarCanal(v.canal);
    setVerificacion(v);
    setVerificada(v);
    // Lo que Django exige hoy (el anfitrión pudo cambiar Ajustes con la página abierta): reemplaza las listas del GET.
    actualizarFaltantes(v);
  };
  /**
   * Tras verificar, si el "sí" con formulario va sin un obligatorio que la página no pedía, no se envía para recibir
   * un 400: el campo aparece (ya está en las listas nuevas), marcado, y se le pide. Lo escrito se conserva.
   */
  const faltaAlgoNuevo = (
    datos: Record<string, FormDataEntryValue>,
    v: Verificacion
  ) => {
    if (datos.asistencia !== 'si' || !String(datos.edad ?? '').trim())
      return false;
    const nuevos = siAsisteDe(v).filter(
      (d) => !completadosAqui.includes(d) && !String(datos[d] ?? '').trim()
    );
    if (!nuevos.length) return false;
    setErrores(
      Object.fromEntries(nuevos.map((d) => [d, REGLAS_DATOS[d]('') ?? '']))
    );
    setFaltan(true);
    setPorEnfocar(
      ORDEN_CAMPOS.find((c) => (nuevos as string[]).includes(c)) ?? null
    );
    return true;
  };
  /**
   * Respuesta rechazada por permiso usado o vencido (401 con `pedir_otp`): se conserva lo que escribió, se muestra el
   * aviso de Django y, tras verificar un código nuevo, se reenvía la misma respuesta.
   */
  const [reverificar, setReverificar] = useState<{
    datos: Record<string, FormDataEntryValue>;
    aviso: string;
    contacto?: { whatsapp?: string | null; correo?: string | null };
  } | null>(null);
  /** Ya respondió: al volver a abrir el enlace (viene de la API) o recién ahora. */
  const [respondida, setRespondida] = useState<'si' | 'no' | null>(
    inv.respuesta?.asistencia ?? null
  );
  /**
   * Medio para el código en los modales. Quien ya respondió eligió uno, aunque no lo sepamos aquí (respondió en otro
   * dispositivo o app, que no comparten lo guardado, y el backend aún no devuelve `canal_preferido`): no se le vuelve
   * a preguntar; se usa WhatsApp (o el único medio) y desde el código puede pasarse al otro. No se envía como
   * `canal_confirmacion`: no cambia su preferencia en el backend.
   */
  const canalCodigo =
    canalGuardado ??
    (respondida
      ? canales.includes('whatsapp')
        ? 'whatsapp'
        : (canales[0] ?? null)
      : null);
  /** Detalle de su respuesta (edad, alergias, mensaje): lo conocemos al enviarla o tras verificar. */
  const [detalle, setDetalle] = useState<DetalleRespuesta | null>(null);
  const [verDatos, setVerDatos] = useState(false);
  /** Quien dijo "no podré asistir" puede volver al formulario y confirmar (vuelve con el candado cerrado). */
  const volverAResponder = () => {
    setRespondida(null);
    setDetalle(null);
    setEstado('editando');
    setAsiste(null);
    setLazo('atado');
    setErrores({});
    setFaltan(false);
    setErrorEnvio(null);
  };
  /** Apellido materno que escribió al responder (si la invitación no lo tenía), para mostrar su nombre completo. */
  const [nombreEnviado, setNombreEnviado] = useState<{
    nombres?: string;
    ap_paterno?: string;
    ap_materno?: string;
  }>({});
  /** Guarda el nombre y los apellidos que escribió en la respuesta (si la invitación no los tenía). */
  const recordarNombre = (r: RespuestaApi) =>
    setNombreEnviado((antes) => ({
      nombres: r.nombres || antes.nombres,
      ap_paterno: r.ap_paterno || antes.ap_paterno,
      ap_materno: r.ap_materno || antes.ap_materno
    }));
  /** Nombre completo para mostrar: el de la invitación o lo que escribió; sin ninguno, el genérico. */
  const nombreCompleto =
    [
      nombreEnviado.nombres || inv.nombres,
      nombreEnviado.ap_paterno || inv.apPaterno,
      nombreEnviado.ap_materno || inv.apMaterno
    ]
      .filter(Boolean)
      .join(' ') || INVITADO_GENERICO;
  /** Para la ficha "Tus datos": nombres, y los apellidos en un renglón (sin el materno si el panel lo desactivó). */
  const nombresFicha = nombreEnviado.nombres || inv.nombres;
  const apellidosFicha = [
    nombreEnviado.ap_paterno || inv.apPaterno,
    inv.sinApMaterno ? null : nombreEnviado.ap_materno || inv.apMaterno
  ]
    .filter(Boolean)
    .join(' ');
  /**
   * Datos con los que confirmó ("si") en esta visita: si luego dice que no y vuelve a confirmar, se reenvían tal cual
   * en vez de pedírselos otra vez.
   */
  const [confirmacionAnterior, setConfirmacionAnterior] = useState<Record<
    string,
    string
  > | null>(null);
  /** Por dónde se le envió la confirmación (null: no sabemos si salió; entonces no se le dice nada). */
  const [canalAviso, setCanalAviso] = useState<Canal | null>(null);
  /**
   * Ya tiene datos registrados: los envió en esta visita, o Django avisa que confirmó antes (`datos_registrados`) y
   * reutiliza los de su última confirmación si el "si" llega sin ellos.
   */
  const tieneDatos = !!confirmacionAnterior || !!inv.datosRegistrados;
  /**
   * Se reutilizan sus datos solo si no le falta ningún obligatorio: con uno vacío (p. ej. el anfitrión volvió
   * obligatorio el DNI después), Django respondería 409 `datos_incompletos` y /datos no le pide nada a quien dijo que no.
   */
  const reusar = tieneDatos && !faltanParaSi.length;
  /** Sin datos registrados: vuelve al formulario con «¡Ahí estaré!» ya elegido (el lazo se desata como al tocarlo). */
  const confirmarConFormulario = () => {
    volverAResponder();
    setAsiste(true);
    setLazo('soltando');
    candado({ retraso: 0.05 });
    centelleo({ retraso: 0.3, pan: -0.35 });
    window.setTimeout(() => setLazo('suelto'), 650);
  };
  /**
   * "¡Sí podré asistir!" después de haber dicho que no:
   * - con datos registrados, pide el código (OTP) y al verificarse actualiza la asistencia de inmediato (reenvía los
   *   de esta visita; si no los tenemos, Django reutiliza los de su última confirmación);
   * - sin datos, abre el formulario con «¡Ahí estaré!» elegido, sin código: se pide al enviarlo, como la primera vez.
   */
  const [reconfirmar, setReconfirmar] = useState(false);
  const siPodreAsistir = () => {
    setErrorEnvio(null);
    if (reusar) setReconfirmar(true);
    else confirmarConFormulario();
  };
  /** Con algún obligatorio vacío no se puede reutilizar su confirmación: se abre el formulario, que lo pide. */
  const pedirDatosParaSi = () => {
    confirmarConFormulario();
    setErrorEnvio(
      'Necesitamos que completes tus datos para confirmar tu asistencia.'
    );
  };
  const alVerificarReconfirmacion = (v: Verificacion) => {
    guardarVerificacion(v);
    setReconfirmar(false);
    // Django dice qué le falta hoy: si es algo, no se reutiliza (respondería 409) y el permiso queda para el formulario.
    if (siAsisteDe(v).some((d) => !completadosAqui.includes(d)))
      return pedirDatosParaSi();
    void registrar(
      { ...(confirmacionAnterior ?? {}), asistencia: 'si' },
      v.token
    );
  };
  /**
   * 410 `plazo_vencido` al enviar: se cierran los modales de responder y, si estaba en el formulario (p. ej.
   * "¡Sí podré asistir!" tras un "no"), vuelve a la tarjeta de su respuesta registrada (sin respuesta, App ya muestra
   * "Tu invitación expiró" y esto no se ve).
   */
  const cerrarPorPlazo = () => {
    setConfirmarNo(null);
    setPorEnviar(null);
    setReverificar(null);
    setReconfirmar(false);
    setVerTutor(false);
    const registrada = inv.respuesta?.asistencia;
    if (!registrada) return;
    setRespondida((r) => r ?? registrada);
    setAsiste(null);
    setLazo('atado');
    setErrores({});
    setFaltan(false);
    setErrorEnvio(null);
  };
  const registrar = async (
    datos: Record<string, FormDataEntryValue>,
    token: string
  ) => {
    const respuesta: RespuestaApi = {
      codigo,
      asistencia: datos.asistencia === 'no' ? 'no' : 'si'
    };
    for (const [campo, valor] of Object.entries(datos)) {
      if (campo === 'asistencia' || bloqueado[campo]) continue;
      const v = String(valor).trim();
      if (v) respuesta[campo] = v;
    }
    setErrorEnvio(null);
    setEstado('enviando');
    try {
      const r = await enviarRespuesta(respuesta, token);
      // El permiso ya se usó: un cambio de respuesta tendrá que pedir otro código.
      if (r?.otp_vigente === false) setVerificacion(null);
      // Por dónde salió la confirmación: lo dice Django (`confirmacion`, pedido en
      // docs/PEDIDO-BACKEND-CANAL-CONFIRMACION.md); si aún no lo informa, el medio elegido o el del código.
      const pedido =
        respuesta.canal_confirmacion === 'whatsapp' ||
        respuesta.canal_confirmacion === 'correo'
          ? respuesta.canal_confirmacion
          : null;
      setCanalAviso(
        r?.confirmacion
          ? r.confirmacion.enviada
            ? r.confirmacion.canal
            : null
          : (pedido ?? verificada?.canal ?? null)
      );
      // Por donde le llegó la confirmación es su medio de ahí en adelante.
      if (r?.confirmacion?.enviada) recordarCanal(r.confirmacion.canal);
      setEstado('enviado');
      setRespondida(respuesta.asistencia);
      // También en el estado global: pasado el plazo, quien respondió ve su respuesta (no el aviso de expirada).
      marcarRespuesta(respuesta.asistencia);
      recordarNombre(respuesta);
      // Datos que le faltaban y acaba de enviar: ya no se piden y la tarjeta de sus datos los muestra.
      const enviados = DATOS_FALTANTES.filter((d) => respuesta[d]);
      if (enviados.length)
        setCompletadosAqui((antes) => [
          ...antes,
          ...enviados.filter((d) => !antes.includes(d))
        ]);
      const dni = respuesta.dni;
      if (dni)
        setVerificada(
          (v) =>
            v && {
              ...v,
              datos: {
                ...v.datos,
                tipo_doc: v.datos.tipo_doc ?? 'DNI',
                documento: dni
              }
            }
        );
      if (respuesta.asistencia === 'si') {
        const campos: Record<string, string> = {};
        for (const [campo, valor] of Object.entries(respuesta))
          if (campo !== 'codigo' && campo !== 'asistencia' && valor)
            campos[campo] = valor;
        // Sin campos (Django reutilizó los anteriores): se conserva lo que ya sabíamos.
        if (Object.keys(campos).length) setConfirmacionAnterior(campos);
      }
      // Lo que quedó vigente según Django (incluye lo que reutilizó de una confirmación anterior: un "sí" sin campos);
      // un backend anterior no lo manda: lo que se envió.
      setDetalle(
        leerDetalle(r?.respuesta) ?? {
          asistencia: respuesta.asistencia,
          edad: respuesta.edad ?? null,
          alergias: respuesta.alergias ?? null,
          mensaje: respuesta.mensaje ?? null
        }
      );
      respuestaEnviada();
    } catch (e) {
      setEstado('editando');
      if (esPlazoVencido(e)) {
        // Pasó la fecha límite con la página abierta: el servidor no guardó nada. No es un error: la página pasa al
        // estado cerrado (sin respuesta: el aviso "Tu invitación expiró"; con respuesta, la vuelve a mostrar sin
        // ofrecer cambiarla; vea el efecto de `cerradas`).
        marcarPlazoVencido(e.datos);
        cerrarPorPlazo();
      } else if (e instanceof ErrorApi && e.status === 401) {
        // Permiso usado o vencido: se vuelve a la pantalla del código con lo que ya escribió, y al verificar se
        // reenvía la misma respuesta.
        setVerificacion(null);
        const aviso = [e.datos.advertencia, e.datos.error].find(
          (t): t is string => typeof t === 'string' && !!t.trim()
        );
        const contacto =
          e.datos.contacto && typeof e.datos.contacto === 'object'
            ? (e.datos.contacto as {
                whatsapp?: string | null;
                correo?: string | null;
              })
            : undefined;
        setReverificar({
          datos,
          aviso:
            aviso ??
            'Para enviar tu respuesta necesitamos verificar otra vez que eres tú.',
          contacto
        });
      } else if (
        e instanceof ErrorApi &&
        e.status === 409 &&
        e.datos.motivo === 'datos_incompletos' &&
        respuesta.asistencia === 'si' &&
        !respuesta.edad
      ) {
        // Al reutilizar su confirmación anterior le faltaba un obligatorio: no es un bloqueo (quien dijo que no no
        // está bloqueado y /datos no le pediría nada). Se abre el formulario con esos datos como obligatorios.
        const faltantes = datosFaltantes(e.datos.datos_faltantes);
        if (faltantes.length)
          setFaltanAdemas((antes) => [
            ...antes,
            ...faltantes.filter((d) => !antes.includes(d))
          ]);
        pedirDatosParaSi();
      } else if (
        e instanceof ErrorApi &&
        e.status === 409 &&
        e.datos.motivo === 'datos_incompletos'
      ) {
        // Se bloqueó mientras tenía la página abierta (el anfitrión volvió obligatorio un dato): App muestra el aviso
        // "Tu invitación aún no está lista" en lugar de la invitación. El permiso no se consumió.
        marcarBloqueo(true);
      } else if (
        e instanceof ErrorApi &&
        e.status === 409 &&
        respuesta.asistencia === 'si'
      ) {
        // Ya estaba confirmada (p. ej. confirmó desde otro dispositivo): no es un error, se muestra como confirmada.
        setRespondida('si');
        marcarRespuesta('si');
        // Django manda lo vigente (la confirmación de ese otro dispositivo); sin ella, se ve al verificar.
        setDetalle(leerDetalle(e.datos.respuesta));
        recordarNombre(respuesta);
      } else if (e instanceof ErrorApi && e.status === 400 && respuesta.edad) {
        // Django rechazó algún dato del formulario (llegan por etapas): se marca en su campo, como los nuestros.
        const todos = erroresDeApi(e.datos);
        const errs = erroresDeApi(e.datos, ORDEN_CAMPOS);
        // Un dato que Django exige vacío y el formulario no pedía como obligatorio (oculto, opcional, o alergias y mensaje
        // desactivados en la invitación: Ajustes cambió con la página abierta) aparece en el formulario, como obligatorio.
        const vacio = (c: string) => !String(respuesta[c] ?? '').trim();
        const nuevos = (
          [...DATOS_FALTANTES, 'alergias', 'mensaje'] as const
        ).filter(
          (c) =>
            errs[c] &&
            vacio(c) &&
            !(c === 'alergias'
              ? alergiasObligatorio
              : c === 'mensaje'
                ? mensajeObligatorio
                : falta(c))
        );
        if (nuevos.length)
          setFaltanAdemas((antes) => [
            ...antes,
            ...nuevos.filter((c) => !antes.includes(c))
          ]);
        const primero = ORDEN_CAMPOS.find((c) => errs[c]);
        if (primero) {
          setErrores(errs);
          setFaltan(true);
          setPorEnfocar(primero);
        } else {
          // Nada que marcar en el formulario (p. ej. los datos del tutor): el texto de Django en la línea de estado.
          setErrores({});
          setFaltan(false);
          setErrorEnvio(textoDeApi(e.datos, todos));
          const tutorMal = {
            parentesco: todos.tutor_parentesco,
            nombre: todos.tutor_nombre,
            dni: todos.tutor_dni
          };
          if (tutorMal.parentesco || tutorMal.nombre || tutorMal.dni) {
            setErroresTutor(tutorMal);
            setVerTutor(true);
          }
        }
      } else if (
        e instanceof ErrorApi &&
        e.status === 400 &&
        respuesta.asistencia === 'si' &&
        !respuesta.edad
      ) {
        // Se intentó reutilizar sus datos y Django no los tiene: se le piden en el formulario.
        volverAResponder();
        setErrorEnvio(
          'Necesitamos que completes tus datos para confirmar tu asistencia.'
        );
      } else if (e instanceof ErrorApi && e.status === 400) {
        // Validación de Django (no es la conexión): su texto.
        setErrorEnvio(textoDeApi(e.datos, erroresDeApi(e.datos)));
      } else
        setErrorEnvio(
          'No pudimos enviar tu respuesta. Revisa tu conexión e inténtalo de nuevo.'
        );
    }
  };

  const [errores, setErrores] = useState<Record<string, string>>({});
  /** Se intentó enviar con datos pendientes: muestra el resumen junto al botón. */
  const [faltan, setFaltan] = useState(false);
  const boton = useRef<HTMLButtonElement>(null);
  /** Campo enfocado: solo él muestra su globito (los demás quedan marcados en rojo, sin encimarse). */
  const [activo, setActivo] = useState<string | null>(null);
  /**
   * Campo con error de Django por enfocar cuando ya esté en pantalla (puede aparecer con ese mismo error): al recibir
   * el foco, su `onFocus` lo deja activo y se ve su globito.
   */
  const porEnfocar = useRef<string | null>(null);
  const setPorEnfocar = (campo: string | null) => {
    porEnfocar.current = campo;
    if (campo) setActivo(campo);
  };
  useEffect(() => {
    const campo = porEnfocar.current;
    if (!campo) return;
    porEnfocar.current = null;
    formulario.current
      ?.querySelector<HTMLElement>(
        `[name="${campo}"]:not([type=hidden]), [data-campo="${campo}"]`
      )
      ?.focus();
  });
  const [verPolitica, setVerPolitica] = useState(false);
  const [largoMensaje, setLargoMensaje] = useState(0);
  /**
   * Alto (sin escalar) del formulario cerrado, que ya lleva la copia invisible de sus campos abiertos: lo mide el
   * propio formulario (fuentes, ancho y combinación de campos reales) y lo conserva al abrirse como alto mínimo, así no
   * salta ni al abrirse ni si después aparece la autorización de un menor (la copia la incluye: es el caso más alto).
   */
  const [reservado, setReservado] = useState(0);
  /** Menores de 14 años: la autorización la da su madre, padre o tutor (política, punto 6). */
  /**
   * Edad: lo que va escribiendo (`edadEscrita`) y la edad "terminada" (`edad`), que es la que decide si es menor.
   * Se confirma 700 ms después de la última tecla o al salir del campo, para que al escribir "25" no aparezca
   * por un instante la autorización de menores por el "2".
   */
  const [edadEscrita, setEdadEscrita] = useState('');
  const [edad, setEdad] = useState('');
  useEffect(() => {
    if (edadEscrita === edad) return;
    const t = window.setTimeout(() => setEdad(edadEscrita), 700);
    return () => window.clearTimeout(t);
  }, [edadEscrita, edad]);
  const esMenor = (v: string) =>
    /^\d+$/.test(v) && Number(v) >= 1 && Number(v) < EDAD_AUTORIZA;
  const menor = esMenor(edad);
  const cerrado = !respondida && lazo !== 'suelto';
  /**
   * PC, sin responder (cerrado o abierto): si el formulario mide menos que el tramo de la columna derecha (borde del
   * marco del regalo → pie del pergamino), se estira hasta él con el mismo aire arriba y abajo de su contenido, así
   * ambas columnas se ven del mismo alto y el contenido queda centrado. Va como relleno (no como alto mínimo) para que
   * `reservado` siga midiendo el formulario natural: al medir se descuenta lo que se agregó. El aire es el mismo
   * cerrado y abierto (sale de `reservado`): al abrirse no salta, y la autorización de un menor ocupa el lugar que la
   * copia invisible ya le guardaba abajo, como antes. En el celular no hay aire.
   */
  const holgura =
    pc && !respondida && reservado
      ? Math.max(0, (TRAMO_COLUMNA - reservado) / 2)
      : 0;
  /** La holgura que está en pantalla, para descontarla al medir (se fija antes del efecto que mide). */
  const holguraAplicada = useRef(0);
  useLayoutEffect(() => {
    holguraAplicada.current = holgura;
  });
  useLayoutEffect(() => {
    const el = formulario.current;
    if (!cerrado || !el) return;
    const medir = () =>
      setReservado(el.offsetHeight - 2 * holguraAplicada.current);
    medir();
    // Fuentes que llegan después, cambio de ancho (rotación) o campos que aparecen: se vuelve a medir.
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => ro.disconnect();
  }, [cerrado]);
  /**
   * PC: respondida ("Asistencia confirmada" / "Respuesta registrada") ocupa al menos el tramo de la columna derecha
   * (borde del marco del regalo → pie del pergamino), con el contenido centrado (`my-auto`): ambas columnas se ven del
   * mismo alto. Es un mínimo: con más contenido crece y el lienzo se reescala. En el celular sigue contraída.
   */
  const altoHechaPC = pc && respondida ? TRAMO_COLUMNA : 0;
  /** Alto que manda a la sección (centrar la columna en PC, escalar en el celular) y que reserva como mínimo. */
  const altoMinimo = altoHechaPC || reservado;
  useEffect(() => {
    if (altoMinimo) onReservado?.(altoMinimo);
  }, [onReservado, altoMinimo]);
  const [tutor, setTutor] = useState<Tutor | null>(null);
  const [verTutor, setVerTutor] = useState(false);
  /** Errores de Django en los datos del tutor (`errores.tutor_*`): el modal se reabre con ellos marcados. */
  const [erroresTutor, setErroresTutor] = useState<
    { parentesco?: string; nombre?: string; dni?: string } | undefined
  >();
  /** Datos listos para enviar, a la espera de que confirme el compromiso en el modal. */
  const [porEnviar, setPorEnviar] = useState<Record<
    string,
    FormDataEntryValue
  > | null>(null);
  const AVISO_TUTOR = 'Falta la autorización de tu madre, padre o tutor';

  const regla = (campo: string, valor: string, esMenorAhora = menor) => {
    if (bloqueado[campo]) return null;
    // Dato opcional (`datos_opcionales`): vacío está bien; escrito, se valida.
    if (
      (DATOS_FALTANTES as readonly string[]).includes(campo) &&
      opcional(campo as DatoFaltante) &&
      !valor
    )
      return null;
    // Alergias y mensaje obligatorios (panel): solo aquí, en el "sí" con formulario.
    if (campo === 'alergias' && alergiasObligatorio && !valor)
      return 'Si no tienes alergias, escribe «Ninguna»';
    if (campo === 'mensaje' && mensajeObligatorio && !valor)
      return `Escribe unas palabras para ${QUINCEANERA.nombre}`;
    // Sin WhatsApp ni correo en la invitación no hay qué elegir (Django usa el medio del código).
    if (campo === 'canal_confirmacion' && !canales.length) return null;
    let error = REGLAS[campo](valor);
    // Menor de 14: la autorización debe darla su madre, padre o tutor (no vale la casilla propia).
    if (campo === 'consentimiento' && esMenorAhora && valor !== 'tutor')
      error = AVISO_TUTOR;
    return error;
  };
  const revisar = (campo: string, valor: string) => {
    const error = regla(campo, valor.trim());
    setErrores((antes) => {
      if ((antes[campo] ?? null) === error) return antes;
      const nuevos = { ...antes };
      if (error) nuevos[campo] = error;
      else delete nuevos[campo];
      return nuevos;
    });
  };
  /** Props de validación de un campo: revisa al salir de él y, si ya tenía aviso, mientras se corrige. */
  const validacion = (campo: string) => ({
    name: campo,
    'aria-invalid': errores[campo] ? true : undefined,
    'aria-describedby': errores[campo] ? `${campo}-aviso` : undefined,
    onFocus: () => setActivo(campo),
    onBlur: (e: { currentTarget: { value: string } }) => {
      revisar(campo, e.currentTarget.value);
      setActivo(null);
    },
    onChange: (e: { currentTarget: { value: string } }) => {
      if (errores[campo]) revisar(campo, e.currentTarget.value);
    }
  });

  /**
   * Con una verificación aún vigente la respuesta se envía directo; si no, se abre el modal del código, que al
   * verificarse la envía. En ningún caso se pide otra confirmación: la tarjeta muestra después sus datos.
   */
  const enviarOVerificar = (datos: Record<string, FormDataEntryValue>) => {
    if (verificacion && vigente(verificacion.vence))
      void registrar(datos, verificacion.token);
    else setPorEnviar(datos);
  };
  const enviar = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const datos = new FormData(form);
    const edadActual = String(datos.get('edad') ?? '').trim();
    if (edadActual !== edad) setEdad(edadActual);
    const nuevos: Record<string, string> = {};
    for (const campo of ORDEN_CAMPOS) {
      // La edad se toma de lo escrito (por si envía con Enter antes de que se confirme).
      const error = regla(
        campo,
        String(datos.get(campo) ?? '').trim(),
        esMenor(String(datos.get('edad') ?? '').trim())
      );
      if (error) nuevos[campo] = error;
    }
    setErrores(nuevos);
    const primero = ORDEN_CAMPOS.find((c) => nuevos[c]);
    if (primero) {
      setFaltan(true);
      form
        .querySelector<HTMLElement>(
          `[name="${primero}"]:not([type=hidden]), [data-campo="${primero}"]`
        )
        ?.focus();
      boton.current?.animate(
        [
          { transform: 'translateX(0)' },
          { transform: 'translateX(-7px)' },
          { transform: 'translateX(6px)' },
          { transform: 'translateX(-4px)' },
          { transform: 'translateX(0)' }
        ],
        { duration: 420, easing: 'ease-out' }
      );
      return;
    }
    setFaltan(false);
    enviarOVerificar(Object.fromEntries(datos));
  };
  const pendientes = Object.keys(errores).length;

  const volverDelModal = () => {
    setAsiste(confirmarNo?.antes ?? null);
    setConfirmarNo(null);
  };
  /** "No podré asistir" también se verifica con el código antes de registrarse. */
  const confirmarQueNo = (mensaje: string) => {
    setConfirmarNo(null);
    enviarOVerificar({
      asistencia: 'no',
      ...(mensaje ? { mensaje } : {}),
      ...(canalGuardado ? { canal_confirmacion: canalGuardado } : {})
    });
  };

  const esquina = (transform: string, pos: string) => (
    <img
      loading='lazy'
      decoding='async'
      src={conf.esquinaDorada}
      alt=''
      aria-hidden='true'
      className={`absolute size-11.5 ${pos}`}
      style={{ transform }}
    />
  );
  /** Ya respondió (sí o no): sus datos los corrige soporte (WhatsApp con el mensaje ya escrito). */
  const editarDatos = (
    <a
      target='_blank'
      rel='noopener noreferrer'
      href={enlaceSoporte(
        nombreInvitado(inv) || 'un invitado',
        codigo,
        `Quiero editar mis datos de la invitación a los XV años de ${QUINCEANERA.nombre}: `
      )}
      className='font-cinzel text-[11px] font-bold tracking-[.14em] text-[#9E3561] underline underline-offset-4 hover:text-[#6B1838]'
    >
      Editar mis datos
    </a>
  );

  /*
   * Filas del formulario, con una regla general (no por combinación):
   * 1. Datos de registro que se piden (nombres, ap. paterno, ap. materno, DNI, en ese orden) de a dos por fila,
   *    del mismo ancho; si sobra uno, ocupa la fila entera (sin huecos ni campos angostos sueltos).
   * 2. La edad (corta, 110px) comparte fila con las alergias; sin alergias, se suma a los datos del punto 1.
   * 3. El mensaje, la pregunta del canal y la autorización, cada uno en su fila.
   * El correo y el celular no se piden: los registra el anfitrión en el panel.
   */
  const cortos = [
    ...(['nombres', 'ap_paterno', 'ap_materno', 'dni'] as const).filter(pedir),
    ...(conAlergias ? [] : ['edad' as const])
  ];
  const filas: (typeof cortos)[] = [];
  for (let n = 0; n < cortos.length; n += 2) filas.push(cortos.slice(n, n + 2));
  const campoEdad = (ancho?: CSSProperties) => (
    <div key='edad' className='xf-field min-w-0 flex-1' style={ancho}>
      <label className='xf-label' htmlFor='edad'>
        Edad *
      </label>
      <input
        className='xf-input'
        id='edad'
        type='text'
        inputMode='numeric'
        maxLength={3}
        placeholder='—'
        required
        {...validacion('edad')}
        onChange={(e) => {
          const v = e.currentTarget.value.replace(/\D/g, '');
          if (v !== e.currentTarget.value) e.currentTarget.value = v;
          setEdadEscrita(v);
          if (errores.edad) revisar('edad', v);
          // Al cambiar de grupo de edad, el aviso de autorización pendiente ya no aplica.
          if (errores.consentimiento)
            setErrores(({ consentimiento: _, ...resto }) => resto);
        }}
        onBlur={(e) => {
          // Al salir del campo la edad se da por terminada sin esperar.
          setEdad(e.currentTarget.value);
          revisar('edad', e.currentTarget.value);
          setActivo(null);
        }}
      />
      <Aviso
        campo='edad'
        texto={activo === 'edad' ? errores.edad : undefined}
      />
    </div>
  );
  const campoCorto = (c: (typeof cortos)[number]) =>
    c === 'edad' ? (
      campoEdad()
    ) : (
      <CampoDato
        key={c}
        campo={c}
        validacion={validacion(c)}
        aviso={activo === c ? errores[c] : undefined}
        requerido={falta(c)}
      />
    );
  /** Campos abiertos. `fantasma`: la copia invisible que da el alto al formulario cerrado (con la autorización de un menor, la más alta). */
  const campos = (fantasma: boolean) => (
    <div className='xf-campos flex flex-col gap-3.5'>
      {/* items-end: las etiquetas con «(opcional)» pueden ser más altas; así los campos quedan a la misma altura */}
      {filas.map((fila) => (
        <div key={fila.join()} className='flex items-end gap-3'>
          {fila.map(campoCorto)}
        </div>
      ))}
      {/* Alergias y mensaje: el panel los puede desactivar (no se muestran) o volver obligatorios */}
      {conAlergias && (
        <div className='flex items-end gap-3'>
          {campoEdad({ flex: '0 0 110px' })}
          <CampoAlergias
            className='flex-1'
            obligatorio={alergiasObligatorio}
            validacion={validacion('alergias')}
            aviso={activo === 'alergias' ? errores.alergias : undefined}
          />
        </div>
      )}
      {conMensaje && (
        <CampoMensaje
          obligatorio={mensajeObligatorio}
          validacion={validacion('mensaje')}
          aviso={activo === 'mensaje' ? errores.mensaje : undefined}
          largo={largoMensaje}
          onLargo={setLargoMensaje}
        />
      )}
      {canales.length > 0 && (
        <fieldset className='xf-field xf-canales relative m-0 min-w-0 border-0 p-0'>
          <legend className='xf-label mb-1.5 p-0'>
            ¿Dónde te escribimos? <em>(código y confirmación)</em> *
          </legend>
          <div className='flex flex-wrap gap-2.5'>
            {canales.map((c) => (
              <label key={c} className='xf-chip xf-canal'>
                <input
                  type='radio'
                  name='canal_confirmacion'
                  value={c}
                  required
                  defaultChecked={c === canalGuardado}
                  aria-invalid={errores.canal_confirmacion ? true : undefined}
                  aria-describedby={
                    errores.canal_confirmacion
                      ? 'canal_confirmacion-aviso'
                      : undefined
                  }
                  onChange={() => {
                    revisar('canal_confirmacion', c);
                    recordarCanal(c);
                  }}
                  onFocus={() => setActivo('canal_confirmacion')}
                  onBlur={() => setActivo(null)}
                />
                <span>
                  {NOMBRE_CANAL[c]}
                  <small>{destino(c)}</small>
                </span>
              </label>
            ))}
          </div>
          <Aviso
            campo='canal_confirmacion'
            texto={
              activo === 'canal_confirmacion'
                ? errores.canal_confirmacion
                : undefined
            }
          />
        </fieldset>
      )}
      {menor || fantasma ? (
        <div className='xf-tutor relative flex items-center gap-3'>
          {tutor && (
            <>
              <input type='hidden' name='consentimiento' value='tutor' />
              <input
                type='hidden'
                name='tutor_parentesco'
                value={tutor.parentesco}
              />
              <input type='hidden' name='tutor_nombre' value={tutor.nombre} />
              <input type='hidden' name='tutor_dni' value={tutor.dni} />
            </>
          )}
          <span
            className={`grid size-5.5 flex-none place-items-center rounded-md border-[1.5px] ${tutor ? 'border-[#C2577F] bg-[#C2577F]' : errores.consentimiento ? 'border-[#C9577A] bg-white shadow-[0_0_0_3px_rgba(201,87,122,.18)]' : 'border-[#C2577F] bg-white'}`}
          >
            <svg
              width='14'
              height='14'
              viewBox='0 0 24 24'
              aria-hidden='true'
              fill='none'
              stroke={tutor ? '#fff' : '#C2577F'}
              strokeWidth='2.2'
              strokeLinecap='round'
              strokeLinejoin='round'
            >
              {tutor ? (
                <path d='M5 12.5l4.4 4.4L19 7.5' />
              ) : (
                <>
                  <path d='M12 3l7 3v5c0 4.5-3 8.2-7 10-4-1.8-7-5.5-7-10V6z' />
                  <path d='M12 8.5v4M12 15.8v.2' />
                </>
              )}
            </svg>
          </span>
          <p className='m-0 flex-1 font-cormorant text-[15px] leading-[1.3] text-[#5E2A3F]'>
            {tutor ? (
              <>
                Autorizado por <b className='text-ciruela'>{tutor.nombre}</b> (
                {tutor.parentesco.toLowerCase()}, DNI {tutor.dni}).
              </>
            ) : (
              <>
                Eres menor de {EDAD_AUTORIZA} años: tu madre, padre o tutor debe
                autorizar el uso de tus datos (Ley N.° 29733).
              </>
            )}{' '}
            <a
              href='#privacidad'
              className='font-bold text-[#9E3561] underline'
              onClick={(e) => {
                e.preventDefault();
                setVerPolitica(true);
              }}
            >
              Ver política
            </a>{' '}
            *
          </p>
          <button
            type='button'
            data-campo='consentimiento'
            onClick={() => setVerTutor(true)}
            aria-describedby={
              errores.consentimiento ? 'consentimiento-aviso' : undefined
            }
            onFocus={() => setActivo('consentimiento')}
            onBlur={() => setActivo(null)}
            className={`h-9 flex-none cursor-pointer rounded-full border-[1.5px] px-4 font-cinzel text-[10.5px] font-bold tracking-widest transition-colors ${tutor ? 'border-[#E2B3C4] bg-white/80 text-ciruela hover:border-[#C2577F]' : 'border-[#9E3561] bg-[#C2577F] text-white hover:bg-[#B4446F]'}`}
          >
            {tutor ? 'Cambiar' : 'Autorizar'}
          </button>
          <Aviso
            campo='consentimiento'
            texto={
              activo === 'consentimiento' ? errores.consentimiento : undefined
            }
          />
        </div>
      ) : (
        <label className='xf-ok'>
          <input
            type='checkbox'
            name='consentimiento'
            required
            aria-invalid={errores.consentimiento ? true : undefined}
            aria-describedby={
              errores.consentimiento ? 'consentimiento-aviso' : undefined
            }
            onChange={(e) =>
              revisar('consentimiento', e.currentTarget.checked ? 'on' : '')
            }
            onFocus={() => setActivo('consentimiento')}
            onBlur={() => setActivo(null)}
          />
          <span>
            <svg width='14' height='14' viewBox='0 0 14 14' aria-hidden='true'>
              <path
                d='M3 7.2l2.6 2.6L11 4.4'
                fill='none'
                stroke='#fff'
                strokeWidth='2'
                strokeLinecap='round'
                strokeLinejoin='round'
              />
            </svg>
          </span>
          <em className='font-cormorant text-[15px] leading-[1.3] text-[#5E2A3F] not-italic'>
            Autorizo el uso de mis datos para gestionar mi asistencia (Ley N.°
            29733).{' '}
            <a
              href='#privacidad'
              className='font-bold text-[#9E3561] underline'
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setVerPolitica(true);
              }}
            >
              Ver política
            </a>{' '}
            *
          </em>
          <Aviso
            campo='consentimiento'
            texto={
              activo === 'consentimiento' ? errores.consentimiento : undefined
            }
          />
        </label>
      )}
      <div className='relative mt-1 text-center'>
        <button
          ref={fantasma ? undefined : boton}
          type='submit'
          className='xf-btn'
          disabled={estado === 'enviando'}
        >
          <Brillo />
          <svg width='16' height='16' viewBox='0 0 24 24' aria-hidden='true'>
            <path d={CORAZON} fill='currentColor' />
          </svg>
          {estado === 'enviando' ? 'Enviando…' : 'Enviar respuesta'}
        </button>
        {/* En el flujo (no superpuesto, para no pisar el filete del borde), con su renglón siempre reservado:
                si apareciera recién con el aviso, la tarjeta crecería y la sección daría un salto. */}
        <p
          role='status'
          aria-live='polite'
          className='m-0 mt-2 min-h-[1.25em] font-cormorant text-[14px] leading-tight font-semibold text-[#A3305F] italic'
        >
          {faltan && pendientes > 0
            ? pendientes === 1
              ? 'Te falta 1 dato: revisa el campo marcado.'
              : `Te faltan ${pendientes} datos: revisa los campos marcados.`
            : errorEnvio}
        </p>
      </div>
    </div>
  );

  /**
   * Respuestas cerradas por el servidor (pasó la fecha límite: `respuestas_cerradas` o un 410 `plazo_vencido`). Aquí
   * solo llega quien ya respondió (sin respuesta, App muestra "Tu invitación expiró"): ve su respuesta, sus datos y
   * "Completar mis datos", pero ya no "No podré asistir" ni "¡Sí podré asistir!".
   */
  const cerradas = !!inv.respuestasCerradas;
  const fechaCierre = textoFechaLimite(inv.fechaLimiteRespuesta);
  /** En lugar de los botones que cambian la respuesta, una vez cerrado el plazo. */
  const notaPlazo = (
    <p className='xh-nota m-0 mt-2 max-w-95 font-cormorant text-[15px] leading-snug text-[#7A5566] italic'>
      {fechaCierre
        ? `El plazo para cambiar tu respuesta terminó el ${fechaCierre}.`
        : 'El plazo para cambiar tu respuesta ya terminó.'}
    </p>
  );

  return (
    <form
      ref={formulario}
      aria-label='Confirmación de asistencia'
      onSubmit={enviar}
      noValidate
      className={`xf-form ${respondida ? 'xf-form-hecha' : ''} relative flex w-155 flex-none flex-col rounded-lg border-[1.5px] border-[#E7B7C7] px-11.5 pt-7.5 pb-7 shadow-[0_22px_46px_rgba(110,40,70,0.22),inset_0_0_0_1px_rgba(255,255,255,0.8)]`}
      // Abierto o respondido: al menos lo que medía cerrado (no se encoge ni salta). Cerrado manda su contenido (la
      // copia invisible de los campos). En PC, si mide menos que la columna derecha, `holgura` lo estira hasta ella con
      // el contenido centrado (respondido: alto mínimo, vea altoHechaPC). En el celular, nada de eso.
      style={
        {
          minHeight: cerrado
            ? undefined
            : altoMinimo + 2 * holgura || undefined,
          marginTop: COLUMNA_TOP + FORM_DESDE,
          ...(holgura
            ? { paddingTop: 30 + holgura, paddingBottom: 28 + holgura }
            : {}),
          background:
            'linear-gradient(180deg, rgba(255,251,246,.96), rgba(255,244,240,.94))',
          animation: 'vRise 1s ease .2s both'
        } as CSSProperties
      }
    >
      <div
        aria-hidden='true'
        className='pointer-events-none absolute inset-2 rounded-sm border border-[rgba(201,138,162,0.55)]'
      />
      {esquina('none', 'top-2.5 left-2.5')}
      {esquina('scaleX(-1)', 'top-2.5 right-2.5')}
      {esquina('scaleY(-1)', 'bottom-2.5 left-2.5')}
      {esquina('scale(-1,-1)', 'right-2.5 bottom-2.5')}
      <FloraQueCrece
        src={img.floraHeader}
        className='-top-9.5 -left-8.5 h-19.5 w-60'
        animacion='1.4s cubic-bezier(.3,.7,.2,1) .5s'
      />
      <FloraQueCrece
        src={img.floraHeader}
        className='-top-9.5 -right-8.5 h-19.5 w-60'
        espejo
        animacion='1.4s cubic-bezier(.3,.7,.2,1) .5s'
      />

      <div className='text-center'>
        <h2
          id='confirmar-titulo'
          className='m-0 font-pinyon text-[44px] leading-none font-normal text-ciruela'
          style={{ animation: 'fIn .9s ease .35s both' }}
        >
          {respondida === 'si'
            ? 'Asistencia confirmada'
            : respondida === 'no'
              ? 'Respuesta registrada'
              : 'Confirma tu asistencia'}
        </h2>
        <img
          loading='lazy'
          decoding='async'
          src={img.divisor}
          alt=''
          aria-hidden='true'
          className='mx-auto mt-0.5 h-[26.6px] w-47.5'
          style={{ animation: 'fGrowX 1s ease .5s both' }}
        />
      </div>

      {respondida ? (
        <div
          role='status'
          className='xf-hecha my-auto flex flex-col items-center gap-1.5 text-center'
          style={{ animation: 'fPop .6s ease both' }}
        >
          {estado === 'enviado' ? (
            <p className='xh-titulo m-0 font-pinyon text-[30px] leading-none text-ciruela'>
              {respondida === 'si'
                ? '¡Gracias por confirmar!'
                : '¡Gracias por avisarnos!'}
            </p>
          ) : (
            <svg width='30' height='30' viewBox='0 0 24 24' aria-hidden='true'>
              <path d={CORAZON} fill='#C2577F' />
            </svg>
          )}
          <p className='xh-nombre m-0 font-cormorant text-[23px] leading-tight font-bold text-[#6B2440] italic'>
            {nombreCompleto}
          </p>
          <p className='xh-texto m-0 max-w-110 font-cormorant text-[17px] leading-snug font-semibold text-[#5E2A3F]'>
            {respondida === 'si' ? (
              <>
                Te esperamos el{' '}
                <b className='text-ciruela'>
                  {EVENTO.diaSemana.toLowerCase()} {EVENTO.dia} de {EVENTO.mes}
                </b>{' '}
                a las <b className='text-ciruela'>{EVENTO.hora}</b> en{' '}
                <b className='text-ciruela'>{EVENTO.lugar}</b>.
              </>
            ) : (
              <>
                Registramos que no podrás asistir. ¡Te extrañaremos en la
                fiesta!
              </>
            )}
          </p>
          {/* A dónde llegó la confirmación: el medio que eligió (o el del código), enmascarado */}
          {estado === 'enviado' && canalAviso && inv.contacto?.[canalAviso] && (
            <p className='xh-nota m-0 max-w-110 font-cormorant text-[15px] leading-snug text-[#7A5566] italic'>
              Te enviamos la confirmación a tu{' '}
              {canalAviso === 'whatsapp' ? 'WhatsApp' : 'correo'}{' '}
              <b className='whitespace-nowrap text-ciruela not-italic'>
                {destino(canalAviso)}
              </b>
              .
            </p>
          )}

          {/* Datos: solo tras verificar con código; se muestran aquí mismo. "Editar mis datos" va debajo de "Ver mis
              datos" (o de la ficha, si ya los ve): los cambios los hace soporte (WhatsApp con el mensaje ya escrito). */}
          {verificada ? (
            <div
              className='w-full max-w-95'
              style={{ animation: 'fIn .5s ease both' }}
            >
              <Ficha compacta>
                {/* Todo lo que se sabe en este momento, cada renglón solo con valor (igual recién confirmado y al volver) */}
                {nombresFicha && (
                  <Renglon etiqueta='Nombres' valor={nombresFicha} />
                )}
                {apellidosFicha && (
                  <Renglon etiqueta='Apellidos' valor={apellidosFicha} />
                )}
                {verificada.datos.tipo_doc && verificada.datos.documento && (
                  <Renglon
                    etiqueta={verificada.datos.tipo_doc}
                    valor={verificada.datos.documento}
                  />
                )}
                {detalle?.edad && (
                  <Renglon etiqueta='Edad' valor={`${detalle.edad} años`} />
                )}
                {/* Pases extra (también 0): solo si asiste y el backend los manda (uno anterior no; entonces no va) */}
                {respondida === 'si' &&
                  typeof verificada.pases_extra === 'number' && (
                    <Renglon
                      etiqueta='Pases extra'
                      valor={String(verificada.pases_extra)}
                    />
                  )}
                {verificada.datos.correo && (
                  <Renglon etiqueta='Correo' valor={verificada.datos.correo} />
                )}
                {verificada.datos.telefono && (
                  <Renglon
                    etiqueta='Teléfono'
                    valor={telefonoVisible(verificada.datos.telefono)}
                  />
                )}
                {!inv.sinAlergias && detalle?.alergias && (
                  <Renglon etiqueta='Alergias' valor={detalle.alergias} />
                )}
                {!inv.sinMensaje && detalle?.mensaje && (
                  <Renglon etiqueta='Mensaje' valor={`“${detalle.mensaje}”`} />
                )}
              </Ficha>
              <div className='mt-2'>{editarDatos}</div>
            </div>
          ) : (
            <div className='mt-1 flex flex-col items-center gap-1'>
              <button
                type='button'
                onClick={() => setVerDatos(true)}
                className='inline-flex h-10 cursor-pointer items-center gap-2 rounded-full border-[1.5px] border-[#E2B3C4] bg-white/80 px-5 font-cinzel text-[11px] font-bold tracking-[.12em] text-ciruela transition-colors hover:border-[#C2577F]'
              >
                <svg
                  width='14'
                  height='14'
                  viewBox='0 0 24 24'
                  aria-hidden='true'
                  fill='none'
                  stroke='currentColor'
                  strokeWidth='2'
                  strokeLinecap='round'
                >
                  <rect x='5' y='10.5' width='14' height='10' rx='2' />
                  <path d='M8 10.5V8a4 4 0 0 1 8 0v2.5' />
                </svg>
                Ver mis datos
              </button>
              <div className='mt-1'>{editarDatos}</div>
              <span className='xh-nota font-cormorant text-[14px] text-[#8A5A6E] italic'>
                Por seguridad, te enviaremos un código para verificar que eres
                tú.
              </span>
            </div>
          )}

          {/* Dijo que no: "¡Sí podré asistir!". Si ya tiene datos registrados pide el código y confirma (sin formulario);
              si nunca los dio, abre el formulario con «¡Ahí estaré!» ya elegido, sin código hasta enviarlo. */}
          {cerradas && notaPlazo}
          {respondida === 'no' && !cerradas && (
            <div className='mt-2 flex flex-col items-center gap-1.5'>
              <button
                type='button'
                onClick={siPodreAsistir}
                disabled={estado === 'enviando'}
                className='xf-btn h-11! px-6! text-[12px]! disabled:opacity-60'
              >
                <Brillo />
                <svg
                  width='15'
                  height='15'
                  viewBox='0 0 24 24'
                  aria-hidden='true'
                >
                  <path d={CORAZON} fill='currentColor' />
                </svg>
                {estado === 'enviando' ? 'Enviando…' : '¡Sí podré asistir!'}
              </button>
              <span className='xh-nota max-w-90 font-cormorant text-[14px] leading-snug text-[#8A5A6E] italic'>
                {reusar
                  ? 'Te enviaremos un código para verificar que eres tú y usaremos los datos que ya nos diste.'
                  : 'Completa tus datos para confirmar tu asistencia.'}
              </span>
            </div>
          )}
          {/* Ya confirmó pero ya no podrá ir: confirma en el modal y se verifica con código si su verificación venció */}
          {respondida === 'si' && !cerradas && (
            // Mismo botón rosa que "¡Sí podré asistir!" (el de quien dijo que no)
            <button
              type='button'
              onClick={() => setConfirmarNo({ antes: true })}
              disabled={estado === 'enviando'}
              className='xf-btn mt-2 h-11! px-6! text-[12px]! disabled:opacity-60'
            >
              <Brillo />
              {estado === 'enviando' ? 'Enviando…' : 'No podré asistir'}
            </button>
          )}
          {/* Ya respondió pero el anfitrión le pidió datos que no tiene: se completan en su propia página */}
          {/* Solo a quien asistirá: a quien respondió que no, no se le piden datos */}
          {/* Lo mismo que exige /datos (`datos_faltantes`, la de la última verificación si la hubo), menos lo que ya envió
              aquí; por los opcionales solos no se muestra */}
          {respondida === 'si' &&
            (inv.datosFaltantes ?? []).some(
              (d) => !completadosAqui.includes(d)
            ) && (
              <a
                href={enlaceDatos(codigo)}
                className='mt-1 font-cinzel text-[11px] font-bold tracking-[.14em] text-[#9E3561] underline underline-offset-4 hover:text-[#6B1838]'
              >
                Completar mis datos
              </a>
            )}
          {errorEnvio && (
            <p
              role='alert'
              className='m-0 mt-1 max-w-105 font-cormorant text-[14px] leading-tight font-semibold text-[#A3305F] italic'
            >
              {errorEnvio}
            </p>
          )}
          {reconfirmar && (
            <ModalConfirmarEnvio
              canal={canalCodigo}
              onCanal={recordarCanal}
              modo='reconfirmar'
              respuesta={{}}
              codigo={codigo}
              onVerificado={alVerificarReconfirmacion}
              onVolver={() => setReconfirmar(false)}
            />
          )}
          {verDatos && (
            <ModalConfirmarEnvio
              canal={canalCodigo}
              onCanal={recordarCanal}
              modo='ver'
              respuesta={{}}
              codigo={codigo}
              onVerificado={(v) => {
                guardarVerificacion(v);
                if (v.respuesta) setDetalle(v.respuesta);
                setVerDatos(false);
              }}
              onVolver={() => setVerDatos(false)}
            />
          )}
        </div>
      ) : (
        <>
          <div className='xf-stag flex flex-1 flex-col gap-4 pt-1'>
            {/* Para quién es: los datos que ya conocemos se muestran como dedicatoria, no como campos bloqueados
                (sin nombre: el genérico; su nombre lo escribe abajo) */}
            <div className='text-center'>
              <p className='m-0 font-cinzel text-[10px] font-bold tracking-[.24em] text-[#B0874A] uppercase'>
                Invitación para
              </p>
              <p className='m-0 mt-0.5 font-cormorant text-[25px] leading-tight font-bold text-[#6B2440] italic'>
                {[inv.nombres, inv.apPaterno, inv.apMaterno]
                  .filter(Boolean)
                  .join(' ') || INVITADO_GENERICO}
              </p>
            </div>
            <fieldset className='m-0 border-0 p-0'>
              <legend className='xf-label mx-auto mb-2 text-center'>
                ¿Nos acompañarás? *
              </legend>
              <div className='flex gap-3'>
                <label className='xf-att xf-att-grande'>
                  <input
                    ref={primeraOpcion}
                    type='radio'
                    name='asistencia'
                    value='si'
                    required
                    checked={asiste === true}
                    onChange={() => elegir(true)}
                  />
                  <span>
                    <svg
                      width='17'
                      height='17'
                      viewBox='0 0 24 24'
                      aria-hidden='true'
                    >
                      <path d={CORAZON} fill='currentColor' />
                    </svg>
                    ¡Ahí estaré!
                  </span>
                </label>
                <label className='xf-att xf-att-grande'>
                  <input
                    type='radio'
                    name='asistencia'
                    value='no'
                    checked={asiste === false}
                    onChange={() => elegir(false)}
                  />
                  <span>No podré asistir</span>
                </label>
              </div>
            </fieldset>

            {cerrado ? (
              /* Candado: el resto del formulario se abre al elegir (como el libro del inicio). Debajo, invisibles, sus
                 campos abiertos: así el formulario cerrado ya mide lo mismo que abierto (vea `reservado`). */
              <div className='relative flex flex-1 flex-col'>
                <div aria-hidden='true' inert className='xf-fantasma invisible'>
                  {campos(true)}
                </div>
                <div className='absolute inset-0 flex flex-col items-center justify-center gap-2 pb-4 text-center'>
                  <button
                    type='button'
                    aria-label='Elige una opción para continuar'
                    onClick={() => primeraOpcion.current?.focus()}
                    className='cursor-pointer border-0 bg-transparent p-0'
                  >
                    <img
                      loading='lazy'
                      decoding='async'
                      src={
                        lazo === 'soltando'
                          ? img.candadoAbierto
                          : img.candadoCerrado
                      }
                      alt=''
                      aria-hidden='true'
                      className='h-26 w-auto drop-shadow-[0_10px_12px_rgba(110,40,70,0.25)]'
                      style={{
                        animation:
                          lazo === 'soltando'
                            ? 'cdAbre .65s ease both'
                            : 'hFloat 4s ease-in-out infinite'
                      }}
                    />
                  </button>
                  <p
                    className='m-0 max-w-82.5 font-cormorant text-[17px] leading-snug text-[#8A5A6E] italic'
                    style={{
                      animation:
                        lazo === 'soltando'
                          ? 'fIn .3s ease reverse both'
                          : undefined
                    }}
                  >
                    Elige «¡Ahí estaré!» o «No podré asistir» para abrir tu
                    formulario.
                  </p>
                </div>
              </div>
            ) : (
              campos(false)
            )}
            {verTutor && (
              <ModalTutor
                menor={nombreInvitado(inv) || 'quien recibe esta invitación'}
                inicial={tutor}
                onVerPolitica={() => setVerPolitica(true)}
                erroresIniciales={erroresTutor}
                onCancelar={() => {
                  setVerTutor(false);
                  setErroresTutor(undefined);
                }}
                onGuardar={(t) => {
                  setTutor(t);
                  setVerTutor(false);
                  setErroresTutor(undefined);
                  setErrorEnvio(null);
                  revisar('consentimiento', 'tutor');
                }}
              />
            )}
            {verPolitica && (
              <ModalPolitica onCerrar={() => setVerPolitica(false)} />
            )}
          </div>
        </>
      )}
      {/* Modales de "no podré asistir" y de verificación: sirven tanto en el formulario como en la tarjeta de respuesta */}
      {confirmarNo && (
        <ModalNoAsistire
          onConfirmar={confirmarQueNo}
          onVolver={volverDelModal}
          yaConfirmo={respondida === 'si'}
          sinMensaje={inv.sinMensaje}
        />
      )}
      {reverificar && (
        <ModalConfirmarEnvio
          canal={canalCodigo}
          onCanal={recordarCanal}
          modo='reverificar'
          respuesta={reverificar.datos}
          codigo={codigo}
          aviso={reverificar.aviso}
          contacto={reverificar.contacto}
          onVerificado={(v) => {
            guardarVerificacion(v);
            const { datos } = reverificar;
            setReverificar(null);
            if (!faltaAlgoNuevo(datos, v)) void registrar(datos, v.token);
          }}
          onVolver={() => setReverificar(null)}
        />
      )}
      {porEnviar && (
        <ModalConfirmarEnvio
          canal={canalCodigo}
          onCanal={recordarCanal}
          respuesta={porEnviar}
          codigo={codigo}
          onVerificado={(v) => {
            // Verificado: se envía sin otra confirmación y se cierra; la tarjeta muestra sus datos.
            guardarVerificacion(v);
            if (!faltaAlgoNuevo(porEnviar, v))
              void registrar(porEnviar, v.token);
            setPorEnviar(null);
          }}
          onVolver={() => {
            // Si se arrepiente de "no podré asistir", vuelve a como estaba (con el lazo, si seguía atado).
            if (porEnviar.asistencia === 'no')
              setAsiste(lazo === 'suelto' ? true : null);
            setPorEnviar(null);
          }}
        />
      )}
    </form>
  );
}

/** Espera a leer el enlace antes de montar el formulario (los datos bloqueados son valores iniciales). */
function FormularioListo({
  onReservado,
  pc
}: {
  onReservado?: (alto: number) => void;
  pc?: boolean;
}) {
  const estado = useEstadoInvitado();
  if (estado.estado === 'cargando')
    return <div className='xf-form w-155 flex-none' />;
  return <Formulario onReservado={onReservado} pc={pc} />;
}

/** Marco de "Tu regalo": cubierto de rosas que salen volando para descubrir el QR de Yape. */
/**
 * Tarjeta del regalo. En la computadora la cubren rosas que salen volando; en el celular no: la tarjeta
 * entra con su transición y el contenido aparece enseguida (menos animación pesada en pantallas chicas).
 */
function Regalo({ movil }: { movil: boolean }) {
  const [verQr, setVerQr] = useState(false);
  return (
    <section
      aria-label='Regalo'
      className='relative h-92 w-135 origin-[50%_60%]'
      style={{
        animation: 'fFrameIn .9s cubic-bezier(.2,.9,.3,1.15) .25s both'
      }}
    >
      <div
        aria-hidden='true'
        className='absolute top-[21.5%] right-[10.5%] bottom-[19.5%] left-[13%] rounded-[10px] bg-[#FBF6E9] shadow-[0_14px_26px_rgba(110,40,70,0.18)]'
      />
      <div
        className='absolute top-28.5 left-29 flex w-86.5 items-center justify-center gap-7.5'
        style={{ animation: `fIn .6s ease ${movil ? '.7s' : '1.6s'} both` }}
      >
        <div className='flex-none'>
          <div className='font-pinyon text-[36px] leading-none text-ciruela'>
            Tu regalo
          </div>
          <div className='mt-1 font-cinzel text-[10px] font-bold tracking-[.18em] text-ciruela'>
            {EVENTO.regaloObligatorio ? 'ES OBLIGATORIO' : 'ES OPCIONAL'}
          </div>
          <div className='mt-2.5 flex flex-col gap-1.75'>
            <Dato
              icono={
                <>
                  <rect x='3.5' y='9' width='17' height='11.5' rx='1.5' />
                  <path d='M2.5 9h19M12 9v11.5' />
                  <path d='M12 9c-1.5-3.5-5.5-4.5-6-2s3 2 6 2zM12 9c1.5-3.5 5.5-4.5 6-2s-3 2-6 2z' />
                </>
              }
            >
              En la fiesta
            </Dato>
            <Dato
              icono={
                <>
                  <rect x='6.5' y='2.5' width='11' height='19' rx='2.2' />
                  <path d='M10.5 18.5h3' />
                </>
              }
            >
              O por Yape
            </Dato>
          </div>
          <div className='mt-2 font-cormorant text-[13px] text-[#5E2A3F]'>
            Titular: <b className='text-ciruela'>{EVENTO.yapeTitular}</b>
          </div>
        </div>
        <button
          type='button'
          onClick={() => setVerQr(true)}
          aria-label='Ampliar el código QR de Yape'
          title='Toca para ampliar'
          className='group relative flex-none cursor-zoom-in rounded-xl border-0 bg-white p-1.5 shadow-[0_6px_14px_rgba(110,40,70,0.18),inset_0_0_0_1px_#E7B7C7] transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#C2577F]'
        >
          <img
            loading='lazy'
            decoding='async'
            src={conf.qrYape}
            alt=''
            className='block size-29.5'
          />
          {/* Lupa: indica que se puede ampliar */}
          <span
            aria-hidden='true'
            className='absolute -right-2 -bottom-2 grid size-7 place-items-center rounded-full bg-[#C2577F] text-white shadow-[0_3px_8px_rgba(110,40,70,0.3)] transition-transform group-hover:scale-110'
          >
            <svg
              width='14'
              height='14'
              viewBox='0 0 24 24'
              fill='none'
              stroke='currentColor'
              strokeWidth='2.4'
              strokeLinecap='round'
            >
              <circle cx='10.5' cy='10.5' r='6' />
              <path d='M15 15l5 5M10.5 8v5M8 10.5h5' />
            </svg>
          </span>
        </button>
        {verQr && <ModalQrYape onCerrar={() => setVerQr(false)} />}
      </div>
      {/* Cubierta de rosas (solo en la computadora) */}
      {!movil && (
        <div
          aria-hidden='true'
          className='pointer-events-none absolute top-[20.5%] right-[9.5%] bottom-[18.5%] left-[12%] z-2 overflow-hidden rounded-xl'
        >
          <div
            className='absolute inset-0'
            style={{
              background: 'radial-gradient(ellipse, #F3A9BF, #E98FAA)',
              animation: 'fIn .6s ease 1.5s reverse both'
            }}
          />
          {ROSAS.map(
            (
              [
                r,
                dx,
                dy,
                sp,
                espejo,
                left,
                top,
                w,
                h,
                tono,
                sat,
                brillo,
                retraso
              ],
              i
            ) => (
              <img
                loading='lazy'
                decoding='async'
                key={i}
                src={conf.rosa}
                alt=''
                className='absolute max-w-none'
                style={
                  {
                    '--r': `${r}deg`,
                    '--dx': `${dx}px`,
                    '--dy': `${dy}px`,
                    '--sp': `${sp}deg`,
                    scale: espejo ? '-1 1' : undefined,
                    left: `${left}%`,
                    top: `${top}%`,
                    width: w,
                    height: h,
                    filter: `hue-rotate(${tono}deg) saturate(${sat}) brightness(${brillo}) drop-shadow(0 4px 6px rgba(110,40,70,.22))`,
                    transform: `translate(-50%,-50%) rotate(${r}deg)`,
                    animation: `fRoseOut 1s cubic-bezier(.4,0,.6,1) ${retraso}s forwards`
                  } as CSSProperties
                }
              />
            )
          )}
        </div>
      )}
      <img
        loading='lazy'
        decoding='async'
        src={conf.marcoRegalo}
        alt=''
        aria-hidden='true'
        className='pointer-events-none absolute inset-0 z-3 size-full drop-shadow-[0_10px_14px_rgba(110,40,70,0.22)]'
      />
    </section>
  );
}

/** Pergamino "Te esperamos": se desenrolla y detrás llega el carruaje. */
function Evento() {
  const [verMapa, setVerMapa] = useState(false);
  const rodar = '1.3s cubic-bezier(.45,0,.2,1) 1.2s both';
  const carro = 'vCarr 2.4s cubic-bezier(.2,.8,.2,1) 2.2s both';
  const mascara = `url(${conf.pergamino}) 0 0/100% 100% no-repeat`;
  return (
    <section
      aria-label='Datos del evento'
      className='relative h-87.25 w-135 drop-shadow-[0_14px_20px_rgba(110,40,70,0.22)]'
      style={{ animation: 'fDropIn .7s ease .7s both' }}
    >
      <img
        loading='lazy'
        decoding='async'
        src={conf.carruaje}
        alt=''
        aria-hidden='true'
        className='absolute top-24 left-46 -z-1 h-75.75 w-110 max-w-none'
        style={{ animation: carro }}
      />
      <img
        loading='lazy'
        decoding='async'
        src={conf.pergamino}
        alt=''
        aria-hidden='true'
        className='absolute inset-0 size-full'
        style={{
          clipPath: 'inset(0 11% 0 16.5%)',
          animation: `fUnroll ${rodar}`
        }}
      />
      <div
        aria-hidden='true'
        className='absolute inset-0'
        style={{ animation: `fRollL ${rodar}` }}
      >
        <img
          loading='lazy'
          decoding='async'
          src={conf.pergamino}
          alt=''
          className='absolute inset-0 size-full'
          style={{ clipPath: 'inset(0 83.5% 0 0)' }}
        />
      </div>
      <div
        aria-hidden='true'
        className='absolute inset-0'
        style={{ animation: `fRollR ${rodar}` }}
      >
        <img
          loading='lazy'
          decoding='async'
          src={conf.pergamino}
          alt=''
          className='absolute inset-0 size-full'
          style={{ clipPath: 'inset(0 0 0 89%)' }}
        />
      </div>
      {/* El carruaje se transparenta en el papel, como tinta */}
      <div
        aria-hidden='true'
        className='pointer-events-none absolute inset-0'
        style={{
          WebkitMask: mascara,
          mask: mascara,
          clipPath: 'inset(0 11% 0 16.5%)',
          animation: 'fIn .5s ease 2.4s both'
        }}
      >
        <div className='absolute inset-0 opacity-30 mix-blend-multiply'>
          <img
            loading='lazy'
            decoding='async'
            src={conf.carruajeTinta}
            alt=''
            className='absolute top-24 left-46 h-75.75 w-110 max-w-none'
            style={{ animation: carro }}
          />
        </div>
      </div>
      <div
        className='absolute top-20 right-24.25 left-21.5 flex flex-col items-center text-center'
        style={{ animation: 'fIn .6s ease 2.35s both' }}
      >
        <div className='font-pinyon text-[36px] leading-none text-ciruela'>
          Te esperamos
        </div>
        <div className='mt-2.5 flex flex-col items-center gap-2'>
          <Dato
            tam={17}
            icono={
              <>
                <rect x='3.5' y='5' width='17' height='15.5' rx='2' />
                <path d='M3.5 10h17M8 3v4M16 3v4' />
              </>
            }
          >
            {EVENTO.diaSemana} {EVENTO.dia} de {EVENTO.mes}, {EVENTO.anio}
          </Dato>
          <Dato
            tam={17}
            icono={
              <>
                <circle cx='12' cy='12' r='8.5' />
                <path d='M12 7.5V12l3 2' />
              </>
            }
          >
            {EVENTO.hora}
          </Dato>
          <Dato
            tam={17}
            icono={
              <>
                <path d='M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z' />
                <circle cx='12' cy='10' r='2.4' />
              </>
            }
          >
            {EVENTO.lugar} · {EVENTO.ciudad}
          </Dato>
        </div>
        <a
          href={EVENTO.mapa}
          target='_blank'
          rel='noopener noreferrer'
          onClick={(e) => {
            // Sin datos de «cómo llegar», el enlace abre Google Maps como siempre
            if (!EVENTO.comoLlegar) return;
            e.preventDefault();
            setVerMapa(true);
          }}
          className='brillo mt-3 inline-flex h-8.5 items-center gap-1.75 rounded-full px-4 font-cinzel text-[11px] font-bold tracking-[.12em] text-white no-underline shadow-[0_6px_14px_rgba(158,53,97,0.3),inset_0_0_0_1.5px_rgba(255,255,255,0.35)] hover:text-white'
          style={
            {
              background: 'linear-gradient(90deg,#B4446F,#D46A93,#B4446F)',
              backgroundSize: '220% 100%',
              '--brillo-dur': '4s'
            } as CSSProperties
          }
        >
          <Brillo />
          <svg
            width='14'
            height='14'
            viewBox='0 0 24 24'
            aria-hidden='true'
            fill='none'
            stroke='#fff'
            strokeWidth='1.9'
          >
            <path d='M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z' />
            <circle cx='12' cy='10' r='2.4' />
          </svg>
          <span className='mr-[-0.12em]'>Ubicación</span>
        </a>
        {verMapa && EVENTO.comoLlegar && (
          <ModalUbicacion onCerrar={() => setVerMapa(false)} datos={EVENTO.comoLlegar} />
        )}
      </div>
    </section>
  );
}

/** Sección "Confirma tu asistencia": formulario, regalo y datos del evento. */
export function ConfirmarAsistencia() {
  // Las ventanas (verificación, política, ubicación…) van en archivos aparte: se bajan ahora, en un rato libre.
  useEffect(() => precargarModales(), []);
  const [ref, visto] = useVisto<HTMLElement>();
  const { escala: escalaBase, movil, ancho, alto, disponible } = useEscala(ref);
  // Lo que se monta al entrar en pantalla (formulario, regalo y, en pantallas anchas, el evento con su
  // carruaje) se decodifica por adelantado, apenas se monta la sección (vea predecodificar).
  useEffect(() => {
    predecodificar([
      conf.esquinaDorada,
      conf.marcoRegalo,
      conf.qrYape,
      img.floraHeader,
      img.divisor,
      img.mono,
      img.candadoCerrado,
      img.nube,
      ...(movil
        ? []
        : [
            conf.pergamino,
            conf.carruaje,
            conf.carruajeTinta,
            conf.rosa,
            img.decorIzq,
            img.decorDer,
            img.mariposa
          ])
    ]);
  }, [movil]);
  const [refLienzo, altoLienzo] = useAltoLienzo(visto, movil);
  // Alto que reserva el formulario (medido cerrado, según los campos de Ajustes): centra la columna en PC y escala el
  // lienzo en el celular.
  const [altoForm, setAltoForm] = useState(0);
  const centrarColumna = centrarColumnaPara(altoForm || TRAMO_COLUMNA);
  // PC: el lienzo mide al menos ALTO y crece si el formulario abierto no cabe (con la pregunta del medio de
  // confirmación, la autorización de un menor o los avisos de error mide más que la columna de la derecha).
  // La escala considera ese alto real: así el formulario nunca queda cortado al pie de la sección.
  const altoPC = Math.max(ALTO, altoLienzo);
  const escala = movil
    ? Math.max(
        escalaBase * PISO_MOVIL,
        Math.min(
          escalaBase,
          disponible / altoMovil(altoForm || FORM_MOVIL_INICIAL)
        )
      )
    : altoPC === ALTO
      ? escalaBase
      : Math.min(1, (alto - MARGEN_SUP - 24) / altoPC, (ancho - 32) / ANCHO);
  const enPantalla = useEnPantalla(ref);
  useSonidos(visto, enPantalla, movil);

  const columna = (
    <div
      className='flex flex-col gap-1'
      style={{ marginTop: COLUMNA_TOP + centrarColumna }}
    >
      <Regalo movil={movil} />
      <Evento />
    </div>
  );

  return (
    <section
      ref={ref}
      id='confirmar'
      aria-labelledby='confirmar-titulo'
      className={`relative overflow-hidden font-cormorant text-tinta ${movil ? 'min-h-(--alto-pantalla)' : 'h-[max(720px,var(--alto-pantalla))]'}`}
    >
      <Decoracion movil={movil} />
      {visto ? (
        <>
          {movil ? (
            // Celular: formulario y regalo apilados (vea ANCHO_MOVIL); la sección crece con el contenido.
            <div
              className='relative z-3 flex justify-center pb-18'
              style={{ paddingTop: ARRIBA_MOVIL }}
            >
              <div
                style={{
                  width: ANCHO_MOVIL * escala,
                  height: altoLienzo * escala
                }}
              >
                <div
                  ref={refLienzo}
                  className='xf-movil flex origin-top-left flex-col items-center'
                  style={{
                    gap: SEPARACION_MOVIL,
                    width: ANCHO_MOVIL,
                    transform: `scale(${escala})`
                  }}
                >
                  <FormularioListo onReservado={setAltoForm} />
                  <div
                    style={{
                      width: ANCHO_MOVIL,
                      height: 368 * ESCALA_REGALO_MOVIL
                    }}
                  >
                    <div
                      className='origin-top-left'
                      style={{
                        width: 540,
                        transform: `scale(${ESCALA_REGALO_MOVIL})`
                      }}
                    >
                      <Regalo movil />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div
              className='absolute inset-x-0 bottom-0 z-3 flex items-center justify-center'
              style={{ top: MARGEN_SUP }}
            >
              <div style={{ width: ANCHO * escala, height: altoPC * escala }}>
                <div
                  ref={refLienzo}
                  className='flex origin-top-left items-start gap-9'
                  style={{
                    width: ANCHO,
                    minHeight: ALTO,
                    paddingBottom: PIE_LIENZO_PC,
                    transform: `scale(${escala})`
                  }}
                >
                  <FormularioListo onReservado={setAltoForm} pc />
                  {columna}
                </div>
              </div>
            </div>
          )}
        </>
      ) : (
        <h2 id='confirmar-titulo' className='sr-only'>
          Confirma tu asistencia
        </h2>
      )}
    </section>
  );
}

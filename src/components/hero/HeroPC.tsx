import {
  useCallback,
  useEffect,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { ASPECTO_PAJARO, FILTRO_PAJARO_AZUL, img } from './assets';
import { Destello, EsquinaFlores, Mariposa, SimbolosSvg } from './Decor';
import { LibroCuento } from './LibroCuento';
import './hero.css';
import { BotonConfirmar } from './BotonConfirmar';
import { BotonSonido } from './BotonSonido';
import { useAnchoMinimo } from './pantalla';
import { usePausaFueraDePantalla } from '../vestimenta/animacion';
import { useEscenaIniciada } from './escena';
import { detenerMusica, iniciarMusica } from './musica';
import { campanitaBoton, detenerPajaros, iniciarPajaros } from './sonidos';
import { QUINCEANERA } from '../../datos';

type Vuelo = {
  w: number;
  h: number;
  path: string;
  dur: string;
  delay: string;
  flap: string;
};

/** Mariposas que revolotean a cada lado del arco: dos por lado como máximo. */
const VUELOS_IZQ: Vuelo[] = [
  {
    w: 42,
    h: 28,
    path: 'hFlyL0',
    dur: '14s',
    delay: '0s',
    flap: '0.42s',
  },
  {
    w: 34,
    h: 22,
    path: 'hFlyL1',
    dur: '19s',
    delay: '-6s',
    flap: '0.5s',
  },
];
const VUELOS_DER: Vuelo[] = [
  {
    w: 42,
    h: 28,
    path: 'hFlyR0',
    dur: '14s',
    delay: '0s',
    flap: '0.42s',
  },
  {
    w: 34,
    h: 22,
    path: 'hFlyR1',
    dur: '19s',
    delay: '-6s',
    flap: '0.5s',
  },
];

/** Destellos del fondo: [posición, tamaño px, duración, retraso]. */
const DESTELLOS: [CSSProperties, number, string, string][] = [
  [{ left: '13%', top: '40%' }, 16, '2.6s', '0s'],
  [{ left: '30%', top: '12%' }, 12, '3s', '0.8s'],
  [{ left: '33%', top: '74%' }, 14, '2.2s', '1.4s'],
  [{ right: '13%', top: '44%' }, 18, '2.8s', '0.4s'],
  [{ right: '31%', top: '18%' }, 12, '2.4s', '1.1s'],
  [{ right: '30%', top: '80%' }, 14, '3.2s', '0.2s'],
  [{ left: '18%', top: '8%' }, 10, '2.7s', '1.8s'],
  [{ right: '18%', top: '6%' }, 10, '2.5s', '0.6s'],
];

type Pajaro = {
  /** Posición (left/right/top/bottom); se calcula respecto al arco o a las nubes. */
  pos: CSSProperties;
  /** 'azul' es el mismo pájaro rosado con FILTRO_PAJARO_AZUL. */
  color: 'azul' | 'rosado';
  /** Los sprites miran a la derecha; `mirarIzq` los refleja. */
  mirarIzq?: boolean;
  aleteo: string;
  flote: string;
  delay: number;
};

/** Borde del arco (600px de ancho, centrado). */
const ARCO_IZQ = (sep: number) => `calc(50% + 300px + ${sep}px)`;
/** Alto de la imagen de nube según su ancho (415×326). */
const ALTO_NUBE = 326 / 415;
/** Justo por encima de la nube inferior (ancho `w`, hundida `hundida`% bajo el borde). */
const SOBRE_NUBE = (w: string, hundida: number, margen: number) =>
  `calc(${w} * ${ALTO_NUBE} - ${hundida}cqh + ${margen}px)`;
const NUBE_INF_IZQ = 'min(38vw, 560px)';
const NUBE_INF_DER = 'min(36vw, 520px)';
const NUBE_FLOTANTE = 'min(19vw, 280px)';

/**
 * Pajaritos que aletean en su sitio, tres por lado, mirando hacia el libro.
 * Repartidos en los huecos: junto al arco arriba, entre las ramas / bajo la nube
 * flotante, y sobre las nubes inferiores (nunca encima de ellas).
 */
const PAJAROS: Pajaro[] = [
  // Izquierda
  {
    pos: { right: ARCO_IZQ(-40), top: 64 },
    color: 'rosado',
    aleteo: '0.44s',
    flote: '3s',
    delay: 1.3,
  },
  {
    pos: { right: ARCO_IZQ(50), top: 200 },
    color: 'azul',
    aleteo: '0.5s',
    flote: '2.6s',
    delay: 1.1,
  },
  {
    pos: {
      left: `calc(${NUBE_INF_IZQ} * 0.32)`,
      bottom: SOBRE_NUBE(NUBE_INF_IZQ, 5, 80),
    },
    color: 'rosado',
    aleteo: '0.46s',
    flote: '3.2s',
    delay: 1.6,
  },
  // Derecha
  {
    pos: { left: ARCO_IZQ(-40), top: 72 },
    color: 'azul',
    mirarIzq: true,
    aleteo: '0.42s',
    flote: '2.9s',
    delay: 1.4,
  },
  {
    pos: {
      right: `calc(4% + ${NUBE_FLOTANTE} / 2 - 29px)`,
      top: `calc(12cqh + ${NUBE_FLOTANTE} * 0.72)`,
    },
    color: 'rosado',
    mirarIzq: true,
    aleteo: '0.48s',
    flote: '2.8s',
    delay: 1.2,
  },
  {
    pos: {
      right: `calc(${NUBE_INF_DER} * 0.62)`,
      bottom: SOBRE_NUBE(NUBE_INF_DER, 6, 24),
    },
    color: 'azul',
    mirarIzq: true,
    aleteo: '0.45s',
    flote: '3.3s',
    delay: 1.7,
  },
];

/** Todos los pájaros miden lo mismo (alto en px; el ancho sale de cada hoja). */
const ALTO_PAJARO = 70;

function Pajaros() {
  return (
    <>
      {PAJAROS.map((p, i) => (
        <div
          key={i}
          className='absolute'
          style={{
            ...p.pos,
            height: ALTO_PAJARO,
            aspectRatio: ASPECTO_PAJARO,
            transform: p.mirarIzq ? 'scaleX(-1)' : undefined,
            animation: `hFade 1.2s ease ${p.delay}s both`,
          }}
        >
          <div
            className='size-full'
            style={{
              animation: `pHover ${p.flote} ease-in-out ${-i * 0.7}s infinite`,
              filter: p.color === 'azul' ? FILTRO_PAJARO_AZUL : undefined,
            }}
          >
            <div
              className='size-full bg-no-repeat drop-shadow-[0_6px_6px_rgba(122,46,80,0.18)]'
              style={{
                backgroundImage: `url(${img.pajaro})`,
                backgroundSize: '400% 100%',
                animation: `pFlap ${p.aleteo} steps(4, jump-none) infinite`,
              }}
            />
          </div>
        </div>
      ))}
    </>
  );
}

function Enjambre({
  vuelos,
  style,
}: {
  vuelos: Vuelo[];
  style: CSSProperties;
}) {
  return (
    <div className='absolute w-[calc(48%-305px)]' style={style}>
      {vuelos.map((v) => (
        <div
          key={v.path}
          className='absolute top-0 left-0'
          style={{
            width: v.w,
            height: v.h,
            animation: `${v.path} ${v.dur} ease-in-out ${v.delay} infinite`,
          }}
        >
          <div className='relative size-full perspective-[160px] animate-[hTilt_3.2s_ease-in-out_infinite_alternate]'>
            <Mariposa src={img.mariposa} flap={v.flap} />
          </div>
        </div>
      ))}
    </div>
  );
}

/** Tallos de las ramas (viewBox 400×340; el origen es el lado exterior, junto a los ramos de esquina). */
const TALLOS = [
  'M0 58 C 60 48 105 82 150 118 C 195 154 230 192 272 212 C 314 232 352 258 384 318',
  'M150 118 C 160 92 186 70 226 62',
  'M232 186 C 252 160 284 146 322 144',
  'M108 86 C 102 122 92 152 72 182',
  'M318 244 C 322 270 310 292 288 308',
  'M60 52 C 58 30 66 14 84 4',
  'M226 62 C 238 58 246 66 240 74 C 236 78 230 74 233 70',
  'M322 144 C 334 142 340 152 332 158 C 327 161 322 156 326 153',
];

/** Hojas a lo largo de los tallos: [x, y, ángulo, escala]. */
const HOJAS: [number, number, number, number][] = [
  [30, 57, 52, 0.97],
  [54, 61, -33, 0.95],
  [77, 69, 72, 0.93],
  [99, 81, -17, 0.9],
  [119, 94, 84, 0.88],
  [140, 110, -10, 0.86],
  [157, 123, 87, 0.83],
  [176, 140, -7, 0.81],
  [194, 156, 89, 0.79],
  [212, 171, -8, 0.77],
  [230, 185, 86, 0.74],
  [251, 200, -15, 0.72],
  [269, 210, 75, 0.7],
  [291, 221, -19, 0.68],
  [312, 234, 82, 0.65],
  [332, 250, -7, 0.63],
  [348, 266, 96, 0.61],
  [364, 286, 6, 0.58],
  [377, 305, 107, 0.56],
  [157, 105, -9, 0.75],
  [168, 91, -93, 0.68],
  [183, 79, 15, 0.62],
  [199, 70, -72, 0.55],
  [214, 65, 32, 0.48],
  [242, 175, 4, 0.75],
  [257, 163, -80, 0.69],
  [273, 155, 25, 0.62],
  [290, 149, -63, 0.56],
  [308, 145, 40, 0.5],
  [105, 102, 150, 0.75],
  [101, 119, 58, 0.69],
  [95, 136, 158, 0.62],
  [89, 153, 67, 0.56],
  [80, 168, 168, 0.5],
  [319, 259, 143, 0.73],
  [314, 276, 65, 0.64],
  [305, 292, 177, 0.56],
  [293, 304, 92, 0.47],
  [60, 37, -33, 0.71],
  [66, 20, -106, 0.6],
  [79, 7, 13, 0.48],
];

/** Florecitas en las puntas de algunas ramas. */
const BROTES: [number, number][] = [
  [72, 184],
  [288, 310],
  [386, 320],
  [200, 66],
];

/**
 * Ramas pintadas sobre la pared: salen de detrás de los ramos de las esquinas
 * hacia el arco. Tonos rosa de baja opacidad, como el patrón del fondo.
 */
export function Ramas({
  lado,
  borde = 306,
  abajo = false,
}: {
  lado: 'izq' | 'der';
  /** Distancia (px) del centro al punto donde las ramas tocan el arco. */
  borde?: number;
  /** Ancladas abajo y volteadas: trepan desde las esquinas inferiores, como raíces. */
  abajo?: boolean;
}) {
  return (
    <svg
      viewBox='0 0 400 340'
      className='absolute h-[340px] w-[400px] overflow-visible'
      style={{
        [lado === 'izq' ? 'right' : 'left']: `calc(50% + ${borde}px)`,
        [abajo ? 'bottom' : 'top']: 0,
        transform: `scale(${lado === 'der' ? -1 : 1}, ${abajo ? -1 : 1})`,
      }}
    >
      <g
        fill='none'
        stroke='#C06C8A'
        strokeOpacity='0.42'
        strokeLinecap='round'
      >
        {TALLOS.map((d, i) => (
          <path
            key={i}
            d={d}
            pathLength={1}
            strokeWidth={i === 0 ? 1.8 : 1.2}
            strokeDasharray='1'
            style={{ animation: `hGrow 2.6s ease-out ${0.5 + i * 0.12}s both` }}
          />
        ))}
      </g>
      <g
        fill='#FFF1F5'
        fillOpacity='0.55'
        stroke='#C06C8A'
        strokeOpacity='0.4'
        strokeWidth='0.8'
        className='animate-[hFade_1.4s_ease_1.6s_both]'
      >
        {HOJAS.map(([x, y, a, sc], i) => (
          <path
            key={i}
            d='M0 0 C 4 -5 12 -5 16 0 C 12 5 4 5 0 0 Z M1 0 H14'
            transform={`translate(${x} ${y}) rotate(${a}) scale(${sc})`}
          />
        ))}
      </g>
      <g className='animate-[hFade_1.2s_ease_2.4s_both]'>
        {BROTES.map(([x, y], i) => (
          <g key={i} transform={`translate(${x} ${y})`}>
            {[0, 72, 144, 216, 288].map((r) => (
              <circle
                key={r}
                cx='0'
                cy='-3'
                r='2.6'
                fill='#FFFFFF'
                fillOpacity='0.7'
                transform={`rotate(${r})`}
              />
            ))}
            <circle r='1.4' fill='#D9718F' fillOpacity='0.6' />
          </g>
        ))}
      </g>
    </svg>
  );
}

/**
 * Enredadera que se trenza en el borde del arco: continúa la punta de cada rama
 * y sube por la franja pasando por delante y por detrás (los tramos "por detrás"
 * se cortan al cruzar la franja). Coordenadas del arco: 600px de ancho, radio 300.
 * Generada por código; termina antes de la zona que tapa el libro.
 */
const TRENZA = [
  'M-22 308 C -16 306 -9 307 -4 310.5',
  'M-4.6 310.6 L-4.1 308.5 L-2.8 306.4 L-0.6 304.3 L2.1 302.2 L5.1 300.2 L8.2 298.2 L11.1 296.2 L13.4 294.3 L15.1 292.4 L16.0 290.4 L15.9 288.5 L15.0 286.5 L13.3 284.4',
  'M-1.2 271.2 L-2.1 269.0 L-2.1 266.9 L-1.3 264.9 L0.4 263.0 L2.8 261.2 L5.6 259.6 L8.7 258.0 L11.8 256.4 L14.6 254.8 L17.0 253.2 L18.6 251.5 L19.6 249.6 L19.6 247.7 L18.9 245.5',
  'M6.4 228.4 L6.1 226.1 L6.5 224.1 L7.8 222.3 L9.7 220.7 L12.2 219.2 L15.1 217.9 L18.2 216.7 L21.3 215.5 L24.0 214.3 L26.3 213.0 L28.0 211.4 L29.0 209.7 L29.2 207.7 L28.8 205.5',
  'M20.2 187.2 L20.4 185.0 L21.2 183.1 L22.8 181.5 L24.9 180.2 L27.5 179.1 L30.4 178.2 L33.5 177.3 L36.4 176.5 L39.0 175.5 L41.3 174.4 L42.9 173.0 L44.0 171.4 L44.5 169.4',
  'M40.4 146.4 L41.6 144.8',
];
const HOJAS_TRENZA: [number, number, number, number][] = [
  [16.0, 290.4, -208, 0.53],
  [-2.1, 266.9, 36, 0.65],
  [19.6, 249.6, -200, 0.49],
  [6.5, 224.1, 44, 0.6],
  [29.0, 209.7, -192, 0.46],
  [20.4, 185.0, 52, 0.55],
  [44.0, 171.4, -183, 0.42],
  [40.4, 146.4, 61, 0.5],
];
const FIN_TRENZA = [41.6, 144.8];

function TrenzaArco() {
  const lado = (
    <>
      <g
        fill='none'
        stroke='#C06C8A'
        strokeOpacity='0.5'
        strokeWidth='1.3'
        strokeLinecap='round'
      >
        {TRENZA.map((d, i) => (
          <path
            key={i}
            d={d}
            pathLength={1}
            strokeDasharray='1'
            style={{ animation: `hGrow 0.5s linear ${2.2 + i * 0.32}s both` }}
          />
        ))}
        <path
          d={`M${FIN_TRENZA[0]} ${FIN_TRENZA[1]} c 4 -7 12 -5 10 1 c -2 4 -7 2 -5 -1`}
          pathLength={1}
          strokeDasharray='1'
          style={{
            animation: `hGrow 0.6s linear ${2.2 + TRENZA.length * 0.32}s both`,
          }}
        />
      </g>
      <g
        fill='#FFF1F5'
        fillOpacity='0.55'
        stroke='#C06C8A'
        strokeOpacity='0.4'
        strokeWidth='0.8'
        className='animate-[hFade_1.2s_ease_3.2s_both]'
      >
        {HOJAS_TRENZA.map(([x, y, a, sc], i) => (
          <path
            key={i}
            d='M0 0 C 4 -5 12 -5 16 0 C 12 5 4 5 0 0 Z M1 0 H14'
            transform={`translate(${x} ${y}) rotate(${a}) scale(${sc})`}
          />
        ))}
      </g>
    </>
  );
  return (
    <svg
      aria-hidden='true'
      viewBox='0 0 600 600'
      className='pointer-events-none absolute top-2.5 left-[calc(50%-300px)] h-[600px] w-[600px] overflow-visible'
    >
      {lado}
      <g transform='translate(600 0) scale(-1 1)'>{lado}</g>
    </svg>
  );
}

/**
 * La imagen de la nube tiene la base recortada en recto (está pensada para apoyarse
 * en el borde de la pantalla). En la nube que flota se desvanece la parte de abajo.
 */
const NUBE_FLOTANTE_MASK =
  'radial-gradient(ellipse 75% 70% at 50% 38%, #000 55%, transparent 100%)';

/** Desde qué esquina entra cada grupo: desplazamiento inicial (x, y). */
const DESDE = {
  'sup-izq': ['-160px', '-160px'],
  'sup-der': ['160px', '-160px'],
  'inf-izq': ['-180px', '180px'],
  'inf-der': ['180px', '180px'],
} as const;

/** Capa que hace emerger su contenido en diagonal desde una esquina de la pantalla. */
function Esquina({
  desde,
  delay,
  className,
  children,
}: {
  desde: keyof typeof DESDE;
  delay: number;
  className?: string;
  children: ReactNode;
}) {
  const [x, y] = DESDE[desde];
  return (
    <div
      className={`pointer-events-none absolute inset-0 ${className ?? ''}`}
      style={
        {
          '--ex': x,
          '--ey': y,
          animation: `hCorner 1.8s cubic-bezier(0.22, 1, 0.36, 1) ${delay}s both`,
        } as CSSProperties
      }
    >
      {children}
    </div>
  );
}

/** Tiempo desde que el libro empieza a abrirse hasta que aparece el botón. */
const RETRASO_BOTON_MS = 2400;
/** Subida conjunta del libro y el botón. */
const SUBIDA = '1.1s cubic-bezier(0.22, 1, 0.36, 1)';
/**
 * Cuánto bajar el libro para que quede centrado en vertical mientras no hay botón:
 * está anclado a 80px del fondo (con 16px arriba), así que se baja la diferencia.
 */
const DESPLAZAMIENTO_CENTRADO =
  'calc(80px - (100cqh - min(calc(100cqh - 96px), calc((100cqw - 32px) * 16 / 9), 840px)) / 2)';

/** Franja superior con el nombre, tiaras y flores laterales. Desactivada para dar más alto a la tarjeta. */
const MOSTRAR_HEADER = false;

/** Hilo del que cuelga el libro. */
function Hilo({ x }: { x: string }) {
  return (
    <>
      <div
        aria-hidden='true'
        className='absolute bottom-[calc(100%-6px)] h-[100cqh] w-[3px] rounded-[2px] animate-[hFade_1.2s_ease_both]'
        style={{
          left: `calc(${x} - 1.5px)`,
          background:
            'repeating-linear-gradient(160deg, #F2C2D0 0 3px, #C4628A 3px 6px)',
          boxShadow: '0 0 2px rgba(122, 46, 80, 0.25)',
        }}
      />
      <img
        src={img.mono}
        alt=''
        aria-hidden='true'
        className='absolute -top-3 z-3 h-[19px] w-[18px] drop-shadow-[0_2px_3px_rgba(122,46,80,0.35)]'
        style={{ left: `calc(${x} - 9px)` }}
      />
    </>
  );
}

const sombraFloral = 'drop-shadow-[0_12px_16px_rgba(122,46,80,0.22)]';

/**
 * El primer tiempo del vals cae en el golpe del primer polvo de hada: su soplo
 * arranca a los 0.3 s y llega al máximo a 0.35 × 1.5 s después (~0.825 s).
 */
// const GOLPE_POLVO_MS = 300 + 0.35 * 1500
// const INICIO_MUSICA_MS = GOLPE_POLVO_MS - ADELANTO_MUSICA * 1000

/**
 * Primer canto de pájaros, desde que monta el hero: al terminar las dos estelas de
 * polvo de hada (0.3 s + 1.5 s y 0.55 s + 1.25 s → ~1.8 s).
 */
const INICIO_PAJAROS_MS = 1900;

/**
 * Ancho con sitio a los lados del arco (600px). Por debajo, la decoración que lo rodea
 * queda fuera de pantalla o detrás del libro y no se monta.
 */
const ANCHO_AMPLIO = 700;

/** Hero de escritorio "Libro de cuento". */
export function HeroPC({ abierta = false, onLibroAbierto }: { abierta?: boolean; onLibroAbierto?: () => void }) {
  // El botón aparece poco antes de que termine la animación del libro
  // (al abrirse, la tapa gira y el contenido entra durante ~3 s).
  const amplio = useAnchoMinimo(ANCHO_AMPLIO);
  const pausaDecoracion = usePausaFueraDePantalla<HTMLDivElement>();
  const [libroAbierto, setLibroAbierto] = useState(false);
  const [mostrarBoton, setMostrarBoton] = useState(false);
  // Terminada la apertura (sincronizada con sonidos), el hero entero, libro incluido, se pausa al salir de
  // pantalla: sus destellos, vaivenes y la ardilla seguían corriendo con la sección 2 a la vista y
  // trababan el desplazamiento en el visor de WhatsApp.
  const [aperturaTerminada, setAperturaTerminada] = useState(false);
  const pausaHero = usePausaFueraDePantalla<HTMLDivElement>(aperturaTerminada);
  const handleAbierto = useCallback(() => {
    setLibroAbierto(true);
    onLibroAbierto?.();
  }, [onLibroAbierto]);
  useEffect(() => {
    if (!libroAbierto) return;
    const t = window.setTimeout(() => {
      setMostrarBoton(true);
      campanitaBoton({ retraso: 0.3 });
    }, RETRASO_BOTON_MS);
    const fin = window.setTimeout(() => setAperturaTerminada(true), RETRASO_BOTON_MS + 2500);
    return () => {
      window.clearTimeout(t);
      window.clearTimeout(fin);
    };
  }, [libroAbierto]);

  // Vals de fondo: entra en el golpe del primer polvo de hada (ver SONIDOS_INTRO en LibroCuento).
  // useEffect(() => {
  //   const t = window.setTimeout(iniciarMusica, abierta ? 0 : INICIO_MUSICA_MS)
  //   return () => {
  //     window.clearTimeout(t)
  //     detenerMusica()
  //   }
  // }, [abierta])

  // Música y pájaros arrancan con la escena (el toque de la entrada), no al montarse: el hero se monta
  // antes, en pausa detrás del velo (vea EscenaIniciada).
  const iniciada = useEscenaIniciada();
  useEffect(() => {
    if (!iniciada) return;
    iniciarMusica();

    return () => {
      detenerMusica();
    };
  }, [iniciada]);

  // Pájaros: empiezan a cantar cuando terminan los polvos de hada.
  useEffect(() => {
    if (!iniciada) return;
    iniciarPajaros(abierta ? 1500 : INICIO_PAJAROS_MS);
    return detenerPajaros;
  }, [abierta, iniciada]);

  return (
    // Sin fondo propio: el patrón del body (index.css) sigue sin cortes en la sección siguiente.
    // Solo recorta en horizontal: la sombra del libro continúa sobre la sección siguiente
    // en vez de cortarse en recto (la decoración se recorta en su propio contenedor).
    <div ref={pausaHero} className='relative min-h-[var(--alto-pantalla)] overflow-x-clip font-cormorant text-tinta'>
      <SimbolosSvg />
      <BotonSonido />

      {MOSTRAR_HEADER && (
        <>
          <header className='relative z-5 flex h-12 items-center justify-center gap-6 border-b border-[rgba(213,122,142,0.55)] bg-[rgba(255,246,249,0.62)] shadow-[0_6px_24px_rgba(158,46,88,0.12)] backdrop-blur-[6px]'>
            <img
              src={img.tiara}
              alt=''
              aria-hidden='true'
              className='h-[30px] w-14 object-contain'
            />
            <span className='-mt-2 font-pinyon text-[28px] leading-none text-frambuesa'>
              {QUINCEANERA.completo}
            </span>
            <img
              src={img.tiara}
              alt=''
              aria-hidden='true'
              className='h-[30px] w-14 object-contain'
            />
            <img
              src={img.divisor}
              alt=''
              aria-hidden='true'
              className='absolute -bottom-[14px] left-[calc(50%-110px)] h-[30px] w-[220px] object-contain'
            />
          </header>

          {/* Flores del encabezado */}
          <div
            aria-hidden='true'
            className='pointer-events-none absolute -top-1 left-[170px] z-6 h-[58px] w-[min(21vw,300px)] animate-[hEmergeX_2s_cubic-bezier(0.3,0.7,0.2,1)_0.6s_both]'
          >
            <img
              src={img.floraHeader}
              alt=''
              className='size-full object-contain object-[0_50%]'
            />
          </div>
          <div
            aria-hidden='true'
            className='pointer-events-none absolute -top-1 right-[170px] z-6 h-[58px] w-[min(21vw,300px)] animate-[hEmergeX_2s_cubic-bezier(0.3,0.7,0.2,1)_0.6s_both]'
            style={{ transform: 'scaleX(-1)' }}
          >
            <img
              src={img.floraHeader}
              alt=''
              className='size-full object-contain object-[0_50%]'
            />
          </div>
        </>
      )}
      <Esquina desde='sup-izq' delay={0.15} className='z-7'>
        <EsquinaFlores
          className='-top-[46px] -left-[26px] z-7 size-[min(22vw,310px)] origin-[10%_10%]'
          sway='hSway 12s ease-in-out infinite'
        />
      </Esquina>
      <Esquina desde='sup-der' delay={0.3} className='z-7'>
        <EsquinaFlores
          className='-top-[46px] -right-[26px] z-7 size-[min(22vw,310px)]'
          flip='scaleX(-1)'
          sway='hSway 13s ease-in-out 1s infinite'
        />
      </Esquina>

      <main
        // El alto fijo de la pantalla (vea fijarAltoPantalla), no `vh`: en el celular `100vh` incluye la barra
        // del navegador y el botón (anclado al fondo) quedaba debajo de ella.
        className='relative h-[max(540px,calc(var(--alto-pantalla)-var(--alto-header)))]'
        style={
          {
            containerType: 'size',
            '--alto-header': MOSTRAR_HEADER ? '48px' : '0px',
          } as CSSProperties
        }
      >
        {/* Decoración de fondo (en pausa cuando el hero no se ve: vea usePausaFueraDePantalla) */}
        <div
          ref={pausaDecoracion}
          aria-hidden='true'
          className='pointer-events-none absolute inset-0 overflow-hidden'
        >
          {/* Viñeteado: se desvanece abajo para que el tono empate con la sección siguiente */}
          <div
            className='absolute inset-0'
            style={{
              background:
                'radial-gradient(ellipse 70% 85% at 50% 48%, rgba(255, 246, 249, 0.75) 0%, rgba(255, 246, 249, 0.2) 45%, rgba(200, 90, 135, 0.22) 100%)',
              maskImage:
                'linear-gradient(to bottom, #000 calc(100% - 240px), transparent)',
            }}
          />
          {/*
            En el celular el libro ocupa casi todo el ancho: el arco, sus ramas y la nube flotante
            quedan fuera de pantalla o tapados, así que ni se montan (menos imágenes y animaciones).
          */}
          {amplio && (<>
          {/* Arco */}
          <div
            className='absolute top-2.5 bottom-[30px] left-[calc(50%-300px)] w-[600px] rounded-t-[300px] rounded-b-[28px] border-[1.5px] border-[rgba(196,98,138,0.55)]'
            style={{
              boxShadow:
                'inset 0 0 0 10px rgba(255, 255, 255, 0.22), inset 0 0 0 11.5px rgba(196, 98, 138, 0.35)',
              background:
                'radial-gradient(ellipse at 50% 35%, rgba(255, 250, 252, 0.7), rgba(255, 250, 252, 0.15) 70%)',
            }}
          />

          {/* Ramas pintadas en la pared (detrás de nubes y ramos) */}
          <Ramas lado='izq' />
          <Ramas lado='der' />
          <TrenzaArco />

          {/* Nubes y ramos */}
          <img
            src={img.nube}
            alt=''
            className='absolute top-[12%] right-[4%] w-[min(19vw,280px)] opacity-80 animate-[hFloat_11s_ease-in-out_infinite]'
            style={{
              transform: 'scaleX(-1)',
              maskImage: NUBE_FLOTANTE_MASK,
              WebkitMaskImage: NUBE_FLOTANTE_MASK,
            }}
          />
          </>)}
          <img
            src={img.mono}
            alt=''
            className='absolute -top-1.5 left-[calc(50%-17px)] h-9 w-[34px]'
          />
          <Esquina desde='inf-izq' delay={0.45}>
            <img
              src={img.nube}
              alt=''
              className='absolute -bottom-[5%] -left-[4%] w-[min(38vw,560px)] max-w-none opacity-95'
            />
            <div className='absolute bottom-[7%] left-[4%] w-[min(25vw,370px)] rotate-8'>
              <img
                src={img.decorIzq}
                alt=''
                className={`w-full origin-[20%_80%] animate-[hSway_11s_ease-in-out_infinite] ${sombraFloral}`}
              />
            </div>
            <img
              src={img.nube}
              alt=''
              className='absolute -bottom-[9%] -left-[2%] w-[min(24vw,350px)] max-w-none -scale-x-100'
            />
          </Esquina>
          <Esquina desde='inf-der' delay={0.6}>
            <img
              src={img.nube}
              alt=''
              className='absolute -right-[4%] -bottom-[6%] w-[min(36vw,520px)] max-w-none -scale-x-100 opacity-95'
            />
            <div className='absolute right-[5%] bottom-[7%] w-[min(25vw,370px)] -rotate-8'>
              <img
                src={img.decorDer}
                alt=''
                className={`w-full origin-[80%_80%] animate-[hSway_10s_ease-in-out_infinite] ${sombraFloral}`}
              />
            </div>
          </Esquina>

          {/* Mariposas, pájaros y destellos: a los lados del arco o detrás del libro en el celular */}
          {amplio && (<>
          <Enjambre
            vuelos={VUELOS_IZQ}
            style={{ left: '2%', top: '12%', height: '54%' }}
          />
          <Enjambre
            vuelos={VUELOS_DER}
            style={{ left: 'calc(50% + 305px)', top: '10%', height: '60%' }}
          />
          <Pajaros />

          {DESTELLOS.map(([pos, size, dur, delay], i) => (
            <Destello
              key={i}
              symbol='hSpark'
              style={{
                ...pos,
                width: size,
                height: size,
                animation: `hTwinkle ${dur} ease-in-out ${delay} infinite`,
              }}
            />
          ))}
          </>)}
        </div>

        {/* Libro colgante: centrado al inicio; sube cuando aparece el botón */}
        <div
          className='absolute right-0 bottom-[80px] left-0 z-2 mx-auto h-[min(calc(100cqh-96px),calc((100cqw-32px)*16/9),840px)] w-[min(calc((100cqh-96px)*9/16),calc(100cqw-32px),472.5px)] drop-shadow-[0_30px_50px_rgba(122,33,70,0.32)] animate-[hFade_1s_ease_both]'
          style={{
            transform: mostrarBoton
              ? 'none'
              : `translateY(${DESPLAZAMIENTO_CENTRADO})`,
            transition: `transform ${SUBIDA}`,
          }}
        >
          <Hilo x='22%' />
          <Hilo x='78%' />
          <div
            className='absolute inset-0 flex items-center justify-center'
            style={{ containerType: 'size' }}
          >
            <LibroCuento abierta={abierta} onAbierto={handleAbierto} />
          </div>
        </div>

        {/* Llamado a la acción: lleva a la sección de código de vestimenta */}
        <BotonConfirmar
          visible={mostrarBoton}
          destino='vestimenta'
          paso='1/3'
          className='absolute right-0 bottom-0 left-0 z-3'
        />
      </main>
    </div>
  );
}

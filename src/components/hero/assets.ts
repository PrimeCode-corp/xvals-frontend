import { imagenes } from '../imagenes'
import { ES_MOVIL } from './pantalla'

/**
 * Imágenes del hero, por nombre de archivo en src/assets/hero/ (sin extensión). Cada una sale en
 * AVIF o WebP según el navegador (vea ../imagenes.ts).
 */
const f = imagenes(
  import.meta.glob<string>(
    ['../../assets/hero/*.{webp,avif}', '../../assets/hero/movil/*.{webp,avif}', '!../../assets/hero/personaje.*'],
    { eager: true, import: 'default' },
  ),
)
/**
 * En el celular, la versión de `movil/` de las que allí se dibujan mucho más chicas que su tamaño
 * real (medido a 3× de densidad, con margen). Vea ES_MOVIL.
 */
const m = (nombre: string) => f(ES_MOVIL ? `movil/${nombre}` : nombre)

export const img = {
  candadoAbierto: f('candado-abierto'),
  candadoCerrado: f('candado-cerrado'),
  capitularE: m('capitular-e'),
  castilloArco: f('castillo-arco'),
  castilloPopup: f('castillo-popup'),
  decorDer: f('decor-der'),
  decorIzq: f('decor-izq'),
  destello: f('destello'),
  divisor: f('divisor'),
  enredadera: m('enredadera'),
  esquinero: f('esquinero'),
  estela: f('estela'),
  estrella1: f('estrella-1'),
  estrella2: f('estrella-2'),
  floraCta: f('flora-cta'),
  floraHeader: f('flora-header'),
  mono: f('mono'),
  /** En computadora se ve más grande que su tamaño real: va con más calidad (la de `movil/` es la de antes). */
  nube: m('nube'),
  /** Quinceañera con vestido rosa de volantes (720×902, fondo transparente). */
  quinceanera: f('quinceanera'),
  /** 3 fotogramas: ojos abiertos, entrecerrados, cerrados. */
  ardilla: f('ardilla'),
  /**
   * El único pájaro: hoja de 4 fotogramas de aleteo, alineados por el pico. Es rosado; los azules
   * son el mismo con FILTRO_PAJARO_AZUL.
   */
  pajaro: f('pajaro-rosado'),
  tiara: f('tiara'),
  marcoNombre: f('marco-nombre'),
  marcoPagina: f('marco-pagina'),
  /** La única mariposa: todas las que vuelan en la invitación usan esta imagen. */
  mariposa: f('mariposa-1'),
  /**
   * Hojas de las hadas. En el celular, las de movil/: 64 % de la resolución y algo más comprimidas
   * (mismos fotogramas). Allí además se dibujan un 20 % más pequeñas (ESCALA_MOVIL en Hadas.tsx).
   */
  hadaA: [m('hada-a-1'), m('hada-a-2'), m('hada-a-3')],
  hadaB: [m('hada-b-1'), m('hada-b-2'), m('hada-b-3')],
  flores: {
    esquina: f('flores-esquina'),
    ramo: f('flores-ramo'),
    rosa: m('flores-rosa'),
  },
}

/**
 * Vuelve azul al pájaro rosado (`img.pajaro`). Valores buscados para igualar al pájaro azul original
 * (tono ~214°, saturación media y sus zonas casi blancas): azul lavanda suave, no celeste saturado.
 * Gira todos los colores: el ala dorada, el pico y las patas también cambian de tono, cosa que a su
 * tamaño casi no se nota. Va en un elemento sin otros filtros (p. ej. sin drop-shadow), porque
 * `filter` en línea los reemplazaría.
 */
export const FILTRO_PAJARO_AZUL = 'hue-rotate(229deg) saturate(0.6) brightness(1.04) contrast(1.06)'
/** Relación ancho/alto de cada fotograma de la hoja del pájaro (149×180). */
export const ASPECTO_PAJARO = 149 / 180

/** Avance de la precarga: cuántas imágenes terminaron (bien o con error) de cuántas. */
export type AvancePrecarga = (hechas: number, total: number) => void

let precarga: { promesa: Promise<void>; hechas: number; total: number; avisos: Set<AvancePrecarga> } | null = null

/**
 * Descarga de antemano las imágenes del hero (una sola vez), con prioridad alta: se llama mientras
 * se ve la entrada, que espera a la promesa para dejar entrar (así la apertura no arranca con
 * imágenes a medias). Una imagen que falla cuenta como terminada: no bloquea la entrada. Las de las
 * secciones de abajo no van aquí: usan `loading="lazy"` y no compiten con el hero.
 * `alAvanzar` se llama enseguida con el avance actual y luego con cada imagen que termina; la
 * función que devuelve deja de avisarle.
 */
export function precargarImagenesHero(alAvanzar?: AvancePrecarga): { promesa: Promise<void>; dejar: () => void } {
  if (!precarga) {
    const urls = new Set<string>()
    const juntar = (v: unknown) => {
      if (typeof v === 'string') urls.add(v)
      else if (v && typeof v === 'object') Object.values(v).forEach(juntar)
    }
    juntar(img)
    // En el celular no se montan los pájaros ni las mariposas (solo vuelan a los lados del arco, vea
    // HeroPC): no se descargan.
    if (ES_MOVIL) for (const u of [img.pajaro, img.mariposa]) urls.delete(u)

    let resolver = () => {}
    const p = (precarga = { promesa: new Promise<void>((r) => (resolver = r)), hechas: 0, total: urls.size, avisos: new Set() })
    if (p.total === 0) resolver()
    const terminada = () => {
      p.hechas++
      p.avisos.forEach((f) => f(p.hechas, p.total))
      if (p.hechas === p.total) resolver()
    }
    const bajar = (u: string, alTerminar: () => void) => {
      const i = new Image()
      i.fetchPriority = 'high'
      i.decoding = 'async'
      // Además de bajarla, se decodifica ya (en segundo plano): así no se decodifica toda junta en el
      // primer cuadro de la escena, que es lo que la trababa al arrancar.
      i.onload = () => {
        void i.decode?.().catch(() => {})
        alTerminar()
      }
      i.onerror = alTerminar
      i.src = u
    }
    // Primero las de la propia entrada (tiara, divisor, sello): si compitieran con todo el hero,
    // la entrada se vería a medias mientras dice "Preparando…".
    const primeras = [img.tiara, img.divisor, img.mono].filter((u) => urls.has(u))
    let faltan = primeras.length
    const resto = () => { for (const u of urls) if (!primeras.includes(u)) bajar(u, terminada) }
    if (!faltan) resto()
    for (const u of primeras) bajar(u, () => { terminada(); if (--faltan === 0) resto() })
  }
  const p = precarga
  if (alAvanzar) {
    p.avisos.add(alAvanzar)
    alAvanzar(p.hechas, p.total)
  }
  return { promesa: p.promesa, dejar: () => { if (alAvanzar) p.avisos.delete(alAvanzar) } }
}

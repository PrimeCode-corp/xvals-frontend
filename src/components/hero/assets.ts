import candadoAbierto from '../../assets/hero/candado-abierto.webp'
import candadoCerrado from '../../assets/hero/candado-cerrado.webp'
import capitularE from '../../assets/hero/capitular-e.webp'
import castilloArco from '../../assets/hero/castillo-arco.webp'
import castilloPopup from '../../assets/hero/castillo-popup.webp'
import decorDer from '../../assets/hero/decor-der.webp'
import decorIzq from '../../assets/hero/decor-izq.webp'
import destello from '../../assets/hero/destello.webp'
import divisor from '../../assets/hero/divisor.webp'
import enredadera from '../../assets/hero/enredadera.webp'
import esquinero from '../../assets/hero/esquinero.webp'
import estela from '../../assets/hero/estela.webp'
import estrella1 from '../../assets/hero/estrella-1.webp'
import estrella2 from '../../assets/hero/estrella-2.webp'
import floraCta from '../../assets/hero/flora-cta.webp'
import floraHeader from '../../assets/hero/flora-header.webp'
import floresEsquina from '../../assets/hero/flores-esquina.webp'
import floresRamo from '../../assets/hero/flores-ramo.webp'
import floresRosa from '../../assets/hero/flores-rosa.webp'
import hadaA1 from '../../assets/hero/hada-a-1.webp'
import hadaA2 from '../../assets/hero/hada-a-2.webp'
import hadaA3 from '../../assets/hero/hada-a-3.webp'
import hadaB1 from '../../assets/hero/hada-b-1.webp'
import hadaB2 from '../../assets/hero/hada-b-2.webp'
import hadaB3 from '../../assets/hero/hada-b-3.webp'
import mariposa1 from '../../assets/hero/mariposa-1.webp'
import mariposa2 from '../../assets/hero/mariposa-2.webp'
import mariposa3 from '../../assets/hero/mariposa-3.webp'
import mariposa4 from '../../assets/hero/mariposa-4.webp'
import mariposa5 from '../../assets/hero/mariposa-5.webp'
import marcoNombre from '../../assets/hero/marco-nombre.webp'
import marcoPagina from '../../assets/hero/marco-pagina.webp'
import mono from '../../assets/hero/mono.webp'
import nube from '../../assets/hero/nube.webp'
import quinceanera from '../../assets/hero/quinceanera.webp'
import ardilla from '../../assets/hero/ardilla.webp'
import pajaroAzul from '../../assets/hero/pajaro-azul.webp'
import pajaroRosado from '../../assets/hero/pajaro-rosado.webp'
import tiara from '../../assets/hero/tiara.webp'
// Versiones para celular de las que allí se dibujan mucho más chicas que su tamaño real
// (medido a 3× de densidad, con margen). Vea ES_MOVIL.
import capitularEMovil from '../../assets/hero/movil/capitular-e.webp'
import enredaderaMovil from '../../assets/hero/movil/enredadera.webp'
import floresRosaMovil from '../../assets/hero/movil/flores-rosa.webp'
import mariposa1Movil from '../../assets/hero/movil/mariposa-1.webp'
import mariposa3Movil from '../../assets/hero/movil/mariposa-3.webp'
import { ES_MOVIL } from './pantalla'

export const img = {
  candadoAbierto,
  candadoCerrado,
  capitularE: ES_MOVIL ? capitularEMovil : capitularE,
  castilloArco,
  castilloPopup,
  decorDer,
  decorIzq,
  destello,
  divisor,
  enredadera: ES_MOVIL ? enredaderaMovil : enredadera,
  esquinero,
  estela,
  estrella1,
  estrella2,
  floraCta,
  floraHeader,
  mono,
  nube,
  /** Quinceañera con vestido rosa de volantes (720×902, fondo transparente). */
  quinceanera,
  /** 3 fotogramas: ojos abiertos, entrecerrados, cerrados. */
  ardilla,
  /** Hojas de 4 fotogramas de aleteo, alineados por el pico. */
  pajaros: { azul: pajaroAzul, rosado: pajaroRosado },
  tiara,
  marcoNombre,
  marcoPagina,
  mariposas: [ES_MOVIL ? mariposa1Movil : mariposa1, mariposa2, ES_MOVIL ? mariposa3Movil : mariposa3, mariposa4, mariposa5],
  hadaA: [hadaA1, hadaA2, hadaA3],
  hadaB: [hadaB1, hadaB2, hadaB3],
  flores: {
    esquina: floresEsquina,
    ramo: floresRamo,
    rosa: ES_MOVIL ? floresRosaMovil : floresRosa,
  },
}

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
    // En el celular no se montan los pájaros ni el enjambre de mariposas de los lados (vea HeroPC):
    // no se descargan. Las mariposas 1 y 3 sí, porque vuelan sobre el libro.
    if (ES_MOVIL) for (const u of [img.pajaros.azul, img.pajaros.rosado, img.mariposas[1], img.mariposas[3], img.mariposas[4]]) urls.delete(u)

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
      i.onload = i.onerror = alTerminar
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

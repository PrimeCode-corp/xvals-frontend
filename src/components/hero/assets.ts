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

export const img = {
  candadoAbierto,
  candadoCerrado,
  capitularE,
  castilloArco,
  castilloPopup,
  decorDer,
  decorIzq,
  destello,
  divisor,
  enredadera,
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
  mariposas: [mariposa1, mariposa2, mariposa3, mariposa4, mariposa5],
  hadaA: [hadaA1, hadaA2, hadaA3],
  hadaB: [hadaB1, hadaB2, hadaB3],
  flores: {
    esquina: floresEsquina,
    ramo: floresRamo,
    rosa: floresRosa,
  },
}

/**
 * Descarga de antemano todas las imágenes del hero (una sola vez), con prioridad alta: se llama
 * mientras se ve la entrada, así al tocarla el libro ya tiene sus imágenes. Las de las secciones de
 * abajo no van aquí: usan `loading="lazy"` y no compiten con el hero.
 */
let precargadas = false
export function precargarImagenesHero() {
  if (precargadas) return
  precargadas = true
  const urls = new Set<string>()
  const juntar = (v: unknown) => {
    if (typeof v === 'string') urls.add(v)
    else if (v && typeof v === 'object') Object.values(v).forEach(juntar)
  }
  juntar(img)
  for (const u of urls) {
    const i = new Image()
    i.fetchPriority = 'high'
    i.decoding = 'async'
    i.src = u
  }
}

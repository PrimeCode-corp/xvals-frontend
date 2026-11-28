import { imagenes } from '../imagenes'

/** Por nombre de archivo en src/assets/vestimenta/ (sin extensión), en AVIF o WebP (vea ../imagenes.ts). */
const f = imagenes(
  import.meta.glob<string>(
    ['../../assets/vestimenta/*.{webp,avif}', '!../../assets/vestimenta/{hombre,mujer}-*', '!../../assets/vestimenta/vestido-gala.*'],
    { eager: true, import: 'default' },
  ),
)

/** Imágenes del diseño "Código de vestimenta" (prendas en gancho y sello). Las telas se dibujan con CSS. */
export const vest = {
  traje: f('traje'),
  vestidoBlanco: f('vestido-blanco'),
  noTrajeBeige: f('no-traje-beige'),
  noTrajeMarino: f('no-traje-marino'),
  noChampana: f('no-champana'),
  noVestidoRosado: f('no-vestido-rosado'),
  /** Sello de lacre con una X. */
  selloX: f('sello-x'),
}

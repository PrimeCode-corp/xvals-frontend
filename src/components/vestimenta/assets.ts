import { imagenes } from '../imagenes'

/** Por nombre de archivo en src/assets/vestimenta/ (sin extensión), en AVIF o WebP (vea ../imagenes.ts). */
const f = imagenes(
  import.meta.glob<string>(
    ['../../assets/vestimenta/*.{webp,avif}', '!../../assets/vestimenta/{hombre,mujer}-*', '!../../assets/vestimenta/vestido-gala.*'],
    { eager: true, import: 'default' },
  ),
)

/** Imágenes del diseño "Código de vestimenta" (prendas en gancho, sello y muestras de tela con alfiler). */
export const vest = {
  traje: f('traje'),
  vestidoBlanco: f('vestido-blanco'),
  noTrajeBeige: f('no-traje-beige'),
  noTrajeMarino: f('no-traje-marino'),
  noChampana: f('no-champana'),
  noVestidoRosado: f('no-vestido-rosado'),
  /** Sello de lacre con una X. */
  selloX: f('sello-x'),
  telasRosa: [f('tela-rosa-1'), f('tela-rosa-2'), f('tela-rosa-3'), f('tela-rosa-4'), f('tela-rosa-5')],
  telaMarino: f('tela-marino'),
  telaBeige: f('tela-beige'),
  telaChampana: f('tela-champana'),
}

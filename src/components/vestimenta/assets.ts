import { imagenes } from '../imagenes'

/** Por nombre de archivo en src/assets/vestimenta/ (sin extensión), en AVIF o WebP (vea ../imagenes.ts). */
const f = imagenes(
  import.meta.glob<string>(
    '../../assets/vestimenta/*.{webp,avif}',
    { eager: true, import: 'default' },
  ),
)

/** Imágenes del diseño "Código de vestimenta" (prendas en gancho). Las muestras de colores se dibujan con CSS. */
export const vest = {
  traje: f('traje'),
  vestidoBlanco: f('vestido-blanco'),
}

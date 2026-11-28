import { imagenes } from '../imagenes'
import { ES_MOVIL } from '../hero/pantalla'

/** Por nombre de archivo en src/assets/confirmar/ (sin extensión), en AVIF o WebP (vea ../imagenes.ts). */
const f = imagenes(
  import.meta.glob<string>(['../../assets/confirmar/*.{webp,avif}', '../../assets/confirmar/movil/*.{webp,avif}'], {
    eager: true,
    import: 'default',
  }),
)

/** Imágenes del diseño "Confirma tu asistencia" (formulario, regalo y pergamino del evento). */
export const conf = {
  /** Esquinero dorado de las cuatro esquinas del formulario. */
  esquinaDorada: f(ES_MOVIL ? 'movil/esquina-dorada' : 'esquina-dorada'),
  /** Rosa suelta: muchas cubren el regalo y salen volando. */
  rosa: f('rosa'),
  /** Marco floral del regalo. */
  marcoRegalo: f('marco-regalo'),
  /** QR de Yape (de ejemplo). Solo en WebP: no se recomprime para que se siga pudiendo escanear. */
  qrYape: f('qr-yape'),
  /** Pergamino con rodillos para "Te esperamos". */
  pergamino: f('pergamino'),
  carruaje: f('carruaje'),
  /** El carruaje en un solo tono, para transparentarlo en el papel. */
  carruajeTinta: f('carruaje-tinta'),
}

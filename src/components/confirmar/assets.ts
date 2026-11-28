import carruaje from '../../assets/confirmar/carruaje.webp'
import carruajeTinta from '../../assets/confirmar/carruaje-tinta.webp'
import esquinaDorada from '../../assets/confirmar/esquina-dorada.webp'
import marcoRegalo from '../../assets/confirmar/marco-regalo.webp'
import pergamino from '../../assets/confirmar/pergamino.webp'
import qrYape from '../../assets/confirmar/qr-yape.webp'
import rosa from '../../assets/confirmar/rosa.webp'
import esquinaDoradaMovil from '../../assets/confirmar/movil/esquina-dorada.webp'
import { ES_MOVIL } from '../hero/pantalla'

/** Imágenes del diseño "Confirma tu asistencia" (formulario, regalo y pergamino del evento). */
export const conf = {
  /** Esquinero dorado de las cuatro esquinas del formulario. */
  esquinaDorada: ES_MOVIL ? esquinaDoradaMovil : esquinaDorada,
  /** Rosa suelta: muchas cubren el regalo y salen volando. */
  rosa,
  /** Marco floral del regalo. */
  marcoRegalo,
  /** QR de Yape (de ejemplo). */
  qrYape,
  /** Pergamino con rodillos para "Te esperamos". */
  pergamino,
  carruaje,
  /** El carruaje en un solo tono, para transparentarlo en el papel. */
  carruajeTinta,
}

import { ConfirmarAsistencia } from './confirmar/ConfirmarAsistencia'
import { Footer } from './footer/Footer'

/**
 * Vista de solo confirmar (`/i/<token>/confirmar`): la sección "Confirma tu asistencia" y el pie, sin la
 * entrada, el hero ni la vestimenta. Va en un chunk aparte, como Secciones. Sin el toque de la entrada no se
 * habilita el audio: la sección se ve y funciona igual, en silencio.
 */
export default function SoloConfirmar() {
  return (
    <>
      <ConfirmarAsistencia />
      <Footer />
    </>
  )
}

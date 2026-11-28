import { HeroPC } from './hero/HeroPC'
import { CodigoVestimenta } from './vestimenta/CodigoVestimenta'
import { ConfirmarAsistencia } from './confirmar/ConfirmarAsistencia'
import { CosturaNubes } from './vestimenta/CosturaNubes'

/**
 * Las secciones de la invitación, en orden. App las carga aparte (React.lazy) para que la pantalla
 * de entrada y la de error no esperen este código; se precargan mientras se ve la entrada.
 */
export default function Secciones() {
  return (
    <>
      <HeroPC />
      <CosturaNubes />
      <CodigoVestimenta />
      <CosturaNubes />
      <ConfirmarAsistencia />
    </>
  )
}

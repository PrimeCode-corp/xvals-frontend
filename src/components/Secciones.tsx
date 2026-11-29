import { useCallback, useEffect, useState } from 'react'
import { HeroPC } from './hero/HeroPC'
import { EVENTO_MONTAR_SECCIONES } from './hero/desplazar'
import { EscenaIniciada } from './hero/escena'
import { CodigoVestimenta } from './vestimenta/CodigoVestimenta'
import { ConfirmarAsistencia } from './confirmar/ConfirmarAsistencia'
import { CosturaNubes } from './vestimenta/CosturaNubes'
import { Footer } from './footer/Footer'

/**
 * Las secciones de abajo se montan cuando el libro ya se abrió y terminó de girar (1.6 s), antes de que
 * aparezca el botón para bajar (2.4 s, vea RETRASO_BOTON_MS en HeroPC). Montarlo todo al tocar la entrada
 * trababa el arranque de la escena en celulares lentos.
 */
const MONTAR_RESTO_MS = 1700

/**
 * Las secciones de la invitación, en orden. App las carga aparte (React.lazy) para que la pantalla
 * de entrada y la de error no esperen este código; se precargan mientras se ve la entrada.
 * Al tocar la entrada se montan el hero y la costura de nubes de su pie (que ya se ve); el resto,
 * después (vea MONTAR_RESTO_MS), o enseguida si algo pide ir a una de ellas (desplazarA).
 */
export default function Secciones({ iniciada = true }: { iniciada?: boolean }) {
  const [abierto, setAbierto] = useState(false)
  const [resto, setResto] = useState(false)
  const alAbrir = useCallback(() => setAbierto(true), [])
  useEffect(() => {
    if (!abierto) return
    const t = window.setTimeout(() => setResto(true), MONTAR_RESTO_MS)
    return () => window.clearTimeout(t)
  }, [abierto])
  useEffect(() => {
    const ya = () => setResto(true)
    window.addEventListener(EVENTO_MONTAR_SECCIONES, ya)
    return () => window.removeEventListener(EVENTO_MONTAR_SECCIONES, ya)
  }, [])
  // Antes del toque (iniciada = false) el hero ya está montado detrás del velo de entrada: casi invisible
  // (opacidad 0.001, para que el navegador igual lo pinte de antemano; con 0 no lo pintaría) y con sus
  // animaciones en pausa (data-pausa, regla en index.css). Al tocar, aparece y todo arranca desde cero.
  return (
    <EscenaIniciada.Provider value={iniciada}>
      {/* inert: mientras espera detrás del velo, ni el teclado ni los lectores de pantalla deben llegar a ella. */}
      <div data-pausa={iniciada ? undefined : ''} inert={!iniciada} style={iniciada ? undefined : { opacity: 0.001 }}>
        <HeroPC onLibroAbierto={alAbrir} />
        <CosturaNubes />
        {resto && (
          <>
            <CodigoVestimenta />
            <CosturaNubes />
            <ConfirmarAsistencia />
            <Footer />
          </>
        )}
      </div>
    </EscenaIniciada.Provider>
  )
}

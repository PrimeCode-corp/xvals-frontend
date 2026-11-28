import { Suspense, lazy, useCallback, useEffect, useState } from 'react'
import { Entrada } from './components/hero/Entrada'
import { iniciarAudio } from './components/hero/sonidos'
import { precargarMusica } from './components/hero/musica'
import { precargarImagenesHero } from './components/hero/assets'
import { nombreInvitado } from './invitacion'
import { useEstadoInvitado } from './store/invitado'
import { CargandoInvitacion, ErrorInvitacion } from './components/ErrorInvitacion'

// Las secciones van en un chunk aparte: se descargan mientras se ve la entrada (vea el efecto de abajo).
const cargarSecciones = () => import('./components/Secciones')
const Secciones = lazy(cargarSecciones)

function App() {
  // El hero se monta al tocar la entrada: su intro (y sus sonidos) arrancan con ese gesto.
  const [entrado, setEntrado] = useState(false)
  const entrar = useCallback(() => {
    iniciarAudio()
    setEntrado(true)
  }, [])
  // Código de la invitación en el enlace (/i/<token> o ?i=…): con él se piden los datos del invitado a la API.
  const invitado = useEstadoInvitado()
  // Mientras se ve la entrada, y solo si la invitación es válida, se descargan las secciones, las
  // imágenes del hero (prioridad alta) y la música (prioridad baja: no les quita ancho de banda).
  const valida = invitado.estado === 'listo'
  useEffect(() => {
    if (!valida) return
    void cargarSecciones()
    precargarImagenesHero()
    void precargarMusica()
  }, [valida])
  // Sin un código válido no se muestra la invitación.
  if (invitado.estado === 'cargando') return <CargandoInvitacion />
  if (invitado.estado === 'sin-datos') return <ErrorInvitacion motivo={invitado.motivo} />

  return (
    <>
      {/* Sin respaldo visible: el chunk se precarga durante la entrada; si aún no llegó, se ve el fondo un instante. */}
      {entrado && (
        <Suspense fallback={null}>
          <Secciones />
        </Suspense>
      )}
      <Entrada invitado={nombreInvitado(invitado.datos) || undefined} onEntrar={entrar} />
    </>
  )
}

export default App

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

/** Tope de espera en la entrada: pasado esto se deja entrar aunque falten imágenes (siguen bajando). */
const ESPERA_MAXIMA_MS = 20000

function App() {
  // El hero se monta al tocar la entrada: su intro (y sus sonidos) arrancan con ese gesto. El audio
  // se habilita en el toque mismo (los navegadores lo exigen) aunque haya que esperar la descarga.
  const [entrado, setEntrado] = useState(false)
  const entrar = useCallback(() => {
    iniciarAudio()
    setEntrado(true)
  }, [])
  // Código de la invitación en el enlace (/i/<token> o ?i=…): con él se piden los datos del invitado a la API.
  const invitado = useEstadoInvitado()
  // Mientras se ve la entrada, y solo si la invitación es válida, se descargan las secciones, las
  // imágenes del hero (prioridad alta) y la música (prioridad baja: no les quita ancho de banda).
  // La descarga no se muestra; si al tocar la entrada aún falta algo (las secciones o las imágenes
  // de la apertura), el velo dice "Preparando tu invitación…" y la escena arranca sola al terminar
  // (o a los ESPERA_MAXIMA_MS: con mala señal no se queda trabada). La música no se espera.
  const valida = invitado.estado === 'listo'
  const [progreso, setProgreso] = useState(0)
  const [preparada, setPreparada] = useState(false)
  useEffect(() => {
    if (!valida) return
    let vigente = true
    const listo = () => vigente && setPreparada(true)
    const imagenes = precargarImagenesHero((hechas, total) => setProgreso(total ? hechas / total : 1))
    void Promise.allSettled([cargarSecciones(), imagenes.promesa]).then(listo)
    const t = window.setTimeout(listo, ESPERA_MAXIMA_MS)
    void precargarMusica()
    return () => {
      vigente = false
      imagenes.dejar()
      window.clearTimeout(t)
    }
  }, [valida])
  // Sin un código válido no se muestra la invitación.
  if (invitado.estado === 'cargando') return <CargandoInvitacion />
  if (invitado.estado === 'sin-datos') return <ErrorInvitacion motivo={invitado.motivo} />

  return (
    <>
      {/* Se monta tras el toque y con el chunk ya descargado (vea arriba): el Suspense no llega a esperar. */}
      {entrado && preparada && (
        <Suspense fallback={null}>
          <Secciones />
        </Suspense>
      )}
      <Entrada invitado={nombreInvitado(invitado.datos) || undefined} onEntrar={entrar} lista={preparada} progreso={progreso} />
    </>
  )
}

export default App

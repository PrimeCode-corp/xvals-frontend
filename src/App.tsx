import { Suspense, lazy, useCallback, useEffect, useState } from 'react'
import { Entrada } from './components/hero/Entrada'
import { iniciarAudio, prepararAudio } from './components/hero/sonidos'
import { decodificarMusica, precargarMusica } from './components/hero/musica'
import { precargarImagenesHero } from './components/hero/assets'
import { nombreInvitado } from './invitacion'
import { useEstadoInvitado } from './store/invitado'
import { CargandoInvitacion, ErrorInvitacion } from './components/ErrorInvitacion'
import { cssCargado, cssListo } from './css'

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
    // Primero se pinta la respuesta al toque (el velo empieza a irse) y recién en el cuadro siguiente
    // arranca la escena, que es pesada: si no, la pantalla tardaba casi 1 s en reaccionar (INP).
    requestAnimationFrame(() => window.setTimeout(() => setEntrado(true), 0))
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
    // Audio listo de antemano: el contexto (en pausa hasta el toque), su reverb y la canción decodificada.
    // Hecho en un rato libre de la entrada, el toque solo lo reanuda y la escena arranca sin tirones.
    const enReposo = window.requestIdleCallback ?? ((f: () => void) => window.setTimeout(f, 300))
    const r = enReposo(() => {
      prepararAudio()
      void precargarMusica().then(decodificarMusica, () => {})
    })
    return () => {
      vigente = false
      imagenes.dejar()
      window.clearTimeout(t)
      ;(window.cancelIdleCallback ?? window.clearTimeout)(r)
    }
  }, [valida])
  // El CSS llega sin bloquear el primer pintado (vea src/css.ts): hasta que está aplicado se sigue viendo
  // la pantalla de carga, que trae sus estilos en index.html.
  const [css, setCss] = useState(cssCargado)
  useEffect(() => {
    if (!css) void cssListo.then(() => setCss(true))
  }, [css])
  // Diagnóstico (?diag): cuándo llegaron los datos y cuándo se vio la entrada.
  useEffect(() => {
    if (invitado.estado !== 'cargando') window.__xvTiempos?.marcar(`datos listos (${invitado.estado})`)
  }, [invitado.estado])
  const entradaVisible = invitado.estado === 'listo' && css
  useEffect(() => {
    if (entradaVisible) window.__xvTiempos?.marcar('ENTRADA visible')
  }, [entradaVisible])
  // Sin un código válido no se muestra la invitación.
  if (invitado.estado === 'cargando' || !css) return <CargandoInvitacion />
  if (invitado.estado === 'sin-datos') return <ErrorInvitacion motivo={invitado.motivo} />

  return (
    <>
      {/* Se monta en cuanto está todo descargado, aún detrás del velo y en pausa: así el montaje y el
          primer pintado (pesados) no caen en el toque, que solo la arranca (iniciada). El chunk ya está
          descargado (vea arriba): el Suspense no llega a esperar. */}
      {preparada && (
        <Suspense fallback={null}>
          <Secciones iniciada={entrado} />
        </Suspense>
      )}
      <Entrada invitado={nombreInvitado(invitado.datos) || undefined} onEntrar={entrar} lista={preparada} progreso={progreso} />
    </>
  )
}

export default App

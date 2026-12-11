import { Suspense, lazy, useCallback, useEffect, useState } from 'react'
import { Entrada } from './components/hero/Entrada'
import { iniciarAudio, prepararAudio } from './components/hero/sonidos'
import { decodificarMusica, detenerMusica, precargarMusica } from './components/hero/musica'
import { precargarImagenesHero } from './components/hero/assets'
import { SIN_ENTRADA, SOLO_DATOS, nombreInvitado } from './invitacion'
import { useEstadoInvitado } from './store/invitado'
import { CargandoInvitacion, ErrorInvitacion } from './components/ErrorInvitacion'
import { cssCargado, cssListo } from './css'

// Las secciones van en un chunk aparte: se descargan mientras se ve la entrada (vea el efecto de abajo).
const cargarSecciones = () => import('./components/Secciones')
const Secciones = lazy(cargarSecciones)
/** Vista de solo confirmar (/i/<token>/confirmar): la sección de confirmación y el pie, en su propio chunk. */
const cargarSoloConfirmar = () => import('./components/SoloConfirmar')
const SoloConfirmar = lazy(cargarSoloConfirmar)
/** Página para completar los datos que faltan (/i/<token>/datos): también en su propio chunk. */
const CompletarDatos = lazy(() => import('./components/CompletarDatos'))

/** Tope de espera en la entrada: pasado esto se deja entrar aunque falten imágenes (siguen bajando). */
const ESPERA_MAXIMA_MS = 20000
/**
 * Si a los ESPERA_CARGA_MS de abrir el enlace aún no llegan los datos del invitado, se deja la pantalla
 * de carga y se muestra ya la entrada (no los necesita: el nombre del invitado aparece al llegar), con
 * "Cargando tu invitación…" y la barra. No se puede tocar hasta que esté todo descargado.
 */
const ESPERA_CARGA_MS = 3000
/** La pantalla de carga se ve al menos esto (desde que se abre el enlace), aunque todo llegue antes. */
const CARGA_MINIMA_MS = 1000
/** Hasta dónde avanza la barra mientras se esperan los datos (lo demás es la descarga de la escena). */
const PARTE_DATOS = 0.2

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
  // Bloqueada por datos incompletos: no se abre (ni se descarga la escena); solo /datos funciona.
  // Expirada (pasó la fecha límite y no respondió): tampoco, en ninguna vista. Quien respondió sí la abre.
  const expirada = invitado.estado === 'listo' && !!invitado.datos.respuestasCerradas && !invitado.datos.respuesta
  const valida = invitado.estado === 'listo' && !invitado.datos.bloqueada && !expirada
  // Avance: cada imagen del hero es un paso y el código de las secciones, otro (si no, la barra podía
  // quedarse llena esperándolo).
  const [imagenesHechas, setImagenesHechas] = useState({ hechas: 0, total: 0 })
  const [seccionesListas, setSeccionesListas] = useState(false)
  const pasos = imagenesHechas.total + 1
  const progreso = imagenesHechas.total ? (imagenesHechas.hechas + (seccionesListas ? 1 : 0)) / pasos : 0
  const [preparada, setPreparada] = useState(false)
  useEffect(() => {
    // Las vistas de solo confirmar y de completar datos no tienen entrada ni hero: no hace falta nada de esto.
    if (!valida || SIN_ENTRADA) return
    let vigente = true
    const listo = () => vigente && setPreparada(true)
    const imagenes = precargarImagenesHero((hechas, total) => setImagenesHechas({ hechas, total }))
    const secciones = cargarSecciones().finally(() => vigente && setSeccionesListas(true))
    void Promise.allSettled([secciones, imagenes.promesa]).then(listo)
    const t = window.setTimeout(listo, ESPERA_MAXIMA_MS)
    // Audio listo de antemano: el contexto (en pausa hasta el toque), su reverb y la canción decodificada.
    // Hecho en un rato libre de la entrada, el toque solo lo reanuda y la escena arranca sin tirones.
    // La canción se descarga después de las imágenes: si no, con mala señal les quitaba ancho de banda y
    // la barra de "Preparando…" se quedaba trabada esperando imágenes que la escena sí necesita.
    const enReposo = window.requestIdleCallback ?? ((f: () => void) => window.setTimeout(f, 300))
    const r = enReposo(() => {
      prepararAudio()
      void imagenes.promesa.then(() => {
        if (vigente) void precargarMusica().then(decodificarMusica, () => {})
      })
    })
    return () => {
      vigente = false
      imagenes.dejar()
      window.clearTimeout(t)
      ;(window.cancelIdleCallback ?? window.clearTimeout)(r)
    }
  }, [valida])
  // Si expira con la página abierta (410 `plazo_vencido` de quien no respondió), la escena se va: su música también.
  useEffect(() => {
    if (expirada) detenerMusica()
  }, [expirada])
  const [cargaMinima, setCargaMinima] = useState(() => performance.now() >= CARGA_MINIMA_MS)
  useEffect(() => {
    if (cargaMinima) return
    const t = window.setTimeout(() => setCargaMinima(true), Math.max(0, CARGA_MINIMA_MS - performance.now()))
    return () => window.clearTimeout(t)
  }, [cargaMinima])
  // Carga lenta: pasado ESPERA_CARGA_MS sin datos, la entrada se muestra antes y bloqueada (vea arriba).
  const [adelantada, setAdelantada] = useState(false)
  const [avanceDatos, setAvanceDatos] = useState(0)
  const esperandoDatos = invitado.estado === 'cargando'
  useEffect(() => {
    if (!esperandoDatos || SIN_ENTRADA) return
    const t = window.setTimeout(() => setAdelantada(true), Math.max(0, ESPERA_CARGA_MS - performance.now()))
    return () => window.clearTimeout(t)
  }, [esperandoDatos])
  // Mientras no hay datos la barra avanza sola, cada vez más lento, sin llegar a PARTE_DATOS.
  useEffect(() => {
    if (!adelantada || !esperandoDatos) return
    const desde = performance.now()
    const t = window.setInterval(() => setAvanceDatos(PARTE_DATOS * (1 - Math.exp(-(performance.now() - desde) / 4000))), 250)
    return () => window.clearInterval(t)
  }, [adelantada, esperandoDatos])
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
  if (!css || !cargaMinima || (esperandoDatos && !adelantada)) return <CargandoInvitacion />
  if (invitado.estado === 'sin-datos') return <ErrorInvitacion motivo={invitado.motivo} />
  // Pasó la fecha límite sin que respondiera: "Tu invitación expiró el …" en todas las vistas (también /datos).
  if (expirada) return <ErrorInvitacion motivo="expirada" fechaLimite={invitado.datos.fechaLimiteRespuesta} />
  // Datos incompletos: aviso amable en la invitación y en /confirmar; /datos sí abre, para completarlos.
  if (invitado.estado === 'listo' && invitado.datos.bloqueada && !SOLO_DATOS) return <ErrorInvitacion motivo="bloqueada" />
  if (SIN_ENTRADA) {
    // Sin entrada: se espera a tener los datos con la pantalla de carga, que sigue mientras baja el chunk.
    if (esperandoDatos) return <CargandoInvitacion />
    return (
      <Suspense fallback={<CargandoInvitacion />}>
        {SOLO_DATOS ? <CompletarDatos /> : <SoloConfirmar />}
      </Suspense>
    )
  }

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
      {/* Siempre en el mismo lugar del árbol: si se adelantó, al llegar los datos no se vuelve a montar */}
      {/* Sin nombre registrado (lo escribe en el formulario): "Con cariño para ti" */}
      <Entrada invitado={invitado.estado === 'listo' ? nombreInvitado(invitado.datos) || 'ti' : undefined} onEntrar={entrar} lista={preparada}
        progreso={!adelantada ? progreso : valida ? PARTE_DATOS + (1 - PARTE_DATOS) * progreso : avanceDatos}
        paso={(adelantada ? 1 - PARTE_DATOS : 1) / pasos} bloqueada={adelantada && !preparada} />
    </>
  )
}

export default App

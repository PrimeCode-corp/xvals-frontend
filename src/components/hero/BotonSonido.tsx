import { useRef, useState } from 'react'
import { estaSilenciado, silenciar } from './sonidos'

/** Botón flotante para silenciar / reactivar la música y los efectos. */
export function BotonSonido() {
  const [mudo, setMudo] = useState(estaSilenciado)

  // Gesto secreto (solo con VITE_DEBUG=true): 5 toques seguidos (en menos de 3 s) activan o quitan el panel de rendimiento.
  const toques = useRef<number[]>([])
  const alternar = () => {
    silenciar(!mudo)
    setMudo(!mudo)
    if (import.meta.env.VITE_DEBUG !== 'true') return
    const ahora = performance.now()
    toques.current = [...toques.current.filter((t) => ahora - t < 3000), ahora]
    if (toques.current.length >= 5) {
      toques.current = []
      // Lo atiende src/rendimiento-gesto.ts (por evento: así este botón no lo importa).
      window.dispatchEvent(new Event('xv:rendimiento'))
    }
  }

  return (
    <button
      type="button"
      onClick={alternar}
      aria-label={mudo ? 'Activar sonido' : 'Silenciar sonido'}
      aria-pressed={mudo}
      title={mudo ? 'Activar sonido' : 'Silenciar sonido'}
      // En pantallas angostas va arriba: abajo choca con el botón "Confirmar asistencia" (centrado al fondo).
      // Sin backdrop-blur: fijo en pantalla, obligaba a recalcular el desenfoque en cada cuadro del scroll.
      className="fixed right-5 bottom-5 max-sm:top-3 max-sm:right-3 max-sm:bottom-auto max-sm:size-9 z-20 grid size-14 cursor-pointer place-items-center rounded-full border-[1.5px] border-[rgba(213,122,142,0.7)] bg-[rgba(255,246,249,0.9)] text-frambuesa shadow-[0_6px_16px_rgba(158,46,88,0.22),inset_0_0_0_3px_rgba(255,255,255,0.45)] transition-transform duration-200 hover:scale-105 animate-[hFade_1s_ease_1.2s_both]"
    >
      <svg viewBox="0 0 24 24" aria-hidden="true" className="size-[22px] max-sm:size-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 9.5h3.2L12 5.5v13l-4.8-4H4z" fill="currentColor" fillOpacity="0.18" />
        {mudo ? (
          <path d="M16 9.5l5 5M21 9.5l-5 5" />
        ) : (
          <>
            <path d="M15.5 9.2a4 4 0 0 1 0 5.6" />
            <path d="M18.2 6.6a7.6 7.6 0 0 1 0 10.8" />
          </>
        )}
      </svg>
    </button>
  )
}

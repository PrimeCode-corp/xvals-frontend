import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { iniciarDiagnostico } from './diagnostico'
import { iniciarRendimientoSiCorresponde } from './rendimiento-gesto'
import { fijarAltoPantalla } from './components/hero/pantalla'
import { prepararDesplazamiento } from './desplazamiento'

iniciarDiagnostico()
// En el visor de WhatsApp y otros, se desplaza el <body> (vea src/desplazamiento.ts).
prepararDesplazamiento()
// Alto de pantalla fijo (--alto-pantalla): que ocultar la barra del visor de WhatsApp no redibuje todo.
fijarAltoPantalla()
// Diagnóstico de rendimiento (solo con VITE_DEBUG=true): tras el gesto secreto (5 toques o clics al botón de sonido).
// El panel se descarga aparte, solo si se pide (vea src/rendimiento-gesto.ts).
iniciarRendimientoSiCorresponde()

/*
 * Las imágenes aparecen con un fundido al terminar de cargar, en vez de aparecer de golpe a medio
 * dibujar (CSS en index.css: opacidad 0 hasta tener `data-cargada`). Las que ya están listas al entrar
 * al documento (en caché) se marcan antes de pintarse, así que salen sin fundido ni parpadeo.
 * Si una falla queda oculta: mejor que el ícono de imagen rota.
 */
const marcar = (img: HTMLImageElement) => {
  img.dataset.cargada = ''
}
document.addEventListener('load', (e) => e.target instanceof HTMLImageElement && marcar(e.target), true)
new MutationObserver((cambios) => {
  for (const cambio of cambios)
    for (const nodo of cambio.addedNodes) {
      if (!(nodo instanceof Element)) continue
      const imgs = nodo instanceof HTMLImageElement ? [nodo] : nodo.querySelectorAll('img')
      for (const img of imgs) if (img.complete && img.naturalWidth) marcar(img)
    }
}).observe(document.documentElement, { childList: true, subtree: true })

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

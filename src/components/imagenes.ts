/**
 * Formato de las imágenes. Cada imagen de `src/assets/<sección>/` está en WebP y, si pesa menos,
 * también en AVIF con el mismo nombre (≈30 % menos). Se sirve AVIF a los navegadores que lo
 * muestran y WebP al resto (iOS 15 o anterior, Safari en macOS 12 o anterior).
 */

/** AVIF de 1×1 con transparencia, como las imágenes de la invitación. */
const PRUEBA_AVIF =
  'data:image/avif;base64,AAAAHGZ0eXBhdmlmAAAAAG1pZjFhdmlmbWlhZgAAAXBtZXRhAAAAAAAAACFoZGxyAAAAAAAAAABwaWN0AAAAAAAAAAAAAAAAAAAAADRpbG9jAAAAAERAAAIAAQAAAAABlAABAAAAAAAAACQAAgAAAAABuAABAAAAAAAAABAAAAA4aWluZgAAAAAAAgAAABVpbmZlAgAAAAABAABhdjAxAAAAABVpbmZlAgAAAAACAABhdjAxAAAAAA5waXRtAAAAAAABAAAAr2lwcnAAAACKaXBjbwAAAAxhdjFDgSACAAAAABRpc3BlAAAAAAAAAAEAAAABAAAAEHBpeGkAAAAAAwgICAAAAAxhdjFDgQAcAAAAAA5waXhpAAAAAAEIAAAAOGF1eEMAAAAAdXJuOm1wZWc6bXBlZ0I6Y2ljcDpzeXN0ZW1zOmF1eGlsaWFyeTphbHBoYQAAAAAdaXBtYQAAAAAAAAACAAEDgQIDAAIEhAIFhgAAABppcmVmAAAAAAAAAA5hdXhsAAIAAQABAAAAPG1kYXQSAAoHOAAGkBDQaTIXGUJjBMAANAAAkEDJHGFLjRrWEFSx+yASAAoEGAAGFTIGGAAAAUAP'

/**
 * Si el navegador muestra AVIF. Se comprueba al cargar (unos milisegundos, antes de que se pinte nada:
 * los módulos que importan las imágenes esperan a este `await`), con tope de 1 s.
 */
export const SOPORTA_AVIF: boolean = await new Promise<boolean>((listo) => {
  const i = new Image()
  i.onload = () => listo(i.naturalWidth === 1)
  i.onerror = () => listo(false)
  window.setTimeout(() => listo(false), 1000)
  i.src = PRUEBA_AVIF
})

/**
 * A partir de un `import.meta.glob(…, { eager: true, import: 'default' })` con los .webp y .avif de
 * una sección, devuelve `(nombre) => url` con la versión que conviene a este navegador. `nombre` es la
 * ruta dentro de la sección sin extensión: `'tiara'`, `'movil/flores-rosa'`.
 */
export function imagenes(archivos: Record<string, string>) {
  const porNombre = new Map<string, { webp?: string; avif?: string }>()
  for (const [ruta, url] of Object.entries(archivos)) {
    const m = ruta.match(/\/assets\/[^/]+\/(.+)\.(webp|avif)$/)
    if (!m) continue
    const e = porNombre.get(m[1]) ?? {}
    e[m[2] as 'webp' | 'avif'] = url
    porNombre.set(m[1], e)
  }
  return (nombre: string): string => {
    const e = porNombre.get(nombre)
    const url = (SOPORTA_AVIF && e?.avif) || e?.webp
    if (!url) throw new Error(`No existe la imagen "${nombre}" (¿falta el .webp o el patrón del glob?)`)
    return url
  }
}

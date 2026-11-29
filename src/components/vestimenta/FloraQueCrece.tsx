/**
 * Guirnalda que "crece" desde su extremo: una ventana con overflow: hidden entra corriéndose (hReveal_v)
 * mientras la imagen se corre al revés dentro (hReveal_i), así queda quieta. Se ve como el clip-path de
 * antes, pero solo anima transform/opacity: lo mueve la tarjeta gráfica y no traba el desplazamiento.
 * `espejo` la voltea (crece desde la derecha). `animacion`: duración, curva y retraso, p. ej. "1.1s ease .3s".
 */
export function FloraQueCrece({ src, className, espejo = false, animacion }: {
  src: string
  /** Posición y tamaño (absolute). */
  className: string
  espejo?: boolean
  animacion: string
}) {
  return (
    <span aria-hidden="true" className={`absolute block overflow-hidden ${className}`}
      style={{ transform: espejo ? 'scaleX(-1)' : undefined, animation: `hReveal_o ${animacion} both` }}>
      <span className="absolute inset-0 block overflow-hidden" style={{ animation: `hReveal_v ${animacion} both` }}>
        <img loading="lazy" decoding="async" src={src} alt="" className="absolute inset-0 size-full max-w-none" style={{ animation: `hReveal_i ${animacion} both` }} />
      </span>
    </span>
  )
}

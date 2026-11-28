import { img } from '../hero/assets'
import { Destello } from '../hero/Decor'
import { usePausaFueraDePantalla } from './animacion'

/** Nube: [lado, distancia al borde, ancho, desplazamiento vertical, espejo, opacidad, flota]. */
type Nube = ['left' | 'right', string, string, string, boolean, number, string | null]

/**
 * Las nubes de abajo del hero y las de arriba de la sección siguiente se cortan en la unión.
 * Este banco se monta encima de la costura y la tapa a los lados (el centro queda libre para el botón).
 */
const NUBES: Nube[] = [
  ['left', '-7%', 'min(30vw, 450px)', '-46%', false, 0.97, 'hFloat 12s ease-in-out infinite'],
  ['left', 'min(11vw, 160px)', 'min(17vw, 250px)', '-34%', true, 0.9, null],
  ['left', '-3%', 'min(20vw, 300px)', '-60%', true, 1, null],
  ['right', 'min(11vw, 160px)', 'min(16vw, 240px)', '-38%', false, 0.9, null],
  ['right', '-3%', 'min(19vw, 290px)', '-58%', false, 1, null],
]

/** La nube tiene la base recortada en recto (se pensó para apoyarse en el borde): se desvanece en el aire. */
const SIN_BASE = 'radial-gradient(ellipse 72% 68% at 50% 40%, #000 58%, transparent 100%)'

export function CosturaNubes() {
  const pausa = usePausaFueraDePantalla<HTMLDivElement>()
  return (
    <div aria-hidden="true" className="pointer-events-none relative z-2 h-0">
      <div ref={pausa} className="absolute inset-x-0 -top-[260px] h-[520px] overflow-hidden">
        {NUBES.map(([lado, borde, ancho, dy, espejo, opacidad, flota], i) => (
          <div key={i} className="absolute top-1/2" style={{ [lado]: borde, width: ancho, transform: `translateY(${dy})` }}>
            <img loading="lazy" decoding="async" src={img.nube} alt="" className="block w-full" style={{ opacity: opacidad, transform: espejo ? 'scaleX(-1)' : undefined, animation: flota ?? undefined, maskImage: SIN_BASE, WebkitMaskImage: SIN_BASE }} />
          </div>
        ))}
        {[['9%', '44%', 14, '2.6s', '0.3s'], ['22%', '58%', 10, '3s', '1.2s'], ['88%', '40%', 15, '2.8s', '0.8s'], ['76%', '60%', 11, '2.4s', '1.6s']].map(([left, top, size, dur, delay], i) => (
          <Destello key={i} symbol="hSpark" className="z-1" style={{ left: left as string, top: top as string, width: size as number, height: size as number, animation: `hTwinkle ${dur} ease-in-out ${delay} infinite` }} />
        ))}
      </div>
    </div>
  )
}

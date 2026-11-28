import type { CSSProperties } from 'react'
import { img } from './assets'
import { ES_MOVIL } from './pantalla'

const DUR = '7.8s linear both'

/*
 * Los tramos 1 y 2 de cada hada (llegar y tirar del candado) llevan uno de cada dos fotogramas del
 * dibujo original (siempre el primero y el último, para que empalmen con el siguiente en la misma
 * pose): pesan la mitad y duran lo mismo. El tramo 3 (la despedida) conserva todos sus fotogramas.
 */

type Sprite = {
  src: string
  frames: number
  left: number
  top: number
  w: number
  h: number
  origin: string
  visible: string
  sheet: string
  sheetDur: string
  sheetDelay: string
  transform?: string
}

/**
 * Un hada: varias hojas de sprites que se alternan sobre un mismo punto en movimiento.
 * `escala` la agranda o achica alrededor de ese punto (su mano), sin moverla del candado.
 */
function Hada({ anchor, path, sprites, escala = 1 }: { anchor: CSSProperties; path: string; sprites: Sprite[]; escala?: number }) {
  return (
    <div className="absolute size-0 opacity-0" style={{ ...anchor, animation: `${path} ${DUR}` }}>
      {sprites.map((s) => (
        <div
          key={s.sheet}
          className="absolute overflow-hidden opacity-0"
          style={{
            left: `${s.left * escala}cqh`,
            top: `${s.top * escala}cqh`,
            width: `${s.w * escala}cqh`,
            height: `${s.h * escala}cqh`,
            transformOrigin: s.origin,
            transform: s.transform,
            animation: `${s.visible} ${DUR}`,
          }}
        >
          {/* La hoja entera (frames × el ancho del cuadro) se corre con transform dentro del cuadro, que
              recorta: así la mueve la tarjeta gráfica. Con background-position se calculaba y repintaba
              en el hilo principal en cada cuadro, y la apertura daba tirones en celulares lentos. */}
          <div
            className="absolute inset-y-0 left-0 bg-no-repeat"
            style={{
              width: `${s.frames * 100}%`,
              backgroundImage: `url(${s.src})`,
              backgroundSize: '100% 100%',
              '--fin': `${(-(s.frames - 1) / s.frames) * 100}%`,
              animation: `xvHoja ${s.sheetDur} steps(${s.frames}, jump-none) ${s.sheetDelay} 1 both`,
            } as CSSProperties}
          />
        </div>
      ))}
    </div>
  )
}

const hadaB: Sprite[] = [
  { src: img.hadaB[0], frames: 7, left: -13.568, top: -5.572, w: 15.288, h: 18.824, origin: '49.83% 51.381%', visible: 'xvV_D', sheet: 'xvSpD', sheetDur: '1.167s', sheetDelay: '0.4s', transform: 'scaleX(-1)' },
  { src: img.hadaB[1], frames: 22, left: -17.43, top: -5.987, w: 19.448, h: 21.944, origin: '89.624% 27.282%', visible: 'xvV_E', sheet: 'xvSpE', sheetDur: '3.139s', sheetDelay: '1.45s' },
  { src: img.hadaB[2], frames: 30, left: -14.458, top: -6.85, w: 16.848, h: 22.88, origin: '51.389% 51.136%', visible: 'xvV_F', sheet: 'xvSpF', sheetDur: '2.5s', sheetDelay: '4.6s' },
]

/**
 * El hada B (pelo rizado) está dibujada más grande que la A en sus hojas:
 * su área visible es ~15% mayor en las fases equivalentes. Se reduce para
 * que ambas se vean del mismo tamaño.
 */
const ESCALA_HADA_B = 0.85

/** En el celular las dos hadas se ven un 20 % más pequeñas (siguen tirando del candado desde la mano). */
const ESCALA_MOVIL = ES_MOVIL ? 0.8 : 1

const hadaA: Sprite[] = [
  { src: img.hadaA[0], frames: 10, left: -13.861, top: -6.803, w: 14.352, h: 16.744, origin: '96.58% 40.629%', visible: 'xvV_A', sheet: 'xvSpA', sheetDur: '1.583s', sheetDelay: '0.1s' },
  { src: img.hadaA[1], frames: 25, left: -14.853, top: -12.606, w: 15.6, h: 22.464, origin: '95.214% 56.117%', visible: 'xvV_Bs', sheet: 'xvSpBs', sheetDur: '3.267s', sheetDelay: '1.6s' },
  { src: img.hadaA[2], frames: 31, left: -14.966, top: -12.886, w: 17.784, h: 21.476, origin: '49.854% 52.785%', visible: 'xvV_C', sheet: 'xvSpC', sheetDur: '2.385s', sheetDelay: '4.8s' },
]

/**
 * Estela que se dibuja barriendo de un lado a otro. El barrido es una ventana que entra corriéndose
 * (`${nombre}_v`) con la imagen corriéndose al revés dentro (`${nombre}_i`), así la imagen queda quieta:
 * lo mismo que recortar con clip-path, pero solo con transform (lo mueve la tarjeta gráfica).
 */
function Estela({ className, giro, nombre }: { className: string; giro: string; nombre: string }) {
  return (
    <div className={`absolute overflow-hidden opacity-0 ${className}`} style={{ transform: giro, animation: `${nombre}_o ${DUR}` }}>
      <div className="absolute inset-0 overflow-hidden" style={{ animation: `${nombre}_v ${DUR}` }}>
        <img src={img.estela} alt="" className="absolute inset-0 size-full max-w-none" style={{ animation: `${nombre}_i ${DUR}` }} />
      </div>
    </div>
  )
}

/** Secuencia de intro: dos hadas llegan, tiran del candado y se van volando. */
export function Hadas() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-11">
      {/* Estelas */}
      <Estela className="left-[3cqh] top-[7cqh] h-[14.88cqh] w-[46cqh]" giro="rotate(10deg) scaleX(-1)" nombre="xvTrA" />
      <Estela className="left-[2cqh] top-[64cqh] h-[12.29cqh] w-[38cqh]" giro="rotate(-24deg) scaleX(-1)" nombre="xvTrB" />

      {/* Destellos al tirar */}
      <div className="absolute top-1/2 left-[calc(100%-5.9cqh)] size-0">
        <img src={img.destello} alt="" className="absolute -left-[6cqh] -top-[5.1cqh] h-[10.16cqh] w-[12cqh] max-w-none opacity-0"
          style={{ animation: `xvBu1 ${DUR}` }} />
      </div>
      <div className="absolute top-[30cqh] left-[calc(100%-3cqh)] size-0">
        <img src={img.destello} alt="" className="absolute -left-[8cqh] -top-[6.8cqh] h-[13.55cqh] w-[16cqh] max-w-none opacity-0"
          style={{ animation: `xvBu2 ${DUR}` }} />
      </div>
      <img src={img.estrella1} alt="" className="absolute top-[24cqh] left-[calc(100%-9cqh)] h-[3cqh] w-[2.8cqh] opacity-0" style={{ animation: `xvSt1 ${DUR}` }} />
      <img src={img.estrella2} alt="" className="absolute top-[39cqh] left-[calc(100%-13cqh)] h-[2.3cqh] w-[2.2cqh] opacity-0" style={{ animation: `xvSt2 ${DUR}` }} />
      <img src={img.estrella1} alt="" className="absolute top-[18cqh] left-[calc(100%-10cqh)] h-[3.2cqh] w-[3cqh] opacity-0" style={{ animation: `xvSt3 ${DUR}` }} />

      <Hada anchor={{ left: 'calc(100% - 8.5cqh)', top: 'calc(50% + 0.6cqh)' }} path="xvPB" sprites={hadaB} escala={ESCALA_HADA_B * ESCALA_MOVIL} />
      <Hada anchor={{ left: 'calc(100% + 0.4cqh)', top: '30cqh' }} path="xvPA" sprites={hadaA} escala={ESCALA_MOVIL} />
    </div>
  )
}

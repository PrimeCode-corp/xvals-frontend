import { Suspense, lazy, type ComponentProps } from 'react'
import type { ModalConfirmarEnvio as TipoEnvio } from './ConfirmarEnvio'
import type { ModalPolitica as TipoPolitica } from './Politica'
import type { ModalTutor as TipoTutor } from './Tutor'
import type { ModalUbicacion as TipoUbicacion } from './Ubicacion'
import type { ModalQrYape as TipoQr } from './QrYape'
import { cargar } from './cargar-modales'

/*
 * Las ventanas, cargadas cuando se abren (cada una en su archivo: vea cargar-modales.ts). Mismos nombres y
 * propiedades que los originales; cada una trae su Suspense (sin respaldo visible: precargarModales las
 * baja antes, así que al abrirlas ya están).
 */
const Envio = lazy(() => cargar.envio().then((m) => ({ default: m.ModalConfirmarEnvio })))
const Politica = lazy(() => cargar.politica().then((m) => ({ default: m.ModalPolitica })))
const Tutor = lazy(() => cargar.tutor().then((m) => ({ default: m.ModalTutor })))
const Ubicacion = lazy(() => cargar.ubicacion().then((m) => ({ default: m.ModalUbicacion })))
const Qr = lazy(() => cargar.qr().then((m) => ({ default: m.ModalQrYape })))

export function ModalConfirmarEnvio(props: ComponentProps<typeof TipoEnvio>) {
  return <Suspense fallback={null}><Envio {...props} /></Suspense>
}
export function ModalPolitica(props: ComponentProps<typeof TipoPolitica>) {
  return <Suspense fallback={null}><Politica {...props} /></Suspense>
}
export function ModalTutor(props: ComponentProps<typeof TipoTutor>) {
  return <Suspense fallback={null}><Tutor {...props} /></Suspense>
}
export function ModalUbicacion(props: ComponentProps<typeof TipoUbicacion>) {
  return <Suspense fallback={null}><Ubicacion {...props} /></Suspense>
}
export function ModalQrYape(props: ComponentProps<typeof TipoQr>) {
  return <Suspense fallback={null}><Qr {...props} /></Suspense>
}

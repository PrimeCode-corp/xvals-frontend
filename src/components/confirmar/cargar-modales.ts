/*
 * Las ventanas (verificación y envío, política, tutor, ubicación, QR de Yape) van en archivos aparte:
 * se usan recién al final, así que no se descargan con las secciones (que la entrada espera). Vea
 * modales.tsx.
 */
export const cargar = {
  envio: () => import('./ConfirmarEnvio'),
  politica: () => import('./Politica'),
  tutor: () => import('./Tutor'),
  ubicacion: () => import('./Ubicacion'),
  qr: () => import('./QrYape'),
}

/** Las descarga de antemano, en un rato libre: al abrir una ya está lista. */
export function precargarModales() {
  const enReposo = window.requestIdleCallback ?? ((f: () => void) => window.setTimeout(f, 1500))
  enReposo(() => Object.values(cargar).forEach((f) => void f().catch(() => {})))
}

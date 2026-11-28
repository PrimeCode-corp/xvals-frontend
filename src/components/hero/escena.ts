import { createContext, useContext } from 'react'

/**
 * Si la escena ya arrancó (el invitado tocó la entrada). Antes de eso el hero ya está montado detrás del
 * velo, en pausa (vea Secciones): así el montaje y el primer pintado, que son pesados, no caen en el toque.
 * Lo que arranca con temporizadores (la apertura del libro, sonidos, música) espera a que sea true.
 * Fuera de un proveedor vale true (todo arranca al montarse, como antes).
 */
export const EscenaIniciada = createContext(true)
export const useEscenaIniciada = () => useContext(EscenaIniciada)

import type { ReactNode } from 'react';

/**
 * Enlace "Escribir a soporte" (abre WhatsApp): texto subrayado, como "Corregir" o "Escríbenos", sin el botón verde.
 * Va aparte para que la pantalla de error no cargue el modal de envío.
 */
export function BotonSoporte({
  href,
  children
}: {
  href: string;
  children: ReactNode;
}) {
  return (
    <a
      href={href}
      target='_blank'
      rel='noopener noreferrer'
      className='inline-block font-cormorant text-[17px] font-bold text-[#B23A64] underline underline-offset-3 hover:text-ciruela'
    >
      {children}
    </a>
  );
}

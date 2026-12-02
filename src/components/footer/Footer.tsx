import type { MouseEvent, ReactNode } from 'react';
import { imagenes } from '../imagenes';
import { desplazarA } from '../hero/desplazar';
import { irAPosicion } from '../../desplazamiento';
import { SIN_ENTRADA, SOLO_DATOS, enlaceConfirmar, enlaceInvitacion } from '../../invitacion';
import { useCodigoInvitacion } from '../../store/invitado';

/**
 * Logo de XVals para fondo ciruela (letras crema y corona dorada), sacado de la lámina de marca de public/
 * con transparencia real.
 */
const f = imagenes(
  import.meta.glob<string>('../../assets/footer/*.{webp,avif}', {
    eager: true,
    import: 'default',
  }),
);
const logo = { xvals: f('xvals') };

/** Datos de Prime Code. */
const PRIME_CODE = {
  correo: 'gerencia@prime-code.net',
  telefono: '+51 933 509 738',
  // Sitio web: comentado hasta que esté publicado (también su renglón en "Contacto").
  // web: 'https://www.prime-code.net',
  // webVisible: 'www.prime-code.net',
  instagram: 'https://www.instagram.com/prime_code.tech/',
  facebook: 'https://www.facebook.com/profile.php?id=61596526883753',
};

/** WhatsApp de Prime Code con el mensaje ya escrito (botón "Quiero la mía"). Sin datos del invitado. */
const WHATSAPP_COTIZAR = `https://wa.me/${PRIME_CODE.telefono.replace(/\D/g, '')}?text=${encodeURIComponent(
  '¡Hola, Prime Code! Vi una invitación de XVals y me encantaría tener una para mis quince. ¿Me pueden dar más información?',
)}`;

/** Año del footer (se calcula una vez al cargar). */
const ANIO = new Date().getFullYear();

/** Íconos de trazo (24×24). */
const ICONOS = {
  correo: (
    <>
      <rect x='3' y='5.5' width='18' height='13' rx='2' />
      <path d='M3.5 7l8.5 6 8.5-6' />
    </>
  ),
  telefono: (
    <path d='M6.6 3.5h2.6l1.4 4-2 1.3a11 11 0 0 0 6.6 6.6l1.3-2 4 1.4v2.6a2 2 0 0 1-2.2 2A16.5 16.5 0 0 1 4.6 5.7a2 2 0 0 1 2-2.2z' />
  ),
  web: (
    <>
      <circle cx='12' cy='12' r='9' />
      <path d='M3 12h18M12 3c2.6 2.7 3.8 5.7 3.8 9s-1.2 6.3-3.8 9c-2.6-2.7-3.8-5.7-3.8-9S9.4 5.7 12 3z' />
    </>
  ),
  instagram: (
    <>
      <rect x='3.5' y='3.5' width='17' height='17' rx='5' />
      <circle cx='12' cy='12' r='4' />
      <circle cx='17.2' cy='6.8' r='0.6' fill='currentColor' />
    </>
  ),
  facebook: (
    <path d='M14 8.5h2.5V5H14a3.5 3.5 0 0 0-3.5 3.5V11H8v3.5h2.5V21H14v-6.5h2.5l.5-3.5h-3V9a.5.5 0 0 1 .5-.5z' />
  ),
} satisfies Record<string, ReactNode>;

const TITULO =
  'm-0 mb-4 font-cinzel text-[15px] font-bold tracking-[.18em] text-[#E2C27A] uppercase';
const ENLACE =
  'group inline-flex items-center gap-2.5 font-cormorant text-[18px] leading-tight text-[#FBF3EA] no-underline transition-colors hover:text-[#F3D27A]';

function Icono({ nombre }: { nombre: keyof typeof ICONOS }) {
  return (
    <svg
      viewBox='0 0 24 24'
      aria-hidden='true'
      className='size-[18px] flex-none text-[#E2C27A] transition-colors group-hover:text-[#F3D27A]'
      fill='none'
      stroke='currentColor'
      strokeWidth='1.7'
      strokeLinecap='round'
      strokeLinejoin='round'
    >
      {ICONOS[nombre]}
    </svg>
  );
}

/** Enlace externo (nueva pestaña). */
function Externo({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target='_blank' rel='noopener noreferrer' className={ENLACE}>
      {children}
    </a>
  );
}

/** Enlace a una sección de la invitación, con el mismo desplazamiento suave que los botones. */
function ASeccion({ id, children }: { id?: string; children: ReactNode }) {
  const ir = (e: MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    if (id) desplazarA(id);
    else irAPosicion(0, 'smooth');
  };
  return (
    <a href={id ? `#${id}` : '#'} onClick={ir} className={ENLACE}>
      {children}
    </a>
  );
}

/**
 * Footer de la invitación, a la manera del de alcanfest.com: filete arriba, columnas con título en mayúsculas
 * (marca, la invitación, contacto, redes y una llamada a la acción con botón de sombra desplazada) y una
 * barra final con el © y "Desarrollado por Prime Code". En el celular, todo apilado y alineado a la izquierda.
 */
export function Footer() {
  const codigo = useCodigoInvitacion();
  return (
    <footer
      className='relative overflow-hidden px-6 pt-12 pb-6 sm:px-10'
      style={{
        background:
          'linear-gradient(180deg, #55203F 0%, #4A1D3D 50%, #3B1531 100%)',
      }}
    >
      <div
        aria-hidden='true'
        className='pointer-events-none absolute inset-0'
        style={{
          background:
            'radial-gradient(ellipse 50% 60% at 12% 30%, rgba(226, 150, 185, 0.13), transparent 70%)',
        }}
      />

      <div className='relative mx-auto max-w-[1200px]'>
        {/* Filete dorado superior */}
        <div
          aria-hidden='true'
          className='mb-11 h-px bg-[linear-gradient(90deg,#C99A45,#F6DE96_50%,#C99A45)]'
        />

        <div className='grid grid-cols-1 gap-x-10 gap-y-10 sm:grid-cols-2 lg:grid-cols-[1.25fr_1fr_1.35fr_0.9fr_1.25fr]'>
          {/* Marca */}
          <div>
            <img
              src={logo.xvals}
              alt='XVals: tus quince, a tu ritmo'
              loading='lazy'
              decoding='async'
              width={480}
              height={245}
              className='-ml-1.5 h-auto w-[190px]'
            />
          </div>

          <nav aria-label='Secciones de la invitación'>
            <h2 className={TITULO}>La invitación</h2>
            <ul className='m-0 flex list-none flex-col gap-3 p-0'>
              {SIN_ENTRADA ? (
                // Vistas de solo confirmar o completar datos: no hay inicio ni vestimenta en la página; se abre la invitación completa.
                <li>
                  <a href={enlaceInvitacion(codigo)} className={ENLACE}>Invitación completa</a>
                </li>
              ) : (
                <>
                  <li>
                    <ASeccion>Inicio</ASeccion>
                  </li>
                  <li>
                    <ASeccion id='vestimenta'>Vestimenta</ASeccion>
                  </li>
                </>
              )}
              <li>
                {/* Completar datos: la sección de confirmar no está en la página; se abre la vista de solo confirmar. */}
                {SOLO_DATOS ? <a href={enlaceConfirmar(codigo)} className={ENLACE}>Confirmar</a> : <ASeccion id='confirmar'>Confirmar</ASeccion>}
              </li>
            </ul>
          </nav>

          <div>
            <h2 className={TITULO}>Contacto</h2>
            <ul className='m-0 flex list-none flex-col gap-3 p-0'>
              <li>
                <a href={`mailto:${PRIME_CODE.correo}`} className={ENLACE}>
                  <Icono nombre='correo' />
                  {PRIME_CODE.correo}
                </a>
              </li>
              <li>
                <a
                  href={`tel:${PRIME_CODE.telefono.replace(/\s/g, '')}`}
                  className={ENLACE}
                >
                  <Icono nombre='telefono' />
                  {PRIME_CODE.telefono}
                </a>
              </li>
              {/* <li>
                <Externo href={PRIME_CODE.web}>
                  <Icono nombre='web' />
                  {PRIME_CODE.webVisible}
                </Externo>
              </li> */}
            </ul>
          </div>

          <div>
            <h2 className={TITULO}>Redes</h2>
            <ul className='m-0 flex list-none flex-col gap-3 p-0'>
              <li>
                <Externo href={PRIME_CODE.instagram}>
                  <Icono nombre='instagram' />
                  Instagram
                </Externo>
              </li>
              <li>
                <Externo href={PRIME_CODE.facebook}>
                  <Icono nombre='facebook' />
                  Facebook
                </Externo>
              </li>
            </ul>
          </div>

          <div>
            <h2 className={TITULO}>¿Quieres una así?</h2>
            <p className='m-0 mb-5 max-w-[260px] font-cormorant text-[17px] leading-snug text-[rgba(251,243,234,0.75)]'>
              Haz que tus quince empiecen con una invitación inolvidable.
            </p>
            {/* Al pasar el cursor sube un poco, se aclara y asoma una flecha; al presionarlo se hunde */}
            <a
              href={WHATSAPP_COTIZAR}
              target='_blank'
              rel='noopener noreferrer'
              className='group inline-flex h-12 items-center gap-0 px-6 font-cinzel text-[13px] font-bold tracking-[.14em] text-[#4A1D3D] uppercase transition-[transform,filter,gap] duration-200 ease-out hover:-translate-y-0.5 hover:gap-2.5 hover:text-[#4A1D3D] hover:brightness-110 active:translate-y-0 active:brightness-95'
              style={{
                background: 'linear-gradient(180deg, #F6DE96, #E2C27A)',
              }}
            >
              Quiero la mía
              <svg
                viewBox='0 0 24 24'
                aria-hidden='true'
                className='size-4 w-0 -translate-x-1 opacity-0 transition-[width,opacity,transform] duration-200 ease-out group-hover:w-4 group-hover:translate-x-0 group-hover:opacity-100'
                fill='none'
                stroke='currentColor'
                strokeWidth='2.4'
                strokeLinecap='round'
                strokeLinejoin='round'
              >
                <path d='M5 12h14M13 6l6 6-6 6' />
              </svg>
            </a>
          </div>
        </div>

        {/* Barra final */}
        <div className='mt-12 flex flex-col gap-3 border-t border-[rgba(226,194,122,0.45)] pt-5 sm:flex-row sm:items-center sm:justify-between'>
          <p className='m-0 font-cormorant text-[15px] text-[rgba(251,243,234,0.65)]'>
            © {ANIO} XVals · Invitaciones digitales. Todos los derechos
            reservados.
          </p>
          {/* Sin sitio web publicado, el crédito lleva al Instagram de Prime Code */}
          <a
            href={PRIME_CODE.instagram}
            target='_blank'
            rel='noopener noreferrer'
            className='inline-flex items-center gap-1.5 font-cormorant text-[15px] text-[rgba(251,243,234,0.65)] no-underline hover:text-[#FBF3EA]'
          >
            Desarrollado por
            <b className='font-bold text-[#FBF3EA]'>Prime Code</b>
          </a>
        </div>
      </div>
    </footer>
  );
}

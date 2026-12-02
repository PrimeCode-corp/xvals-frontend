import type { DatoFaltante } from '../../api'
import { ETIQUETA_DATO } from './campos-datos'

/* Aviso de error de un campo y los campos de datos faltantes (vea campos-datos.ts). */

/** Aviso (globito) bajo un campo con error. */
export function Aviso({ campo, texto, derecha = false }: { campo: string; texto?: string; derecha?: boolean }) {
  if (!texto) return null
  return (
    <span id={`${campo}-aviso`} className={`xf-aviso ${derecha ? 'xf-aviso-der' : ''}`}>
      <svg width="13" height="13" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#C2577F" /><path d="M12 7v6.2M12 16.6v.2" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" /></svg>
      {texto}
    </span>
  )
}

/** Props de validación que pone cada formulario (nombre, aria-invalid, onBlur…). */
type Validacion = {
  name: string
  'aria-invalid'?: boolean
  'aria-describedby'?: string
  onFocus: () => void
  onBlur: (e: { currentTarget: { value: string } }) => void
  onChange: (e: { currentTarget: { value: string } }) => void
}

/** Un campo de dato faltante (DNI, apellido materno, correo o celular), con su etiqueta y su aviso. */
export function CampoDato({ campo, validacion, aviso, requerido = true, inicial }: {
  campo: DatoFaltante
  validacion: Validacion
  /** Texto del aviso (solo el del campo enfocado o recién enviado). */
  aviso?: string
  requerido?: boolean
  inicial?: string
}) {
  const etiqueta = <label className="xf-label" htmlFor={campo}>{ETIQUETA_DATO[campo]} {requerido ? '*' : <em>(opcional)</em>}</label>
  const comunes = { className: 'xf-input', id: campo, required: requerido, defaultValue: inicial, ...validacion }
  return (
    <div className="xf-field flex-1">
      {etiqueta}
      {campo === 'dni' ? (
        <input {...comunes} type="text" inputMode="numeric" maxLength={8} placeholder="12345678" autoComplete="off"
          onChange={(e) => {
            const v = e.currentTarget.value.replace(/\D/g, '')
            if (v !== e.currentTarget.value) e.currentTarget.value = v
            validacion.onChange(e)
          }} />
      ) : campo === 'telefono' ? (
        <div className="xf-tel">
          <span aria-hidden="true">+51</span>
          <input {...comunes} type="tel" inputMode="tel" maxLength={13} placeholder="987 654 321" autoComplete="tel-national" />
        </div>
      ) : campo === 'correo' ? (
        <input {...comunes} type="email" inputMode="email" maxLength={120} placeholder="tucorreo@ejemplo.com" autoComplete="email" autoCapitalize="none" spellCheck={false} />
      ) : (
        <input {...comunes} type="text" maxLength={campo === 'nombres' ? 60 : 40}
          placeholder={campo === 'nombres' ? 'Tus nombres' : campo === 'ap_paterno' ? 'Tu apellido paterno' : 'Tu apellido materno'}
          autoComplete={campo === 'nombres' ? 'given-name' : campo === 'ap_paterno' ? 'family-name' : 'additional-name'} />
      )}
      <Aviso campo={campo} texto={aviso} />
    </div>
  )
}

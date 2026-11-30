# Pedido al backend: devolver el medio preferido del invitado al abrir la invitación

**Para:** backend `b-XVals` · **De:** frontend de la invitación (`xvals-frontend`) · **Fecha:** 30/11/2026

**Estado:** implementado por el backend el 30/11/2026. Vea `docs/RESPUESTA-PEDIDOS-INVITACION.md`.

## Qué queremos

Que `GET /api/invitacion/<token>/` devuelva un campo nuevo, **`canal_preferido`**: el medio (`"whatsapp"` o
`"correo"`) por el que el invitado eligió que le escribamos.

Es el mismo `canal_preferido` que ya pedimos guardar en el invitado en
`docs/PEDIDO-BACKEND-CANAL-CONFIRMACION.md` (punto 3). Allí se pidió guardarlo y usarlo en los envíos; aquí
pedimos además **devolverlo** al abrir la invitación.

## Por qué

En el formulario, el invitado elige **"¿Dónde te escribimos? (código y confirmación)"**. Desde ahora, el frontend
usa ese medio también para el **código de verificación (OTP)**: al pulsar "Enviar respuesta", "No podré asistir",
"Ver mis datos" o "¡Sí podré asistir!", el código sale directo por ese medio, sin volver a preguntar.

El frontend recuerda ese medio **solo en el navegador** (`localStorage`). Se pierde si el invitado:

- abre el enlace en **otro dispositivo** (confirmó en el celular y vuelve desde la computadora);
- abre el enlace en otra app (por ejemplo, primero desde WhatsApp y luego desde el navegador del celular);
- borró los datos del navegador;
- respondió **antes de este cambio**.

En esos casos, aunque ya eligió su medio, el modal le vuelve a preguntar por dónde recibir el código. Ejemplo
real: el invitado confirmó su asistencia y luego pulsó "No podré asistir", pero se le volvió a preguntar el medio.

## Cambio pedido: `GET /api/invitacion/<token>/`

```json
{
  "codigo": "k7Qm2xP9aRt4",
  "invitado": { "nombres": "Nombre Invitado", "ap_paterno": "Apellido", "ap_materno": null },
  "contacto": { "whatsapp": "*** *** 321", "correo": "in******@ejemplo.com" },
  "respuesta": { "asistencia": "si", "registrada": "2026-12-01T18:30:00-05:00" },
  "datos_registrados": true,
  "canal_preferido": "whatsapp"
}
```

| Campo | Valor |
|---|---|
| `canal_preferido` | `"whatsapp"`, `"correo"` o `null`. |

Reglas:

- **Qué valor devolver:** el último `canal_confirmacion` que envió en `POST /api/respuestas/` (el
  `canal_preferido` guardado en el invitado).
- **Sin preferencia guardada** (respondió antes de que exista `canal_confirmacion`): puede devolverse el
  `verificado_por` de su última respuesta (el canal con el que verificó), o `null`.
- **Aún no responde:** `null`.
- **Debe ser un medio que tenga `contacto`.** Si el dato se borró (por ejemplo, ya no tiene correo), devolver
  `null` o el otro medio si existe. Nunca un medio que aparezca como `null` en `contacto`.
- **Una respuesta `"no"` también lo actualiza** si trae `canal_confirmacion`. El frontend ahora lo envía también en
  "No podré asistir" cuando conoce el medio. Esto ajusta lo que dice el punto 3 de
  `docs/PEDIDO-BACKEND-CANAL-CONFIRMACION.md` sobre las respuestas `"no"`: una respuesta sin el campo sigue sin
  cambiarlo.

## Privacidad

No expone datos personales. Solo indica cuál de los dos medios prefiere, y esos medios ya se devuelven
enmascarados en `contacto`. El dato completo (teléfono, correo) sigue llegando solo después del OTP.

## Qué hace el frontend con el campo

El frontend **ya está listo** y lee el campo si viene. Para elegir por dónde enviar el código sigue este orden:

1. el medio marcado en el formulario o el que recuerda este navegador;
2. `canal_preferido` de esta respuesta;
3. si la invitación tiene un solo medio, ese;
4. si no sabe ninguno, le pregunta al invitado.

El invitado siempre puede cambiar de medio desde la pantalla del código ("Recibirlo por correo / WhatsApp").

## Compatibilidad

- Es un **campo nuevo y opcional**. Mientras no exista, el frontend funciona como hoy: usa lo que recuerda el
  navegador y, si no sabe nada, pregunta.
- No cambia ningún otro endpoint. `POST /otp/` sigue recibiendo el `canal` explícito en cada pedido.
- Puede publicarse en cualquier orden respecto del frontend.

## Panel

Nada nuevo respecto de `docs/PEDIDO-BACKEND-CANAL-CONFIRMACION.md` (punto 6): mostrar el `canal_preferido` en el
detalle del invitado.

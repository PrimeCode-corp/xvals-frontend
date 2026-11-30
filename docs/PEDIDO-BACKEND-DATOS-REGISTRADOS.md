# Pedido al backend: volver a confirmar sin pedir los datos otra vez

**Para:** backend `b-XVals` · **De:** frontend de la invitación (`xvals-frontend`) · **Fecha:** 28/11/2026

**Estado:** implementado por el backend el 30/11/2026. Vea `docs/RESPUESTA-PEDIDOS-INVITACION.md`.

## Qué queremos

Un invitado confirma ("¡Ahí estaré!") con sus datos, después marca "No podré asistir" y luego vuelve a confirmar. La
segunda vez **no debe llenar el formulario de nuevo**: ya dio su edad, alergias y consentimiento. En la tarjeta de
"Respuesta registrada" ahora hay un botón **"¡Sí podré asistir!"** que confirma con un toque.

- **Dentro de la misma visita** ya funciona sin cambios en el backend: el frontend recuerda lo que envió y lo reenvía
  completo en el `POST /api/respuestas/`.
- **Si vuelve otro día** (recarga el enlace), el frontend no sabe si hubo una confirmación anterior ni con qué datos.
  Para eso hacen falta los dos cambios de abajo.

## 1. `GET /api/invitacion/<token>/`: agregar `datos_registrados`

```json
{
  "codigo": "q2V8hX0bW4m1yZr9cT6kLA",
  "invitado": { "nombres": "María", "ap_paterno": "Pérez", "ap_materno": "Sánchez" },
  "contacto": { "whatsapp": "*** *** 321", "correo": "ma*******@correo.com" },
  "respuesta": { "asistencia": "no", "registrada": "2026-11-28T18:22:10Z" },
  "datos_registrados": true
}
```

- `true` si en el historial hay **al menos una respuesta `"si"` con sus datos** (edad y consentimiento válidos).
- `false` si nunca confirmó (por ejemplo, solo dijo "no").
- Es un booleano: no expone ningún dato personal, así que puede ir antes del OTP.

Con `true`, el botón "¡Sí podré asistir!" confirma directamente. Con `false`, abre el formulario.

## 2. `POST /api/respuestas/`: un `"si"` sin datos reutiliza los de la última confirmación

Cuando llega `"asistencia": "si"` **sin `edad`** (y sin `consentimiento`):

- Si hay una respuesta `"si"` anterior en el historial, tomar de ella `edad`, `alergias`, `mensaje`, `consentimiento` y
  `tutor_*`, y guardar la nueva respuesta con esos valores (como una respuesta más del historial, con su propia evidencia:
  `verificado_por`, IP, user agent y fecha).
- Los campos que **sí** lleguen en el cuerpo ganan sobre los anteriores.
- Si no hay ninguna confirmación anterior, responder `400` como hoy (falta `edad`). El frontend, al recibirlo, abre el
  formulario y se los pide.
- Todo lo demás no cambia: `401` sin permiso del OTP, y `409` si la respuesta vigente ya es `"si"`.

Ejemplo de lo que enviará el frontend en ese caso:

```json
{ "codigo": "q2V8hX0bW4m1yZr9cT6kLA", "asistencia": "si" }
```

## 3. `ap_materno`: llega siempre y se guarda aunque ya exista

El formulario ahora **siempre** pide el apellido materno: si el invitado ya lo tiene registrado, el campo viene relleno
con ese valor y puede corregirlo. Por eso `ap_materno` llega en **todos** los `"si"` enviados desde el formulario.

- Si ya tenía uno y llega otro distinto, **guardar el nuevo** (es una corrección del propio invitado). Hoy la regla
  documentada solo dice que es obligatorio "si el invitado no lo tenía"; con `nombres` y `ap_paterno` se ignora lo que
  llega si ya existen, y no queremos eso para `ap_materno`.
- Mismas validaciones de siempre: letras, tildes, ñ, espacios, `'` y `-`; de 2 a 40.
- En el "si" sin datos del punto 2 puede no venir: en ese caso, conservar el que ya tiene.

## Cómo lo probamos

El simulador del frontend (`src/api.ts`, sin `VITE_API_URL`) ya se comporta así, y una prueba de punta a punta en el
navegador recorre los tres casos: confirmar → "no" → confirmar en la misma visita; lo mismo recargando el enlace; y un
invitado que solo dijo "no", al que sí se le abre el formulario.

Si `datos_registrados` no llega, el frontend lo trata como `false`: quien vuelva otro día verá el formulario. Ya
implementado por el backend: la marca temporal que el frontend guardaba en el navegador se quitó.

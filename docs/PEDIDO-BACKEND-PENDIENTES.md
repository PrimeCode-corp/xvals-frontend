# Pedido al backend: cambios pendientes para la confirmación de asistencia

**Para:** backend `b-XVals` · **De:** frontend de la invitación (`xvals-frontend`) · **Fecha:** 30/11/2026

**Estado:** implementado por el backend el 30/11/2026. Vea `docs/RESPUESTA-PEDIDOS-INVITACION.md`.

Este documento junta en un solo lugar todo lo que el frontend necesita del backend y aún no está implementado
(según `docs/RESPUESTA-BACKEND.md`). Cada punto tiene su detalle completo en su propio pedido, enlazado abajo.

**El frontend ya está listo para todos los cambios.** Lee los campos nuevos si vienen y funciona igual si no
vienen, así que se pueden publicar en cualquier orden y por separado.

## Resumen y prioridad

| # | Cambio | Endpoint | Prioridad | Detalle |
|---|---|---|---|---|
| 1 | `datos_registrados` | `GET /api/invitacion/<token>/` | **Alta** | `PEDIDO-BACKEND-DATOS-REGISTRADOS.md` (1) |
| 2 | Un `"si"` sin datos reutiliza los de la última confirmación | `POST /api/respuestas/` | **Alta** | `PEDIDO-BACKEND-DATOS-REGISTRADOS.md` (2) |
| 3 | `ap_materno` se guarda aunque ya exista | `POST /api/respuestas/` | Media | `PEDIDO-BACKEND-DATOS-REGISTRADOS.md` (3) |
| 4 | `canal_confirmacion` y respuesta `confirmacion` | `POST /api/respuestas/` | Media | `PEDIDO-BACKEND-CANAL-CONFIRMACION.md` |
| 5 | `canal_preferido` | `GET /api/invitacion/<token>/` | Media | `PEDIDO-BACKEND-CANAL-PREFERIDO.md` |

Los puntos 1 y 2 van juntos y son los más urgentes: hoy causan un error visible para el invitado (vea abajo).

---

## 1 y 2. Volver a confirmar sin llenar el formulario otra vez (alta)

### El problema hoy

Un invitado confirma "¡Ahí estaré!" con sus datos (edad, alergias, consentimiento). Después marca "No podré
asistir" y más tarde vuelve a confirmar con el botón "¡Sí podré asistir!".

- **En la misma visita** funciona: el frontend recuerda en memoria lo que envió.
- **Si recarga o vuelve otro día**, el frontend no sabe que ya confirmó. Le abre el formulario vacío, como si nunca
  hubiera dado sus datos. Es lo que se ve hoy en las pruebas.

Mientras tanto, el frontend guarda una marca en el navegador (`xv-confirmo:<token>`, sin datos personales) cuando
el invitado confirma. Es solo un parche: no sirve si abre el enlace desde otro dispositivo o desde otra app (por
ejemplo, primero en WhatsApp y luego en el navegador), si borró los datos del navegador, ni para quien confirmó
antes del parche. Además, aunque el frontend sepa que ya confirmó, sin el punto 2 el backend rechaza el `"si"`.

### 1. `GET /api/invitacion/<token>/`: agregar `datos_registrados`

```json
{
  "codigo": "q2V8hX0bW4m1yZr9cT6kLA",
  "invitado": { "nombres": "María", "ap_paterno": "Pérez", "ap_materno": "Sánchez" },
  "contacto": { "whatsapp": "*** *** 321", "correo": "ma*******@correo.com" },
  "respuesta": { "asistencia": "no", "registrada": "2026-11-28T18:22:10Z" },
  "datos_registrados": true
}
```

| Valor | Cuándo |
|---|---|
| `true` | En el historial hay al menos una respuesta `"si"` con sus datos (edad y consentimiento válidos). |
| `false` | Nunca confirmó con datos (por ejemplo, solo dijo "no"). |

Es un booleano: no expone datos personales, así que puede ir antes del OTP.

### 2. `POST /api/respuestas/`: un `"si"` sin datos reutiliza los de la última confirmación

Con `datos_registrados: true`, el botón "¡Sí podré asistir!" pide el código (OTP) y envía solo esto:

```json
{ "codigo": "q2V8hX0bW4m1yZr9cT6kLA", "asistencia": "si" }
```

Reglas, cuando llega `"asistencia": "si"` **sin `edad`** (y sin `consentimiento`):

- Si hay una respuesta `"si"` anterior en el historial, tomar de ella `edad`, `alergias`, `mensaje`,
  `consentimiento` y `tutor_*`. Guardar la nueva respuesta con esos valores, como una respuesta más del historial,
  con su propia evidencia (`verificado_por`, IP, user agent y fecha).
- Los campos que **sí** lleguen en el cuerpo ganan sobre los anteriores.
- Si no llega `canal_confirmacion` (punto 4), reutilizar también el de esa confirmación; si no había, usar el
  canal del permiso.
- Si no hay ninguna confirmación anterior, responder **400** como hoy (falta `edad`). El frontend, al recibirlo,
  abre el formulario y se los pide.
- Todo lo demás no cambia: **401** sin permiso del OTP y **409** si la respuesta vigente ya es `"si"`.

## 3. `ap_materno` se guarda aunque ya exista (media)

El formulario **siempre** pide el apellido materno. Si ya está registrado, el campo viene relleno y el invitado
puede corregirlo, así que `ap_materno` llega en todos los `"si"` enviados desde el formulario.

- Si ya tenía uno y llega otro distinto, **guardar el nuevo**: es una corrección del propio invitado.
- Mismas validaciones de siempre: letras, tildes, ñ, espacios, `'` y `-`, de 2 a 40 caracteres.
- En el `"si"` sin datos del punto 2 puede no venir: en ese caso, conservar el que ya tiene.

## 4. El invitado elige por dónde le escribimos (media)

En el formulario el invitado elige **"¿Dónde te escribimos? (código y confirmación)"**: WhatsApp o correo. El
frontend ya envía su elección.

### `POST /api/respuestas/`: campo nuevo `canal_confirmacion`

```json
{
  "codigo": "k7Qm2xP9aRt4",
  "asistencia": "si",
  "edad": "25",
  "ap_materno": "Sánchez",
  "canal_confirmacion": "correo",
  "consentimiento": "on"
}
```

- Opcional: `"whatsapp"` o `"correo"`. El invitado debe tener ese dato; si no lo tiene o el valor no es válido,
  responder **400** con `errores.canal_confirmacion`.
- **Si viene:** enviar la confirmación por ese canal, no por el del permiso.
- **Si no viene:** como hoy, por el canal con el que verificó.
- Ahora también llega con `"asistencia": "no"` cuando el frontend conoce el medio del invitado.
- Guardarlo en el historial de la respuesta, junto a `verificado_por` (son cosas distintas), y además en el
  invitado como `canal_preferido`, su medio para toda comunicación posterior: reenvíos, avisos de cambios y
  recordatorios. La última elección manda; una respuesta sin el campo no lo cambia.

### Respuesta `201`: informar por dónde salió la confirmación

```json
{ "success": true, "otp_vigente": false, "confirmacion": { "canal": "correo", "enviada": true } }
```

| Campo | Valor |
|---|---|
| `confirmacion.canal` | Canal por el que se intentó enviar. |
| `confirmacion.enviada` | `true` si Meta o el correo aceptaron el envío; `false` si falló o no se pudo intentar. |
| `confirmacion` | `null` si no se intentó enviar nada. |

El frontend muestra "Te enviamos la confirmación a tu correo ma\*\*\*@correo.com" solo con `enviada: true`.

**WhatsApp:** la confirmación por WhatsApp necesita la plantilla aprobada en Meta (`plantilla_confirmacion`, hoy
vacía). Mientras no exista, si el invitado tiene correo, enviarla por correo y responder
`"confirmacion": { "canal": "correo", "enviada": true }`.

**Pregunta de compatibilidad:** ¿el `POST /api/respuestas/` actual ignora los campos que no conoce o responde
**400**? El frontend ya envía `canal_confirmacion`. Si hoy responde 400, este punto pasa a ser urgente.

## 5. `GET /api/invitacion/<token>/`: devolver `canal_preferido` (media)

El frontend envía el código OTP directamente por el medio que el invitado ya eligió, sin volver a preguntar. Ese
medio lo recuerda el navegador, pero se pierde en otro dispositivo, en otra app o si se borran los datos del
navegador. En esos casos, el invitado vuelve a ver la pantalla para elegir el medio.

```json
{
  "codigo": "k7Qm2xP9aRt4",
  "contacto": { "whatsapp": "*** *** 321", "correo": "in******@ejemplo.com" },
  "respuesta": { "asistencia": "si", "registrada": "2026-12-01T18:30:00-05:00" },
  "datos_registrados": true,
  "canal_preferido": "whatsapp"
}
```

- `"whatsapp"`, `"correo"` o `null`: el `canal_preferido` del punto 4.
- Sin preferencia guardada (respondió antes del punto 4): el `verificado_por` de su última respuesta, o `null`.
- Aún no responde: `null`.
- Debe ser un medio que tenga `contacto`. Si el dato se borró, `null` o el otro medio si existe.
- No expone datos personales: solo indica cuál de los dos medios ya enmascarados prefiere.

---

## Cómo probarlo

El simulador del frontend (`src/api.ts`, sin `VITE_API_URL`) ya se comporta como se pide aquí. Recorridos para
probar contra el backend real:

1. **Puntos 1 y 2.** Confirmar "¡Ahí estaré!" con datos → "No podré asistir" → **recargar el enlace** (o abrirlo en
   otro navegador) → "¡Sí podré asistir!". Debe pedir el código y quedar en "Asistencia confirmada" sin mostrar el
   formulario. El `GET` debe traer `datos_registrados: true`.
2. **Punto 2, sin confirmación anterior.** Un invitado que solo dijo "no" → "¡Sí podré asistir!". Debe abrir el
   formulario. Un `"si"` sin datos debe responder 400.
3. **Punto 3.** Confirmar con un apellido materno distinto del registrado. El `GET` siguiente debe traer el nuevo.
4. **Punto 4.** Elegir "Correo" en el formulario. La confirmación debe llegar al correo y la respuesta `201` debe
   traer `confirmacion: { canal: "correo", enviada: true }`.
5. **Punto 5.** Tras confirmar eligiendo WhatsApp, abrir el enlace en otro navegador y pulsar "Ver mis datos". El
   código debe salir directo por WhatsApp, sin preguntar el medio.

## Documentos de detalle

- `docs/PEDIDO-BACKEND-DATOS-REGISTRADOS.md`: puntos 1, 2 y 3.
- `docs/PEDIDO-BACKEND-CANAL-CONFIRMACION.md`: punto 4, más el uso de `canal_preferido` en el panel.
- `docs/PEDIDO-BACKEND-CANAL-PREFERIDO.md`: punto 5.
- `docs/API-DJANGO.md`: contrato completo. Ya incluye `canal_confirmacion` y `canal_preferido`; `datos_registrados` y la reutilización de datos están solo en su pedido.

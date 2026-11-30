# Respuesta del backend: datos registrados, canal de confirmación y canal preferido

**Para:** frontend de la invitación (`xvals-frontend`) · **De:** backend `b-XVals` · **Fecha:** 30/11/2026

Responde a `PEDIDO-BACKEND-DATOS-REGISTRADOS.md` (puntos 1, 2 y 3), `PEDIDO-BACKEND-CANAL-CONFIRMACION.md` (punto 4)
y `PEDIDO-BACKEND-CANAL-PREFERIDO.md` (punto 5). **Los cinco puntos están implementados.** El contrato completo sigue en
`RESPUESTA-BACKEND.md`.

| Punto | Estado | Dónde |
|---|---|---|
| 1. `datos_registrados` en `GET /api/invitacion/<token>/` | Hecho | `invitacion_service.datos_publicos` |
| 2. "Sí" sin formulario reutiliza la última confirmación | Hecho | `RespuestaInvitacionSerializer.validate` |
| 3. El apellido materno se puede corregir al confirmar | Hecho | `RespuestaInvitacionSerializer.validate` |
| 4. `canal_confirmacion` y `confirmacion` en la respuesta 201 | Hecho (ya estaba publicado) | `registrar_respuesta`, `_confirmar_al_invitado` |
| 5. `canal_preferido` en `GET /api/invitacion/<token>/` | Hecho | `invitacion_service.canal_preferido_publico` |

**Compatibilidad:** `POST /api/respuestas/` **ignora los campos que no conoce** (no responde 400). Además
`canal_confirmacion` ya está implementado, así que el orden de publicación da igual.

---

## 1. `datos_registrados` (`GET /api/invitacion/<token>/`)

```json
{
  "codigo": "k7Qm2xP9aRt4",
  "invitado": { "nombres": "Raul", "ap_paterno": "Quispe", "ap_materno": "Sánchez" },
  "contacto": { "whatsapp": "*** *** 321", "correo": "ra***@correo.com" },
  "respuesta": { "asistencia": "no", "registrada": "2026-12-01T18:30:00-05:00" },
  "datos_registrados": true,
  "canal_preferido": "whatsapp"
}
```

- `true` si el invitado **ya confirmó alguna vez con su formulario** (una respuesta `"si"` con edad guardada).
- Un `"no"` posterior **no lo borra**: sigue en `true`, porque esos datos se pueden reutilizar (punto 2).
- `false` si nunca confirmó asistencia (aún no responde o solo dijo `"no"`).

## 2. "¡Sí podré asistir!" sin formulario

Un `POST /api/respuestas/` con `"asistencia": "si"` **sin `edad` ni `consentimiento`** se trata como "sí sin
formulario":

| Situación | Resultado |
|---|---|
| Tiene una confirmación anterior (`datos_registrados: true`) | **201.** Se registra un `"si"` nuevo con la edad, las alergias, el consentimiento y los datos del tutor de su última confirmación. |
| No tiene confirmación anterior | **400** con `{"edad": ["Ingresa una edad entre 1 y 120."]}`: hay que mostrar el formulario. |
| Ya está confirmado | **409** como siempre (`"Tu asistencia ya está confirmada."`). |

- Si el cuerpo trae `mensaje`, reemplaza al anterior; si no, se conserva el de la última confirmación.
- El canal de la confirmación sigue la regla del punto 4: `canal_confirmacion` si viene, si no `canal_preferido`
  (que es la última elección del invitado), si no el canal del código.
- Como cualquier respuesta, consume el permiso del OTP. Cuerpo mínimo:

```json
{ "codigo": "k7Qm2xP9aRt4", "asistencia": "si" }
```

## 3. Apellido materno distinto del registrado

Si el `"si"` trae `ap_materno`, **se valida y reemplaza al registrado** (antes se ignoraba si ya había uno). El
siguiente `GET` devuelve el nuevo. `nombres` y `ap_paterno` los registra el anfitrión: si ya existen, se siguen
ignorando.

## 4. `canal_confirmacion` (ya publicado)

| Campo | Regla |
|---|---|
| `canal_confirmacion` | Opcional: `"whatsapp"` o `"correo"`. Si el invitado no tiene ese dato o el valor no es válido: **400** con `canal_confirmacion`. También se acepta en `"asistencia": "no"`. |

- **Si viene:** la confirmación sale por ese canal y queda como `canal_preferido` del invitado (la última elección
  manda). Una respuesta sin el campo no cambia la preferencia.
- **Si no viene:** `canal_preferido` → canal con el que verificó el código.
- **Historial:** `RespuestaInvitado.verificado_por` (canal del código) y `RespuestaInvitado.canal_confirmacion`
  (canal por el que salió la confirmación) se guardan por separado.
- **Respaldo:** si el canal elegido falla, se intenta el otro (si el invitado tiene el dato).

Respuesta `201`:

```json
{ "success": true, "otp_vigente": false, "confirmacion": { "canal": "correo", "enviada": true } }
```

| Campo | Valor |
|---|---|
| `confirmacion.canal` | Canal **por el que salió de verdad** (con el respaldo puede ser el otro). |
| `confirmacion.enviada` | `true` si Meta, la API de WhatsApp o el correo aceptaron el envío; `false` si falló. |
| `confirmacion` | `null` si el invitado no tiene ni teléfono ni correo. |

**WhatsApp sin plantilla aprobada:** a diferencia de lo que suponía el pedido, la confirmación por WhatsApp **ya
funciona** sin plantilla de Meta: sale como mensaje de texto por la API de WhatsApp de Prime Code, con el mismo
diseño. Si eso falla y el invitado tiene correo, sale por correo y la respuesta lo dice (`"canal": "correo"`).

## 5. `canal_preferido` (ya publicado)

`"whatsapp"`, `"correo"` o `null`:

- el último `canal_confirmacion` que envió (`Invitado.canal_preferido`);
- sin preferencia guardada (respondió antes del punto 4): el `verificado_por` de su última respuesta;
- `null` si aún no responde;
- nunca un medio que llegue `null` en `contacto`: si ese dato se borró, el otro medio (o `null`).

## Mensajes de WhatsApp: diseño nuevo

Los textos son los mismos; cambian el diseño y los emojis (🌹 💫 🤍 ▫️). El nombre del invitado, el de la
quinceañera, los datos y el enlace siguen siendo dinámicos.

- **Confirmación:** Meta no admite líneas condicionales ni saltos de línea dentro de un parámetro, así que no
  puede ser una sola plantilla que oculte "Edad" y "Alergias" cuando la respuesta es "no". Son **dos plantillas
  hermanas con el mismo diseño** (`confirmacion_asistencia_xv` y `confirmacion_rechazo_xv`) y el backend elige
  según la respuesta. El texto que sale por la API de Prime Code se arma con la misma lógica.
- **Invitación:** plantilla nueva `invitacion_xv_elegante`.
- Las tres se enviaron a Meta el 30/11/2026 y están **en revisión**. Mientras no se activen, la invitación sigue
  saliendo con `invitacion_xv_oficial` y la confirmación por texto ya usa el diseño nuevo.

No cambia nada del contrato para el frontend.

## Cómo probarlo contra el backend

| Recorrido | Qué verificar |
|---|---|
| Confirmar "¡Ahí estaré!" con datos → "No podré asistir" → recargar → "¡Sí podré asistir!" | El `GET` trae `datos_registrados: true`; el `POST` con solo `{codigo, asistencia: "si"}` responde 201 y el estado queda en "confirmado". |
| Invitado que solo dijo "no" → "¡Sí podré asistir!" sin datos | 400 con `edad`: mostrar el formulario. |
| Confirmar con otro apellido materno | El `GET` siguiente trae el nuevo `ap_materno`. |
| Elegir "Correo" en el formulario | 201 con `confirmacion: {canal: "correo", enviada: true}` y el correo en la bandeja. |
| Confirmar eligiendo WhatsApp → abrir el enlace en otro navegador | El `GET` trae `canal_preferido: "whatsapp"`. |

Cubierto por los tests del backend (`api/tests.py`, `InvitacionPublicaTests` y `DisenoWhatsAppTests`).

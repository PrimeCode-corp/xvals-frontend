# Cambios que necesita el backend para la invitación pública

**Para:** backend `b-XVals` · **De:** frontend de la invitación (`xvals-frontend`) · **Fecha:** 27/11/2026

Comparé la *Referencia técnica del Backend* (corte 26/11/2026) con lo que usa la invitación. Hoy **la invitación
no puede funcionar contra el backend**:

1. **No existen los endpoints que llama** (`/api/invitacion/<codigo>/…` y `/api/respuestas/`).
2. **El `POST` de confirmación del backend siempre rechazaría el formulario.** Exige `dni`, `fecha_nacimiento` y
   `estado: "confirmado"`, pero el formulario envía `edad` y `asistencia: "si"` y no pide DNI ni fecha de nacimiento.
3. **El `GET` público entrega datos sensibles sin verificar a nadie** (DNI, teléfono completo, fecha de nacimiento,
   mensaje). La invitación está diseñada para mostrar eso **solo después de un código OTP**.

El contrato completo que espera el frontend está en [`API-DJANGO.md`](API-DJANGO.md). Este documento dice **qué
cambiar en el backend actual** para cumplirlo, reutilizando lo que ya tiene (modelo `Invitado`, `token`,
`waba_service`, `mailtrap_service`, `registrar_respuesta_invitado`).

---

## Prioridad 1: sin esto la invitación no funciona

### 1. Agregar 4 endpoints públicos

El `token` actual del invitado (22 caracteres, `secrets.token_urlsafe(16)`) sirve como `<codigo>`: no hace falta
otro campo.

| Método | Ruta | Para qué |
|---|---|---|
| `GET` | `/api/invitacion/<token>/` | Abrir la invitación (sin datos sensibles). |
| `POST` | `/api/invitacion/<token>/otp/` | Enviar el código OTP por WhatsApp o correo. |
| `POST` | `/api/invitacion/<token>/otp/verificar/` | Validar el OTP → token de permiso + datos completos. |
| `POST` | `/api/respuestas/` | Registrar la respuesta (con `Authorization: Bearer <permiso>`). |

**Enlace:** el backend puede seguir generando `{base_url}/i/<token>`. El frontend se adapta para leer ese formato,
así que no hay que tocar la plantilla de WhatsApp ni el correo.

Cuando estos endpoints existan, **`GET` y `POST /api/invitados/token/<token>/` deben retirarse** (o protegerse como
admin), porque saltan la verificación.

### 2. `GET /api/invitacion/<token>/`: solo nombres y contactos enmascarados

```json
{
  "codigo": "q2V8hX0bW4m1yZr9cT6kLA",
  "invitado": { "nombres": "María", "ap_paterno": "Pérez", "ap_materno": null },
  "contacto": { "whatsapp": "*** *** 321", "correo": "ma*******@correo.com" },
  "respuesta": { "asistencia": "si", "registrada": "2026-11-20T18:22:10Z" }
}
```

- **No** incluir DNI, teléfono ni correo completos, fecha de nacimiento, edad, alergias ni mensaje.
- `contacto.*` es `null` si el invitado no tiene ese dato. Enmascarado: correo `usuario[:2] + "*"·max(3, len-2) + @dominio`;
  celular `"*** *** " + últimos 3 dígitos` (el frontend antepone `+51`).
- `respuesta` es `null` si `estado = pendiente`. Si no: `asistencia` = `"si"` (confirmado) o `"no"` (rechazado), y
  `registrada` = `respondido_en`.
- `404` si el token no existe. `410` si la invitación venció (ver punto 8).

### 3. Separar el nombre en `Invitado`

El frontend saluda con nombres + apellido paterno y pide el apellido materno si falta. `nombre_completo` (un solo
campo) no permite eso.

| Campo nuevo | Tipo | Notas |
|---|---|---|
| `nombres` | `CharField(60)` | |
| `ap_paterno` | `CharField(40)` | |
| `ap_materno` | `CharField(40, blank=True)` | Vacío → el invitado lo escribe en el formulario y se guarda. |

`nombre_completo` puede quedar como propiedad calculada para el panel y las plantillas.

### 4. Documento de identidad cargado por el anfitrión

El formulario **ya no pide documento**: el anfitrión lo carga al registrar al invitado, y el invitado solo lo ve
tras verificar el OTP. Hoy solo existe `dni` (8 dígitos). Hace falta:

| Campo | Tipo | Notas |
|---|---|---|
| `tipo_doc` | `CharField` | Exactamente `"DNI"`, `"Carné ext."` o `"Pasaporte"`. |
| `documento` | `CharField(15)` | Reemplaza a `dni` (8 dígitos solo si `tipo_doc = "DNI"`). |

### 5. OTP: envío y verificación

Modelo nuevo `CodigoVerificacion` (`invitado`, `canal`, `hash`, `intentos`, `creado`, `expira`, `usado`). Detalle
en `API-DJANGO.md` §1 y §3–4. Resumen:

**`POST …/otp/`** con `{ "canal": "whatsapp" | "correo" }`
- 6 dígitos (`secrets.randbelow(10**6)`), guardado **hasheado**, válido 10 min. Un OTP nuevo invalida el anterior.
- `200` → `{ "reenviar_en": 30, "expira_en": 600 }`.
- `429` → `{ "reenviar_en": <segundos> }` si pasaron menos de 30 s o se superaron 5 envíos por hora. **El frontend lee
  `reenviar_en` de este cuerpo** para mostrar la cuenta regresiva.
- `400` si el canal no es válido o el invitado no tiene ese dato.
- Envío reutilizando los servicios actuales:
  - **WhatsApp:** con la plantilla de autenticación que ya tienen aprobada en Meta. `enviar_invitacion_waba` usa la
    plantilla de invitación: agregar una función que envíe la de autenticación con el OTP.
  - **Correo:** `mailtrap_service` con una plantilla corta ("Tu código es 123456").

**`POST …/otp/verificar/`** con `{ "canal": "whatsapp", "otp": "123456" }`
- `200`:
  ```json
  {
    "token": "<permiso firmado>",
    "expira_en": 1800,
    "datos": { "tipo_doc": "DNI", "documento": "45678912", "correo": "maria@correo.com", "telefono": "987654321" },
    "respuesta": { "asistencia": "si", "edad": "36", "alergias": "Vegetariana", "mensaje": "¡Felicidades!" }
  }
  ```
  - `datos.telefono`: **9 dígitos sin `+51`** (hoy se guarda en E.164: recortar al responder). `null` si no hay.
  - `respuesta`: `null` si está pendiente. Si no, `edad`, `alergias` y `mensaje` como texto, o `null`.
  - El permiso: `django.core.signing.TimestampSigner` (o JWT) con el id del invitado y el `canal`, **30 min**.
  - Marca el OTP como `usado`.
- `400` → `{ "intentos_restantes": <n> }` (**el frontend lee este campo**). `410` si el OTP venció. `429` tras 5
  intentos fallidos.

### 6. `POST /api/respuestas/`: aceptar lo que envía el formulario

Requiere `Authorization: Bearer <permiso>`. Si falta, venció o es de otra invitación → **`401`** (el frontend vuelve
a pedir el OTP al recibirlo). Todos los valores llegan como **texto**, y solo los que tienen valor.

| Envía el frontend | Equivale hoy a | Regla |
|---|---|---|
| `codigo` | `token` de la URL | Debe coincidir con el del permiso. |
| `asistencia`: `"si"` / `"no"` | `estado`: `confirmado` / `rechazado` | |
| `edad` (`"25"`) | `edad` | **Obligatoria si `"si"`**, entero 1–120. **Reemplaza a `fecha_nacimiento`**, que el formulario no pide. |
| `ap_materno` | (nuevo, punto 3) | Obligatorio si el invitado no lo tenía. Letras, tildes, ñ, espacios, `'` y `-`; 2–40. |
| `nombres`, `ap_paterno` | (nuevo, punto 3) | Solo si el invitado no los tenía; si ya los tiene, ignorar. |
| `alergias` | `restricciones_alimentarias` | Opcional, máx. **120**. |
| `mensaje` | `mensaje_para_quinceanera` | Opcional, máx. **150**. Único campo aceptado si `"no"`. |
| `consentimiento`: `"on"` / `"tutor"` | `consentimiento` (bool) | Obligatorio si `"si"`: `"on"` si edad ≥ 14, `"tutor"` si edad < 14. |
| `tutor_parentesco` | (nuevo) | Si `"tutor"`: `"Madre"`, `"Padre"` o `"Tutor legal"`. |
| `tutor_nombre` | (nuevo) | Si `"tutor"`: nombre y apellido, solo letras, máx. 80. |
| `tutor_dni` | (nuevo) | Si `"tutor"`: 8 dígitos. |

- **No** exigir `dni` ni `fecha_nacimiento`: ya no forman parte del formulario.
- Menores de 14: la Ley 29733 exige el consentimiento de madre, padre o tutor. Hoy el backend no lo registra:
  guardar los tres campos `tutor_*`.
- Guardar además `verificado_por` (el canal del permiso), `ip`, `user_agent` y la fecha, como evidencia del
  consentimiento.
- `201` al guardar (el cuerpo no se usa). `400` si falla una validación (el formato del cuerpo da igual; el frontend
  muestra un mensaje genérico).
- **Pases: la invitación confirma solo el pase del titular** (ver "Pases y acompañantes" más abajo).

### 7. Proteger los endpoints del panel

Hoy todo es `AllowAny`. `GET /api/invitados/` devuelve **todos** los invitados con DNI, teléfono y token, así que
cualquiera puede saltarse el OTP. Antes de publicar invitaciones, proteger todo salvo los 4 endpoints del punto 1 y
`/webhook/whatsapp/`.

---

## Prioridad 2: esperado, pero la invitación funciona sin esto

8. **Anular y vencer invitaciones:** agregar `activa` (bool, `True`) y `vence` (fecha-hora, sugerido: fin del día del
   evento). Anulada → `404`; vencida → `410`, en los 4 endpoints. El frontend ya muestra una pantalla distinta para cada caso.
9. **Rate limit** en el `GET` público (p. ej. 30/min por IP), para que no se puedan probar tokens al azar.
10. **Historial de respuestas:** guardar cada respuesta (no sobrescribir) y tomar la última como vigente. Responder `409`
    a un `"si"` cuando la vigente ya es `"si"`.
11. **Confirmación al invitado** por el mismo canal con el que verificó (el que va en el permiso). El frontend ya le dice
    "Te enviamos la confirmación a tu WhatsApp…".
12. **Aviso al catering** si `alergias` tiene texto: solo nombre + alergias (así lo promete la política de privacidad).

## Lo que ya sirve y no hay que cambiar

- Las rutas con barra final, JSON y fechas ISO.
- CORS: con `CORS_ALLOW_ALL_ORIGINS` o con la lista de orígenes, `django-cors-headers` ya permite la cabecera
  `Authorization`. En producción, poner el dominio de la invitación en `CORS_ALLOWED_ORIGINS`.
- El enlace `/i/<token>`: lo adapta el frontend.
- Los datos del evento (fecha, lugar, vestimenta, Yape): la invitación los tiene fijos, así que no se necesita un endpoint de `Evento`.

## Pases y acompañantes (decidido)

**La invitación pública maneja un solo pase: el del titular.** Los pases extra (acompañantes) se gestionan solo
desde el panel. El frontend no envía `pases_confirmados` ni `acompanantes`.

En `POST /api/respuestas/`:

- **`"si"`** → crea o actualiza **solo el pase 1 (titular)** con los datos del invitado.
- **`"no"`** → afecta **solo el pase 1** (borrarlo si no tiene `ingreso_en`).
- **No crear, modificar ni borrar los pases 2..N.** Ojo con `registrar_respuesta_invitado`: tal como está, si se
  omite `pases_confirmados` confirma todos los `pases_asignados` y crea pases vacíos, y al rechazar o al confirmar
  menos pases **borra** los que sobran. Usado desde la invitación, eso borraría los acompañantes cargados en el
  panel. Hace falta una variante (o un parámetro) que toque solo al titular.
- `pases_confirmados` del invitado: que lo siga calculando el panel con sus propias reglas. La invitación solo dice
  si el titular asiste.

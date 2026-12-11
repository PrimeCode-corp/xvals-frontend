# API de invitaciones · lo que debe implementar Django

La invitación (este frontend) **no lleva datos personales en el enlace**. Cada invitado recibe un enlace con un
código al azar; la página le pide a Django lo mínimo para mostrarse y, **antes de mostrar los datos sensibles o
registrar la respuesta, verifica al invitado con un código de un solo uso (OTP)** enviado por WhatsApp o correo.

```
https://invitacion.tu-dominio.com/?i=k7Qm2xP9aRt4
                                     └── código de la invitación
```

El frontend ya está listo. Mientras `VITE_API_URL` no esté definida, simula la API (`src/api.ts`):
código de invitación `tuiacE6HW_A2`, código OTP `123456`.

> Última revisión del contrato: 26/11/2026.

> **Implementado (27/11/2026):** lo que el backend construyó, y en qué se aparta de este contrato, está en
> [`RESPUESTA-BACKEND.md`](RESPUESTA-BACKEND.md). Ante cualquier diferencia vale ese documento. Las principales: el código es el `token`
> del invitado y el enlace es `/i/<token>` (el frontend acepta ambos formatos), `502` si no se pudo entregar el OTP, la
> espera de 30 s suma los dos canales, y `tipo_doc` / `documento` pueden llegar `null`.
>
> **07/12/2026:** la espera de 30 s de `otp/` pasa a ser **por canal** (429 con `motivo`, ver 3) y la verificación y
> `…/datos/` agregan `pases_extra` (ver 4 y 5.5).
>
> **28/11/2026** ([`CAMBIOS-IMPLEMENTADOS.md`](CAMBIOS-IMPLEMENTADOS.md)): `GET`, `otp/` y `otp/verificar/` piden
> `Authorization: Bearer <token de la API>` (`VITE_API_BEARER`); `POST /api/respuestas/` sigue llevando ahí el permiso
> del OTP. El OTP vence a los **5 min** (`expira_en: 300`).
>
> **Permiso de un solo uso:** `POST /api/respuestas/` responde `201` con `otp_vigente: false` cuando el permiso ya se
> usó; cambiar la respuesta pide otro código. Si llega un permiso usado o vencido: `401` con `pedir_otp: true`, el aviso
> en `advertencia` (si no viene, se usa `error`) y `contacto: { whatsapp, correo }` enmascarados. El frontend muestra el
> aviso, vuelve a la pantalla del código y, al verificar, reenvía la misma respuesta. **Nombres de campo a confirmar
> con el backend** (`advertencia`, `contacto`).

## Endpoints

| Método | Ruta | Para qué | Requiere token |
|---|---|---|---|
| `GET` | `/api/invitacion/<codigo>/` | Abrir la invitación: nombres, contactos enmascarados y si ya respondió. | No |
| `POST` | `/api/invitacion/<codigo>/otp/` | Enviar un código de verificación (OTP) por WhatsApp o correo. | No |
| `POST` | `/api/invitacion/<codigo>/otp/verificar/` | Validar el OTP: entrega el token y los datos completos. | No |
| `POST` | `/api/invitacion/<codigo>/datos/` | Completar los datos obligatorios que le faltan (ver 5.5). | **Sí** (mismo token; no lo consume) |
| `POST` | `/api/respuestas/` | Registrar la respuesta (asiste / no asiste). | **Sí** (`Authorization: Bearer <token>`) |

Todo lo demás es estático en el frontend y **no** necesita backend: datos de la quinceañera y del evento
(`src/datos.ts`), política de privacidad, mapa "Cómo llegar", QR de Yape y la descarga de la invitación como imagen.

> En los ejemplos se usan datos ficticios (`invitado@ejemplo.com`, DNI `12345678`, etc.).

## Resumen del flujo

**Primera vez (aún no responde):**

```
Abre el enlace ─► GET  /api/invitacion/<codigo>/               nombres + contactos ENMASCARADOS, respuesta: null
Llena el form  ─► (clic en "Enviar respuesta"; o "No podré asistir", que pasa por el mismo flujo)
Elige canal    ─► POST /api/invitacion/<codigo>/otp/           envía el OTP por WhatsApp o correo
Escribe el OTP ─► POST /api/invitacion/<codigo>/otp/verificar/ token + datos COMPLETOS (DNI, correo, teléfono)
Confirma       ─► POST /api/respuestas/   (Authorization: Bearer <token>)
```

**Vuelve a abrir el enlace (ya respondió):**

```
Abre el enlace ─► GET  /api/invitacion/<codigo>/               respuesta: { asistencia, registrada }
                  → se muestra "Asistencia confirmada" en lugar del formulario
"Ver mis datos"─► POST …/otp/  y  POST …/otp/verificar/        datos completos + detalle de su respuesta
"No podré asistir" (si había dicho que sí) ─► modal de confirmación → OTP (si el token venció) → POST /api/respuestas/ {asistencia:"no"}
"Editar mi respuesta" → si dijo "no": vuelve al formulario · si dijo "si": abre WhatsApp con soporte
```

Quien solo tenga el enlace ve nombres y contactos enmascarados, pero **no** el DNI, el correo ni el teléfono
completos, y **no puede responder** sin el OTP.

---

## 1. Modelos

### Invitacion

| Campo | Tipo | Notas |
|---|---|---|
| `codigo` | `CharField(max_length=16, unique=True)` | Al azar, **no adivinable** (ver 1.1). |
| `tipo_doc` | `CharField` | `"DNI"`, `"Carné ext."` o `"Pasaporte"` (exactamente así). |
| `documento` | `CharField(max_length=15)` | |
| `nombres` | `CharField(max_length=60)` | |
| `ap_paterno` | `CharField(max_length=40)` | |
| `ap_materno` | `CharField(max_length=40, blank=True, null=True)` | Si falta, el invitado lo escribe en el formulario. |
| `correo` | `EmailField(max_length=120, blank=True, null=True)` | **Al menos uno** de `correo` / `telefono` es necesario para poder verificar. |
| `telefono` | `CharField(max_length=9, blank=True, null=True)` | Celular peruano: 9 dígitos que empiezan con 9, **sin** `+51`. |
| `activa` | `BooleanField(default=True)` | `False` = código anulado (p. ej. si el enlace se filtró). |
| `vence` | `DateTimeField` | Después de esta fecha el código ya no responde (sugerido: fin del día del evento). |
| `creada` | `DateTimeField(auto_now_add=True)` | |

### CodigoVerificacion (OTP)

| Campo | Tipo | Notas |
|---|---|---|
| `invitacion` | `ForeignKey(Invitacion)` | |
| `canal` | `CharField` | `"whatsapp"` o `"correo"`. |
| `hash` | `CharField` | **Hash** del OTP (no guardes el código en texto plano). |
| `intentos` | `PositiveSmallIntegerField(default=0)` | Máximo 5. |
| `creado` | `DateTimeField(auto_now_add=True)` | |
| `expira` | `DateTimeField` | 10 minutos. |
| `usado` | `BooleanField(default=False)` | Un OTP verificado ya no sirve otra vez. |

### Respuesta

Puede haber más de una por invitación (puede cambiar de "no" a "si" y viceversa, o soporte la cambia desde el admin):
guarda cada una como historial y toma la **última** como vigente.

| Campo | Tipo | Notas |
|---|---|---|
| `invitacion` | `ForeignKey(Invitacion)` | |
| `asistencia` | `CharField` | `"si"` o `"no"`. |
| `edad` | `PositiveSmallIntegerField(null=True)` | |
| `ap_materno` | `CharField(blank=True)` | Solo si el invitado lo escribió. |
| `nombres`, `ap_paterno` | `CharField(blank=True)` | Solo si la invitación no los tenía y el invitado los escribió. |
| `alergias` | `CharField(max_length=120, blank=True)` | |
| `mensaje` | `CharField(max_length=150, blank=True)` | Mensaje para la quinceañera. |
| `consentimiento` | `CharField(blank=True)` | `"on"` (lo dio el invitado) o `"tutor"` (madre/padre/tutor). |
| `tutor_parentesco` | `CharField(blank=True)` | `"Madre"`, `"Padre"` o `"Tutor legal"`. |
| `tutor_nombre` | `CharField(max_length=80, blank=True)` | |
| `tutor_dni` | `CharField(max_length=8, blank=True)` | |
| `verificado_por` | `CharField` | Canal con el que se verificó (`"whatsapp"` / `"correo"`): evidencia de identidad. |
| `ip`, `user_agent` | | Evidencia del consentimiento. |
| `creada` | `DateTimeField(auto_now_add=True)` | Fecha y hora del consentimiento. |

### 1.1 Código de invitación

```python
import secrets

def nuevo_codigo() -> str:
    return secrets.token_urlsafe(9)   # 12 caracteres, ~72 bits de azar: imposible de adivinar
```

No uses IDs correlativos ni datos del invitado (DNI, nombre) para armar el código.

### 1.2 Enlace

```python
from urllib.parse import urlencode

URL_INVITACION = "https://invitacion.tu-dominio.com/"

def enlace(invitacion) -> str:
    return f"{URL_INVITACION}?{urlencode({'i': invitacion.codigo})}"
```

### 1.3 Enmascarado

```python
def enmascarar_correo(c: str) -> str:          # "invitado@ejemplo.com" → "in******@ejemplo.com"
    usuario, dominio = c.split("@", 1)
    return f"{usuario[:2]}{'*' * max(3, len(usuario) - 2)}@{dominio}"

def enmascarar_celular(t: str) -> str:         # "987654321" → "*** *** 321"
    return f"*** *** {t[-3:]}"
```

---

## 2. `GET /api/invitacion/<codigo>/`

Lo mínimo para mostrar la invitación. **No devuelve DNI, correo ni teléfono completos.**

**200** — código válido, activo y no vencido:

```json
{
  "codigo": "k7Qm2xP9aRt4",
  "invitado": {
    "nombres": "Nombre Invitado",
    "ap_paterno": "Apellido",
    "ap_materno": null
  },
  "contacto": {
    "whatsapp": "*** *** 321",
    "correo": "in******@ejemplo.com"
  },
  "respuesta": { "asistencia": "si", "registrada": "2026-12-01T18:30:00-05:00" },
  "canal_preferido": "whatsapp"
}
```

- `canal_preferido` (pedido en `docs/PEDIDO-BACKEND-CANAL-PREFERIDO.md`): `"whatsapp"`, `"correo"` o
  `null`; el último `canal_confirmacion` que envió. El frontend manda el código por ahí sin volver a preguntar.
- `respuesta` es `null` si aún no respondió. Si ya respondió, el frontend **no muestra el formulario**: muestra
  "Asistencia confirmada" (o "Respuesta registrada" si dijo que no) con su nombre completo, la fecha del evento,
  un botón **Ver mis datos** (pide el OTP) y **Editar mis datos** (abre WhatsApp con soporte), debajo de "Ver mis datos".
- Aquí solo va `asistencia` y la fecha: la edad, las alergias y el mensaje llegan **después del OTP** (ver 4).
- `invitado`: el frontend los muestra como dedicatoria ("Invitación para …"). Si `nombres` o `ap_paterno` vienen
  vacíos, el formulario los pide (y llegan en el `POST`, ver 5.1).
- `invitado.nombres`, `ap_paterno` y `ap_materno` pueden ser `null` (el anfitrión suele registrar solo el correo o el
  celular): el invitado los escribe en el formulario. Si ya respondió y los escribió, devuélvelos aquí para mostrar su
  nombre completo.
- `campos` (opcional): `{"ap_paterno": true|false, "ap_materno": true|false}`, lo que el anfitrión activó en el
  panel. Con `false`, ese apellido viene en `null` en `invitado`, el formulario **no lo pide ni lo envía** y Django
  tampoco lo exige ni lo guarda. Si `campos` (o la clave) no viene (backend anterior), se pide como siempre.
  El nombre que se muestra (saludo, dedicatoria, "Asistencia confirmada") omite los apellidos en `null`.
- **Correo y celular: no se piden al invitado.** Son datos de contacto que registra el anfitrión en el panel. El
  formulario público (confirmación y `/datos`) no los muestra ni los envía, vengan como vengan en la configuración:
  el frontend descarta `"correo"` y `"telefono"` de `datos_faltantes`, `datos_faltantes_si_asiste` y
  `datos_opcionales`, y no depende de que esas claves existan. Django no debe exigirlos en los endpoints públicos (los
  ignora si llegan) ni bloquear una invitación por ellos: el invitado no tendría cómo completarlos.
- `datos_faltantes` (opcional): lista con `"nombres"`, `"dni"`, `"ap_paterno"` y/o `"ap_materno"`, los datos
  obligatorios que el invitado aún no tiene ("Obligatorio" en Ajustes; nombres y apellido paterno, siempre). "Obligatorio"
  rige solo este formulario público, no el registro en el panel. `[]` o ausente: no falta nada.
  También viene en la respuesta de `otp/verificar/`. La página `/i/<codigo>/datos` los completa sin responder (ver
  5.5). El formulario de confirmación pide los de `datos_faltantes_si_asiste` (abajo).
  **A quien respondió que no asistirá no se le exige nada:** mientras su respuesta vigente es `"no"`, viene `[]`
  (también tras el OTP) y `/datos/` no le pide nada: 200 sin 400 (sin datos, `completados: []` y `datos_faltantes: []`; si envía datos válidos de campos
  vacíos los guarda y salen en `completados`; uno inválido o de un campo ya lleno se ignora). Si luego confirma `"si"` con
  formulario, Django vuelve a exigir los faltantes (400 con `errores.<campo>`).
- `datos_faltantes_si_asiste` (lista, siempre presente, nunca `null`): los obligatorios vacíos reales, aunque la
  respuesta vigente sea `"no"`; para quien no respondió "no" es igual a `datos_faltantes`. También viene tras el OTP y
  en `/datos/` (no en `/api/respuestas/`, que responde `{success, otp_vigente, confirmacion, respuesta}`). Es exactamente
  lo que exige el `"si"` con formulario (400 en la clave, sin consumir el permiso), y el formulario del "sí" (también
  el de "no" → "¡Sí podré asistir!") pide estos campos como obligatorios. La página
  `/datos` sigue usando `datos_faltantes`. Si no viene (backend anterior), el formulario usa `datos_faltantes` y, como
  respaldo, agrega los campos que lleguen en un 400 con `errores.<campo>`.
- `campos.alergias` / `campos.mensaje` y `campos_obligatorios: {"alergias", "mensaje"}` (configurables en el panel;
  por defecto activos y opcionales; si no vienen, igual). Un campo inactivo no se muestra ni se envía (salvo que un 400
  del `"si"` lo exija vacío: el anfitrión lo activó con la página abierta y el formulario lo muestra como obligatorio; tampoco el
  mensaje del "no podré asistir") y no sale en la tarjeta de "Asistencia confirmada"; tras el OTP,
  `respuesta.alergias|mensaje` vienen en `null` si está inactivo (`datos_completos` no repite `campos`). Uno activo y
  obligatorio se marca con `*` y se valida en el cliente; en el `"si"` con formulario Django responde 400 sin consumir
  el permiso, **un error a la vez** (primero alergias): `{"error": "Revisa los datos del formulario.", "errores":
  {"alergias": ["Indica tus alergias o restricciones alimentarias (si no tienes, escribe «Ninguna»)."]}}` o
  `{"errores": {"mensaje": ["Escribe unas palabras para la quinceañera."]}}`. El "si" que reutiliza la confirmación
  anterior y el "no" no los exigen. El formulario cerrado mide lo mismo que abierto con cualquier combinación de campos (lleva
  una copia invisible de sus campos abiertos), así no salta ni deja hueco al abrirse.
- `datos_opcionales` (lista; opcional, `[]` si no viene; también en `datos_completos`): campos activos en Ajustes,
  no obligatorios y vacíos, de `"ap_materno"`, `"dni"`. El formulario del "sí" los muestra
  con «(opcional)» y los envía solo si se llenan; Django los acepta sin exigirlos (uno escrito e inválido: 400 en su
  clave). **No hay modos de registro**: el formulario pide lo que está vacío, `datos_faltantes_si_asiste` como
  obligatorio y `datos_opcionales` como opcional (nombres y apellido paterno, si faltan, siempre obligatorios). Sin
  nombre, la invitación usa un genérico ("Con cariño para ti", "Querido(a) invitado(a)") hasta que lo escribe.
  `modo_formulario` puede seguir llegando (siempre `true`, por compatibilidad), pero el frontend ya no lo lee.
  La página `/datos` exige los obligatorios (`datos_faltantes`) y, en el mismo formulario, acepta los opcionales
  (ver 5.5).
- `bloqueada` / `motivo_bloqueo` (`"datos_incompletos"` o `null`; opcionales: si no vienen, no está bloqueada):
  invitado con el aviso "Faltan datos" en el panel. No todo invitado con `datos_faltantes` está bloqueado: el
  frontend se guía solo por `bloqueada`. Con `true`, la invitación y `/confirmar` muestran en su lugar el aviso
  **"Tu invitación aún no está lista"** / "Estamos terminando de preparar tus datos. Vuelve a intentarlo más tarde o
  escríbenos." con el botón de soporte (sin enlace a `/datos`: lo envía el anfitrión con "Pedir datos faltantes"), sin
  cargar la escena ni la música. `/i/<codigo>/datos` sí abre: el OTP y `POST …/datos/` funcionan bloqueada, y ambas
  respuestas traen `bloqueada`; con `false` la invitación vuelve a abrir. `POST /api/respuestas/` de un invitado
  bloqueado responde **409** `{"motivo": "datos_incompletos", "error", "datos_faltantes"}` sin consumir el permiso: el
  frontend pasa al mismo aviso.
- `fecha_limite_respuesta` / `respuestas_cerradas` (opcionales: si no vienen, no hay límite): fecha límite para
  responder, **una para todo el evento**, configurable en el panel. `fecha_limite_respuesta` es `null` o ISO 8601 con
  el desfase de la zona del evento (`"2026-12-20T18:00:00-05:00"`); `respuestas_cerradas` (bool) lo calcula el
  servidor. Ver **5.6**. El GET sigue respondiendo **200** después de la fecha (el 410 es solo el del enlace vencido).
- `contacto.whatsapp` / `contacto.correo` van **enmascarados** (ver 1.3) y son `null` si la invitación no tiene
  ese dato. El frontend solo ofrece los canales que no sean `null` (si hay uno solo, lo preselecciona); si ambos son
  `null`, pide escribir a soporte.

**404** — el código no existe o fue anulado. **410** — el código venció. En ambos casos el frontend muestra una
pantalla de error.

---

## 3. `POST /api/invitacion/<codigo>/otp/`

Genera un OTP de **6 dígitos** y lo envía por el canal elegido.

Cuerpo:

```json
{ "canal": "whatsapp" }
```

**200**:

```json
{ "reenviar_en": 30, "expira_en": 600 }
```

- `reenviar_en`: segundos que el frontend espera antes de permitir "Reenviar código".
- `expira_en`: segundos de validez del OTP.

**400** — canal inválido o la invitación no tiene ese dato. **404 / 410** — como en el `GET`.

**429** — se pidió otro código demasiado pronto o se superó el límite. Incluye cuánto esperar y por qué:

```json
{ "motivo": "espera_reenvio", "reenviar_en": 18, "error": "Espera antes de pedir otro código." }
```

- `motivo: "espera_reenvio"`: se pidió por el **mismo canal** hace menos de 30 s. La espera es **por canal**: pedir por
  correo justo después de WhatsApp (o al revés) devuelve 200. `reenviar_en` es la espera de ese canal; el frontend
  solo bloquea ese canal y deja pedir por el otro.
- `motivo: "limite_envios"`: se superaron los 5 envíos por hora de la invitación (sumando los dos canales).
  `reenviar_en` puede ser de minutos; el frontend bloquea **ambos** canales.
- Sin `motivo` (backend anterior): el frontend trata la espera como compartida por los dos canales.
- En el 200, `reenviar_en` es la espera del canal pedido.

**410** `{"motivo": "plazo_vencido", "error": "<texto con fecha y hora>", "fecha_limite_respuesta": "…"}` — pasó la
fecha límite y el invitado **no** tiene respuesta: no se envía código (ver 5.6). Con respuesta registrada el OTP
funciona igual que siempre (ver sus datos, completar datos).

Reglas:

- Un OTP nuevo invalida el anterior **de cualquier canal**: solo hay un código vigente, el del último envío exitoso.
- Mínimo **30 s** entre envíos **por el mismo canal** y máximo **5 envíos por hora** por invitación (sumando canales).
- Genera el OTP con `secrets.randbelow(10**6)` y guárdalo **hasheado** (p. ej. `django.contrib.auth.hashers.make_password`).
- WhatsApp: requiere la API de WhatsApp Business (Meta) con una **plantilla de autenticación** aprobada.
  Correo: cualquier proveedor SMTP / transaccional.

---

## 4. `POST /api/invitacion/<codigo>/otp/verificar/`

Cuerpo:

```json
{ "canal": "whatsapp", "otp": "123456" }
```

**200** — OTP correcto. Devuelve el **permiso** para responder y los **datos completos** para que el invitado los
revise:

```json
{
  "token": "eyJhbGciOi...",
  "expira_en": 1800,
  "datos": {
    "tipo_doc": "DNI",
    "documento": "12345678",
    "correo": "invitado@ejemplo.com",
    "telefono": "987654321"
  },
  "respuesta": null,
  "pases_extra": 2
}
```

- `pases_extra`: entero ≥ 0, los pases extra asignados al invitado. Solo llega aquí y en `…/datos/` (no en el `GET`
  sin verificar). El frontend lo muestra en la ficha "Tus datos" (después de "Edad", también si es 0) solo si confirmó
  `"si"`; si no llega (backend anterior), no muestra el renglón.

- `token`: firmado y de corta duración (sugerido: **30 min**), ligado a la invitación. Por ejemplo con
  `django.core.signing.TimestampSigner().sign(str(invitacion.pk))`, o un JWT.
- `datos.correo` / `datos.telefono` pueden ser `null` si la invitación no los tiene.
- `respuesta`: la respuesta vigente (la última), o `null` si aún no respondió:

  ```json
  "respuesta": { "asistencia": "si", "edad": "25", "alergias": "mariscos", "mensaje": "¡Felices XV!" }
  ```
- Marca el OTP como `usado`.
- Este mismo endpoint se usa para **"Ver mis datos"** cuando ya respondió: el frontend muestra `datos` y
  `respuesta` en la tarjeta (edad, DNI, correo, teléfono, alergias y mensaje). Ahí el token no se usa para nada más.
- Guarda el `canal` en el token: la confirmación posterior se envía por ese canal (ver 6).

**400** — OTP incorrecto. Incluye los intentos que quedan:

```json
{ "intentos_restantes": 3 }
```

**410** — el OTP venció (pasaron los 10 min). **429** — se agotaron los 5 intentos: hay que pedir otro código.

---

## 5. `POST /api/respuestas/`

Registra la respuesta. **Requiere** la cabecera `Authorization: Bearer <token>` del paso 4.

### 5.1 Qué envía el frontend

Solo los campos con valor. Los datos que ya tiene la invitación **no se envían**: Django los tiene por el código.
El formulario no pide documento, correo ni teléfono. Sí pregunta **por dónde recibir la confirmación**
(`canal_confirmacion`, entre los medios que tiene la invitación; pedido en `docs/PEDIDO-BACKEND-CANAL-CONFIRMACION.md`).

Campos posibles: `codigo`, `asistencia`, `edad`, `ap_materno` (si la invitación no lo tenía), `nombres` y
`ap_paterno` (solo si la invitación no los tenía), `alergias`, `mensaje`, `canal_confirmacion`, `consentimiento`,
`tutor_parentesco`, `tutor_nombre`, `tutor_dni`.

Asiste, de 14 años o más:

```json
{
  "codigo": "k7Qm2xP9aRt4",
  "asistencia": "si",
  "edad": "25",
  "ap_materno": "Sánchez",
  "alergias": "mariscos",
  "mensaje": "¡Felices XV!",
  "canal_confirmacion": "correo",
  "consentimiento": "on"
}
```

Asiste, menor de 14 años (autoriza su madre, padre o tutor):

```json
{
  "codigo": "k7Qm2xP9aRt4",
  "asistencia": "si",
  "edad": "12",
  "ap_materno": "Sánchez",
  "consentimiento": "tutor",
  "tutor_parentesco": "Madre",
  "tutor_nombre": "Nombre Apellido Apellido",
  "tutor_dni": "87654321"
}
```

No asistirá (también pasa por el OTP):

```json
{
  "codigo": "k7Qm2xP9aRt4",
  "asistencia": "no",
  "mensaje": "¡Te deseo lo mejor!"
}
```

> Todos los valores llegan como **texto** (por ejemplo `"edad": "25"`); conviértelos al validar.

### 5.2 Validaciones (repetirlas en Django: nunca confiar solo en el frontend)

| Campo | Regla |
|---|---|
| `Authorization` | Token válido, no vencido y de **la misma invitación** que `codigo` (si no: **401**). |
| `codigo` | Debe existir, estar activo y no vencido (si no: 404/410). |
| `asistencia` | `"si"` o `"no"`. |
| *Si `asistencia = "si"`:* | |
| `edad` | Obligatoria, entero 1–120. |
| `nombres` / `ap_paterno` | Obligatorios si la invitación no los tiene (y el apellido está activo). Solo letras (con tildes, ñ, espacios, `'`, `-`), mínimo 2 letras, máx. 60 / 40. Si la invitación ya los tiene, ignóralos. |
| `ap_materno`, `dni` | Solo si la invitación no los tiene: obligatorios si están en `datos_faltantes_si_asiste`; si están en `datos_opcionales`, se aceptan sin exigirlos (escrito e inválido: 400 en su clave). `ap_materno` como los apellidos (máx. 40); `dni` 8 dígitos. `correo` y `telefono` no se envían (Django los ignora si llegan). |
| `alergias` | Opcional, máx. 120. |
| `mensaje` | Opcional, máx. 150. |
| `canal_confirmacion` | Opcional: `"whatsapp"` o `"correo"`, y el invitado debe tener ese dato (si no: **400**). Sin él, la confirmación sale por el canal del permiso. Queda como medio preferido del invitado para toda comunicación posterior (reenvíos, avisos de cambios). |
| `consentimiento` | Obligatorio. Si `edad < 14` debe ser `"tutor"` y venir `tutor_parentesco` (`"Madre"`, `"Padre"`, `"Tutor legal"`), `tutor_nombre` (al menos nombre y apellido, solo letras) y `tutor_dni` (8 dígitos). Si `edad >= 14`, debe ser `"on"`. |
| *Si `asistencia = "no"`:* | Solo se acepta `mensaje` (opcional, máx. 150). |

### 5.3 Respuestas

| Código | Cuándo | Qué hace el frontend |
|---|---|---|
| **201** | Guardada. | Muestra la tarjeta "Asistencia confirmada" / "Respuesta registrada" con "¡Gracias por…!" y sus datos. |
| **400** | Falla alguna validación. | "No pudimos enviar tu respuesta…" y deja corregir. |
| **401** | Falta el token o venció. | Avisa y, al reintentar, vuelve a pedir el OTP. |
| **404 / 410** | Código inválido, anulado o vencido. | Igual que 400. |
| **409** | Envía `"si"` y la respuesta vigente ya es `"si"`. | Igual que 400. |
| **410** `plazo_vencido` | Pasó la fecha límite (cualquier respuesta, `"si"` o `"no"`). No guarda nada. | Pasa al estado cerrado (ver 5.6); no lo muestra como error. |

Cuerpo del **201**: `{ "success": true, "otp_vigente": false, "confirmacion": { "canal": "correo", "enviada": true },
"respuesta": { "asistencia": "si", "edad": "17", "alergias": "Ninguna", "mensaje": "¡Felicidades!" } }`.
`confirmacion` dice por dónde salió la confirmación (`null` si no se intentó): el frontend muestra "Te enviamos la
confirmación a tu …" solo con `enviada: true`. Sin ese campo, supone el medio elegido (o el del código).
`respuesta` (misma forma que la de `otp/verificar/`) es lo que quedó vigente, incluido lo que Django reutilizó de una
confirmación anterior en un `"si"` sin formulario; `alergias`/`mensaje` en `null` si están inactivos. La ficha "Tus
datos" la muestra al momento (sin ella, un "sí" reutilizado salía sin edad, alergias ni mensaje hasta volver a
verificar). El **409** "ya confirmada" (sin `motivo`) también la trae, con lo vigente. El frontend valida su forma y,
si no viene (backend anterior), usa lo que envió.

### 5.4 Cambiar la respuesta

- **De "no" a "si":** el enlace "Editar mi respuesta" lo devuelve al formulario y puede confirmar asistencia.
- **De "si" a "no":** en la tarjeta "Asistencia confirmada" hay un botón **No podré asistir** (con modal de
  confirmación y mensaje opcional).
- **Otros cambios** (edad, alergias, etc. de alguien que ya confirmó): "Editar mis datos" abre WhatsApp con
  soporte (+51 965 938 082) y soporte los cambia desde el admin.

Ambos cambios pasan por el OTP (si el token sigue vigente no se pide otro) y llegan como un nuevo `POST`, que se
guarda como la respuesta vigente. Solo responde **409** un `POST` con `asistencia: "si"` cuando la respuesta
vigente ya es `"si"`.

El enlace **no vence al responder**: sigue funcionando hasta `vence` (o hasta que se anule) para que el invitado
pueda volver a ver su confirmación.

### 5.5 Completar datos faltantes: `POST /api/invitacion/<codigo>/datos/`

El panel ("Pedir datos faltantes") envía el enlace `https://www.xvals.net/i/<codigo>/datos`. El frontend muestra
una página propia: verifica con el OTP como siempre y luego pide lo que está en `datos_faltantes` como obligatorio
y, en el mismo formulario, lo de `datos_opcionales` marcado «(opcional)» (se envía solo si se llena). Sin
obligatorios pendientes no muestra formulario ("Tus datos están completos"), aunque queden opcionales vacíos.

- Cabecera `Authorization: Bearer <token del OTP>`. El permiso **no se consume**: después sirve igual para
  `/api/respuestas/`. No cambia la respuesta del invitado (sirve para quien ya confirmó, sin 409).
- Cuerpo: `{"nombres"?, "dni"?, "ap_paterno"?, "ap_materno"?}`. Solo se usan los que están vacíos; nunca sobrescribe lo que
  registró el anfitrión. El frontend no envía `correo` ni `telefono` (Django los ignora si llegan).
- **400** si falta algún obligatorio o un dato (obligatorio u opcional) no es válido: `{"error": "...", "errores": {"dni": ["Ingresa tu DNI."]}}`.
  Un opcional que no llega no es error.
- **200**: `{"completados": ["dni"], "datos": {...}, "respuesta": {...}, "datos_faltantes": [], "datos_faltantes_si_asiste": [], "datos_opcionales": [], "pases_extra": 0}`.
- **401** con `pedir_otp` como en `/api/respuestas/`: el frontend pide otro código y reenvía lo escrito.

En `POST /api/respuestas/`, un `"si"` con formulario (con `edad`) **exige** los datos que estén en
`datos_faltantes_si_asiste` (400 con `errores.<campo>`, sin consumir el permiso; el frontend lo marca en su campo) y
acepta sin exigir los de `datos_opcionales`. El `"no"` y el `"si"` rápido los aceptan sin exigirlos.

### 5.6 Fecha límite para responder

Configurable en el panel: una sola fecha y hora para todo el evento; sin fecha, todo funciona como antes. Pasada la
fecha se cierra **toda** respuesta pública (ni `"si"` ni `"no"`); el anfitrión puede seguir registrando respuestas
manualmente desde el panel.

Contrato:

- `GET /api/invitacion/<codigo>/`, la verificación del OTP (`otp/verificar/`) y `POST …/datos/` traen `fecha_limite_respuesta`
  (`null` o ISO 8601 con el desfase del evento) y `respuestas_cerradas` (bool, calculado por el servidor). Ausentes
  (backend anterior) = sin límite; sin fecha llegan `null` y `false`. El GET responde 200 también después de la fecha.
- `POST /api/respuestas/` después de la fecha → **410** `{"motivo": "plazo_vencido", "error": "<texto con fecha y
  hora>", "fecha_limite_respuesta"}`. No guarda nada. Django valida la fecha aunque alguien llegue al formulario.
  Orden: permiso (401) → plazo (410) → formulario (400) → al guardar, otra vez el plazo antes del 409 "ya confirmada"
  (un confirmado que reenvía `"si"` pasada la hora recibe 410, no 409). Ejemplo de `error`: "El plazo para responder
  esta invitación venció el domingo 20 de diciembre de 2026 a las 6:00 p. m." (el frontend no lo muestra: arma su
  propio texto con `fecha_limite_respuesta`).
- `POST …/otp/` después de la fecha para un invitado **sin** respuesta → el mismo **410**, sin enviar código. Con
  respuesta registrada, el OTP funciona como siempre.
- `…/datos/`, `otp/verificar/` (salvo las dos claves nuevas) y `permiso/`: sin cambios. A quien el panel le limpió la
  respuesta vuelve a contar como sin responder (`respuesta: null`): pasada la fecha ve "Tu invitación expiró".

Qué muestra el frontend (la fecha se escribe en la hora del evento, tal como viene en el ISO, sin convertirla a la del
teléfono: "20 de diciembre de 2026 a las 6:00 p. m."; `src/fecha-limite.ts`):

1. **Sin respuesta y `respuestas_cerradas: true`**: en lugar de la invitación (vista completa, `/confirmar` y
   `/datos`), sin descargar la escena, el aviso **"Tu invitación expiró"** / "Tu invitación expiró el … , así que ya no
   es posible responderla. Si crees que es un error, escríbenos." con el botón de soporte (mensaje prellenado: "…dice
   que expiró el … y no pude responder").
2. **Con respuesta `"si"`**: la invitación abre como siempre con su tarjeta "Asistencia confirmada"; en lugar de "No
   podré asistir", la nota "El plazo para cambiar tu respuesta terminó el …". "Ver mis datos" y "Completar mis datos"
   siguen funcionando.
3. **Con respuesta `"no"`**: igual, sin "¡Sí podré asistir!" (misma nota). En `/datos`, sin "Confirmar asistencia".
4. **Vence con la página abierta**: manda el servidor. Un 410 `plazo_vencido` (al enviar la respuesta o al pedir el
   código) pasa al estado 1, 2 o 3 con la `fecha_limite_respuesta` del error; no se muestra como error ni como "el
   código venció" (el 410 de `otp/verificar/` sin ese `motivo` sigue siendo "El código venció"). Además, si la fecha
   llega con la página abierta (según el reloj del teléfono), el frontend vuelve a pedir el GET y aplica el
   `respuestas_cerradas` que diga el servidor; el reloj del teléfono nunca decide el cierre por sí solo.

Con `respuestas_cerradas: false` (fecha futura) no cambia nada.

---

## 6. Después de guardar (opcional pero esperado)

- Enviar la confirmación **por el mismo canal con el que se verificó el OTP** (el que va en el token):
  el frontend le muestra al invitado "Te enviamos la confirmación a tu WhatsApp +51 *** *** 321" (o a su correo enmascarado).
- Si `alergias` tiene texto, avisar al catering **solo nombre + alergias** (así lo dice la política de privacidad).

---

## 7. Configuración

### CORS

```bash
pip install django-cors-headers
```

```python
INSTALLED_APPS += ["corsheaders"]
MIDDLEWARE = ["corsheaders.middleware.CorsMiddleware", *MIDDLEWARE]
CORS_ALLOWED_ORIGINS = ["https://invitacion.tu-dominio.com", "http://localhost:5173"]
CORS_ALLOW_HEADERS = [*default_headers, "authorization"]   # from corsheaders.defaults import default_headers
```

Si usas DRF con `SessionAuthentication`, los `POST` anónimos necesitan estar exentos de CSRF (o usa solo la
autenticación por token).

### Frontend

En el `.env` del frontend:

```
VITE_API_URL=https://api.tu-dominio.com
```

Sin barra final. Vacía = API simulada.

```
VITE_DEBUG=false
```

Solo para pruebas locales (`true` habilita `&reiniciar` en el enlace para borrar la respuesta simulada, y
`&plazo=cerrado|abierto|vence|<segundos>` para simular la fecha límite de 5.6). En producción, `false` o sin definir.

---

## 8. Seguridad y privacidad

- Solo **HTTPS**.
- **Rate limit** en el `GET` (p. ej. 30/min por IP) para que no se puedan probar códigos de invitación al azar.
- OTP: 6 dígitos, 10 min, 5 intentos, 30 s entre envíos, 5 envíos por hora, guardado con hash, de un solo uso.
- Token de respuesta: corto (30 min), firmado y ligado a la invitación.
- El código de invitación no contiene datos, pero da acceso a la invitación: no lo dejes en logs públicos.
- Anula el código (`activa=False`) si un invitado avisa que su enlace se filtró, y genera uno nuevo.
- Borra o anonimiza los datos **30 días después del evento** (punto 5 de la política de privacidad).

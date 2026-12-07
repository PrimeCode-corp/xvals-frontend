# Respuesta del backend: cambios implementados

**Para:** frontend de la invitación (`xvals-frontend`) y panel (`xvals-frontend-admin`) · **De:** backend `b-XVals` · **Fecha:** 27/11/2026
**Responde a:** [`CAMBIOS-BACKEND.md`](CAMBIOS-BACKEND.md)

Implementamos **toda la Prioridad 1 y la Prioridad 2**. Los contratos de abajo son los que hay hoy en el código
(36 tests en `api/tests.py`). Cuando algo se aparta de lo que pidieron, lo marcamos con **⚠️**.

Resumen:

| # | Pedido | Estado |
|---|---|---|
| 1 | 4 endpoints públicos | ✅ |
| 2 | `GET` sin datos sensibles | ✅ |
| 3 | `nombres` / `ap_paterno` / `ap_materno` | ✅ (con migración de datos) |
| 4 | `tipo_doc` + `documento` | ✅ |
| 5 | OTP: envío y verificación | ✅ |
| 6 | `POST /api/respuestas/` | ✅ |
| 7 | Proteger el panel | ✅ (con login JWT, ver §Panel) |
| 8 | Anular / vencer | ✅ |
| 9 | Rate limit | ✅ (30/min por IP) |
| 10 | Historial + `409` | ✅ |
| 11 | Confirmación al invitado | ✅ ⚠️ por WhatsApp solo si hay plantilla |
| 12 | Aviso al catering | ✅ (si se configura el correo) |
| — | Pases: solo el titular | ✅ |

---

## Invitación pública (`xvals-frontend`)

Base: `{VITE_API_URL}` = `http://127.0.0.1:8000/api`. Todas las rutas llevan barra final. El `<codigo>` es el
`token` del invitado, el mismo que va en el enlace `/i/<token>`.

**En los 4 endpoints:**
- `404` si el token no existe o la invitación está anulada (`activa = false`).
- `410` si la invitación venció. Vence en `vence` y, si está vacío, al terminar el día del evento (hora de Lima).
- `429` si una IP supera **30 solicitudes por minuto en total entre los 4**. El cuerpo trae
  `{ "reenviar_en": <segundos>, "error": "..." }`. Un flujo normal usa unas 4 o 5, así que no debería pasar.
- Todos los errores traen `error` (texto para el usuario) y, en las validaciones, `errores` (detalle por campo).

### 1. `GET /api/invitacion/<codigo>/`

```json
{
  "codigo": "q2V8hX0bW4m1yZr9cT6kLA",
  "invitado": { "nombres": "María", "ap_paterno": "Pérez", "ap_materno": null },
  "contacto": { "whatsapp": "*** *** 321", "correo": "ma***@correo.com" },
  "respuesta": { "asistencia": "si", "registrada": "2026-11-20T18:22:10Z" }
}
```

- Un campo vacío en el invitado llega como `null` (`ap_materno: null` significa que hay que pedirlo).
- Enmascarado como pidieron. El celular trae solo `"*** *** " + últimos 3`, sin prefijo: el `+51` lo ponen ustedes.
- `respuesta` es `null` si el invitado está pendiente.

### 2. `POST /api/invitacion/<codigo>/otp/`

Cuerpo: `{ "canal": "whatsapp" | "correo" }`

| Código | Cuerpo | Cuándo |
|---|---|---|
| `200` | `{ "reenviar_en": 30, "expira_en": 600 }` | Código enviado. |
| `400` | `{ "error", "errores"? }` | Canal no válido, o el invitado no tiene ese dato. |
| `429` | `{ "motivo", "reenviar_en": <s>, "error" }` | `motivo: "espera_reenvio"`: menos de 30 s desde el último código **por ese mismo canal**. `motivo: "limite_envios"`: ya se enviaron 5 en la última hora (cualquier canal; `reenviar_en` puede ser de minutos). Si aplican los dos, gana `espera_reenvio`. |
| `502` | `{ "error" }` | ⚠️ **Nuevo:** Meta o Mailtrap no pudieron entregar el código. Sugerimos ofrecer el otro canal. |

- ⚠️ **(07/12/2026)** La espera de 30 s es **por canal**: pedir por correo justo después de WhatsApp (o al revés)
  responde `200`; un envío fallido (`502`) también cuenta para la espera de su canal. El tope de 5 por hora sigue siendo
  **por invitado, sumando los dos canales**, y bloquea ambos. En el `200`, `reenviar_en` es la espera del canal pedido.
  Pedir un código nuevo invalida el anterior **de cualquier canal** (solo vale el del último envío exitoso).
- Un `429` sin `motivo` (backend anterior): el frontend trata la espera como compartida por los dos canales.
- El código tiene 6 dígitos, se guarda hasheado y vence a los 10 min.
- WhatsApp usa la plantilla de autenticación configurada en el panel (`plantilla_otp`, por defecto
  `codigo_verificacion`): cuerpo `{{1}}` = código, más el botón "copiar código". El correo es corto: "Tu código es 123456".
- Solo en desarrollo (`DEBUG=True`): si el envío falla igual responde `200`, y el código aparece en la consola del
  backend. Así pueden probar sin WABA ni Mailtrap.

### 3. `POST /api/invitacion/<codigo>/otp/verificar/`

Cuerpo: `{ "canal": "whatsapp", "otp": "123456" }`

`200`:

```json
{
  "token": "<permiso firmado>",
  "expira_en": 1800,
  "datos": { "tipo_doc": "DNI", "documento": "45678912", "correo": "maria@correo.com", "telefono": "987654321" },
  "respuesta": { "asistencia": "si", "edad": "36", "alergias": "Vegetariana", "mensaje": "¡Felicidades!" },
  "pases_extra": 2
}
```

- `pases_extra` **(07/12/2026)**: entero ≥ 0, pases extra asignados. También llega en el `200` de `POST …/datos/`; no
  en el `GET` público ni en los `409` de `/api/respuestas/`. El frontend lo muestra en "Tus datos" solo si confirmó
  `"si"` (también 0); si no llega, no muestra el renglón.

- `datos.telefono` trae 9 dígitos sin `+51`. Un número de otro país llega en E.164 (`+1...`).
- `datos.tipo_doc` y `datos.documento` son `null` si el anfitrión no cargó el documento.
- `respuesta` es `null` si el invitado está pendiente. Si no, `edad`, `alergias` y `mensaje` llegan como texto o `null`.

| Código | Cuerpo | Cuándo |
|---|---|---|
| `400` | `{ "intentos_restantes": <n>, "error" }` | El código no coincide (n = 4, 3, 2, 1). |
| `400` | `{ "error", "errores" }` | ⚠️ Cuerpo mal formado (falta `otp` o `canal`). Este caso **no** trae `intentos_restantes`. |
| `410` | `{ "error" }` | El código venció, ya se usó, o no hay un código activo para ese canal. Hay que pedir otro. |
| `429` | `{ "intentos_restantes": 0, "error" }` | Al 5.º intento fallido. Después de eso el código queda anulado (los siguientes intentos dan `410`). |

### 4. `POST /api/respuestas/`

Cabecera: `Authorization: Bearer <token de verificar>`. Cuerpo: lo que envía el formulario, todo como texto.

| Código | Cuerpo | Cuándo |
|---|---|---|
| `201` | `{ "success": true }` | Respuesta guardada. |
| `400` | `{ "error", "errores": { campo: [...] } }` | Falla una validación. |
| `401` | `{ "error" }` | Falta el permiso, venció (30 min), o es de otra invitación (`codigo` ≠ el del permiso). |
| `409` | `{ "error" }` | Llega `"si"` cuando la respuesta vigente ya es `"si"`. |

Reglas aplicadas, tal como las pidieron:
- No se exigen `dni` ni `fecha_nacimiento`.
- `edad` es obligatoria con `"si"`: entero de 1 a 120.
- `ap_materno` es obligatorio si el invitado no lo tenía. `nombres` y `ap_paterno` solo se guardan si faltaban;
  si ya existen, se ignoran. Se aceptan letras, tildes, ñ, espacios, `'` y `-`, de 2 a 40 caracteres (60 para `nombres`).
- `alergias` admite hasta 120 caracteres y `mensaje` hasta 150. Con `"no"`, `mensaje` es lo único que se guarda.
- `consentimiento`: `"on"` si la edad es 14 o más, `"tutor"` si es menor de 14. Con `"tutor"` se exigen
  `tutor_parentesco` (`Madre` / `Padre` / `Tutor legal`), `tutor_nombre` (nombre y apellido, hasta 80) y `tutor_dni` (8 dígitos).
- Cada respuesta se guarda en un historial y nunca se sobrescribe; la última es la vigente. Queda como evidencia:
  `verificado_por` (el canal del permiso), IP, user agent y fecha.
- **Pases:** `"si"` crea o actualiza **solo el pase 1**. `"no"` borra **solo el pase 1**, y únicamente si no se usó
  en puerta. Los pases 2..N y `pases_confirmados` no se tocan. ⚠️ Por eso `pases_confirmados` puede quedar en `0`
  con el invitado confirmado: lo maneja el panel.
- Se puede cambiar de `"si"` a `"no"` y de `"no"` a `"si"` con el mismo permiso mientras no venza.

### Confirmación y catering (puntos 11 y 12)

- Después de guardar se manda la confirmación por el canal con el que se verificó.
  - **Correo:** siempre se intenta.
  - ⚠️ **WhatsApp:** solo si en el panel hay una plantilla de confirmación aprobada (`plantilla_confirmacion`, con
    `{{1}}` = nombres). Hoy está vacía, así que **no se envía nada por WhatsApp**. Si el texto "Te enviamos la
    confirmación a tu WhatsApp…" debe ser cierto desde el día 1, hay que aprobar esa plantilla en Meta, o ustedes
    pueden suavizar el texto.
- Si la confirmación falla, la respuesta igual se guarda y devuelve `201`.
- Catering: si `alergias` tiene texto y `CATERING_CORREO` está configurado, se le envía **solo nombre + alergias**.

### Lo que se retiró

`GET` y `POST /api/invitados/token/<token>/` ya **no son públicos**: ahora son solo del panel y piden sesión.
⚠️ El landing viejo de `f-XVals` (`GuestInvitationLanding`) todavía los usa y va a dejar de funcionar cuando se active la
protección del panel. Debe reemplazarse por esta invitación.

---

## Panel (`xvals-frontend-admin`)

### Login con access token + refresh token

Todos los endpoints del panel leen `Authorization: Bearer <access_token>`. El `apiClient` de ustedes ya lo envía,
así que no hay que cambiar nada para empezar.

| Método | Ruta | Cuerpo | Respuesta |
|---|---|---|---|
| `POST` | `/api/auth/login` | `{ username, password }` | `200` con los tokens, o `401 { error }` |
| `POST` | `/api/auth/refresh` | `{ refresh_token }` | `200` con tokens nuevos, o `401 { error }` |
| `POST` | `/api/auth/logout` | con el Bearer (opcional `{ refresh_token }`) | `204` |

```json
{
  "token": "eyJhbGciOiJIUzI1NiIs...",
  "access_token": "eyJhbGciOiJIUzI1NiIs...",
  "refresh_token": "Xc0u...",
  "token_type": "Bearer",
  "expira_en": 3600,
  "refresh_expira_en": 604800,
  "user": { "id": "1", "name": "Usuario de prueba", "email": "test@xvals.local" }
}
```

- `token` es el mismo valor que `access_token`, para que `loginResponseSchema` siga validando sin cambios.
- El access token es un JWT HS256 y dura **60 min**. El refresh token dura **7 días** y **cambia en cada `refresh`**:
  guarden siempre el último, porque el anterior deja de servir.
- Después del logout, ni el access token ni el refresh token de esa sesión sirven.
- Las rutas funcionan con o sin barra final. Login y refresh comparten un límite de 10 por minuto por IP.
- **Pendiente de ustedes:** hoy el interceptor cierra la sesión con cualquier `401`. Para que no se cierre a los
  60 min, llamen a `/api/auth/refresh` al recibir el `401` y reintenten la petición; si el refresh también da `401`,
  ahí sí cierren la sesión.
- Usuario de desarrollo: `test` / `test`. Para usarlo, pongan `VITE_AUTH_MOCK=false` en su `.env`.

### Cuándo se exige la sesión

- Lo controla `PANEL_REQUIERE_AUTH` en el `.env` del backend. Si no está definido, se exige cuando `DEBUG=False`.
- En local está apagado: la API responde aunque no haya token, y un token falso como `mock-token` se ignora (no da `401`).
- Siempre públicos: los 4 endpoints de la invitación, `/api/auth/login`, `/api/auth/refresh` y `/api/webhook/whatsapp/`.
  Todo lo demás, incluido `/api/status/`, pide sesión.

### Cambios en `Invitado` (`/api/invitados/`)

| Campo | Lectura / escritura | Nota |
|---|---|---|
| `nombres`, `ap_paterno`, `ap_materno` | L / E | Reemplazan a `nombre_completo` en la base. |
| `nombre_completo` | L / E | Se mantiene por compatibilidad: al escribirlo sin `nombres`, se separa solo (con 3 o más palabras, las 2 últimas se toman como apellidos). |
| `tipo_doc` | L / E | `"DNI"`, `"Carné ext."` o `"Pasaporte"`. |
| `documento` | L / E | 8 dígitos si es DNI; si no, de 6 a 15 letras o números. |
| `dni` | L / E | Compatibilidad: equivale a `tipo_doc = "DNI"` + `documento`. |
| `activa`, `vence` | L / E | Anular o vencer el enlace. |
| `tutor_parentesco`, `tutor_nombre`, `tutor_dni` | L | Los llena la invitación. |

Configuración WABA (`/api/waba/config/`) tiene dos campos nuevos: `plantilla_otp` y `plantilla_confirmacion`.

---

## Para probar en local

```powershell
cd b-XVals; .\venv\Scripts\Activate.ps1
pip install -r requirements.txt   # PyJWT es nuevo
python manage.py migrate          # 0005 (invitación + OTP) y 0006 (sesiones del panel)
python manage.py runserver
```

- Con `DEBUG=True`, el código OTP aparece en la consola si WABA o Mailtrap no están configurados.
- El enlace de cada invitado está en `enlace_invitacion` (`/i/<token>`) de `/api/invitados/`.

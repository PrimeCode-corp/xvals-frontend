# Cambios implementados en el backend

**Proyecto:** `b-XVals` · **Fecha:** 28/11/2026 · **Base:** Railway (migraciones `0007` y `0008` aplicadas)

Complementa a [`RESPUESTA-BACKEND.md`](RESPUESTA-BACKEND.md), que tiene el contrato completo de la invitación.
Aquí está lo que cambió en esta entrega y cómo un frontend sin login consume la API.

| # | Cambio | Dónde |
|---|---|---|
| 1 | Toda la API pide `Authorization: Bearer` (AUTH TOKEN + SECRET TOKEN para frontends sin login) | `auth_service.py`, `authentication.py`, `permissions.py` |
| 2 | Código OTP por WhatsApp con la API de Prime Code | `waba_service.enviar_codigo_otp_waba` |
| 3 | El OTP vence a los 5 min y deja de servir apenas se usa | `settings.OTP_VALIDEZ_SEGUNDOS`, `invitacion_service.py` |
| 4 | Campos obligatorios del participante | `InvitadoSerializer` + formulario del panel |
| 5 | Tabla `tutor` (1 a 1 con `invitado`) | `models.Tutor`, migración `0007` |

---

## 1. Bearer en toda la API

Ningún endpoint responde sin `Authorization: Bearer <token>`, salvo los que entregan tokens, el healthcheck y el
webhook de Meta.

### Dos formas de obtener el Bearer

| Quién | Cómo | Endpoint | Dura |
|---|---|---|---|
| Usuario del panel | usuario + contraseña | `POST /api/auth/login` | 60 min (+ refresh de 7 días) |
| Frontend o sistema **sin login** | AUTH TOKEN + SECRET TOKEN | `POST /api/auth/token` | 60 min |

### Niveles de acceso de los clientes sin login

| Acceso | Puede usar | No puede usar |
|---|---|---|
| `invitacion` | Los 4 endpoints de la invitación pública | Todo el panel (`403`) |
| `panel` | La invitación + los endpoints del panel (invitados, envíos, chat, estado) | Las credenciales de WABA y Mailtrap (`403`) |

Las credenciales (`/api/waba/config/`, `/api/waba/test/`, `/api/correo/config/`, `/api/correo/test/`) **siempre**
piden un usuario con login, porque devuelven el access token de Meta.

### Clientes creados

| Cliente | Acceso | Para |
|---|---|---|
| `invitacion` | `invitacion` | La invitación pública (`/i/<token>`) |
| `front-externo` | `panel` | El frontend aparte que no inicia sesión |

Los tokens se entregaron por separado; no se guardan en este documento. Si se pierden, se generan otros con `rotar`.

### Seguridad

- El SECRET TOKEN solo se guarda en la base como SHA-256; nadie puede volver a verlo. El hash no depende de
  `JWT_SECRET`, así que un cliente creado en local también sirve en producción.
- El Bearer es un JWT firmado con `JWT_SECRET`. Al revocar el cliente o bajarle el acceso, el cambio rige **al
  instante**, aunque el Bearer no haya vencido.
- ⚠️ Un frontend de navegador deja ver sus dos tokens a cualquiera que abra las herramientas del navegador. Con
  acceso `panel`, quien los copie puede leer y editar los invitados. Úsenlo en un frontend de confianza o detrás
  de un servidor propio. Si se filtran, rótenlos.

### Administrar clientes

```powershell
python manage.py cliente_api crear <nombre>                  # acceso "invitacion"
python manage.py cliente_api crear <nombre> --acceso panel
python manage.py cliente_api rotar <nombre>                  # SECRET TOKEN nuevo; el anterior deja de servir
python manage.py cliente_api revocar <nombre>                # sus Bearer dejan de servir al instante
python manage.py cliente_api listar
python manage.py cliente_api bearer --auth xva_… --secret xvs_… --dias 365   # Bearer de larga duración
```

### Bearer de larga duración

Para un frontend que no quiere canjear tokens cada hora, `cliente_api bearer` emite un Bearer de hasta 366 días.

- Se firma con `JWT_SECRET`: genérenlo con el `JWT_SECRET` **de producción**. Si en Railway cambian `JWT_SECRET`,
  el Bearer deja de servir y hay que generar otro.
- Sigue siendo revocable: `revocar` o bajar el acceso del cliente lo corta al instante.
- `front-externo` ya tiene uno que vence el **28/11/2027** (se entregó por separado).

---

## Guía para el frontend sin login (`front-externo`)

### Paso 1: variables de entorno del frontend

```env
VITE_API_URL=https://<dominio-del-backend>/api
VITE_API_AUTH_TOKEN=xva_…
VITE_API_SECRET_TOKEN=xvs_…
```

Además, el backend tiene que tener el dominio de este frontend en `CORS_ALLOWED_ORIGINS`.

### Paso 2: pedir el Bearer

```http
POST /api/auth/token
Content-Type: application/json

{ "auth_token": "xva_…", "secret_token": "xvs_…" }
```

```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIs...",
  "token": "eyJhbGciOiJIUzI1NiIs...",
  "token_type": "Bearer",
  "expira_en": 3600,
  "cliente": "front-externo",
  "acceso": "panel"
}
```

- `401 { "error" }`: los tokens son incorrectos o el cliente fue revocado.
- `429`: más de 10 intentos por minuto desde la misma IP.

### Paso 3: usarlo en cada petición

```http
GET /api/invitados/
Authorization: Bearer eyJhbGciOiJIUzI1NiIs...
```

Cuando una respuesta llegue con `401`, el Bearer venció: pidan otro (paso 2) y reintenten la petición una vez.

### Ejemplo con axios

```ts
import axios, { AxiosError } from 'axios'

const api = axios.create({ baseURL: import.meta.env.VITE_API_URL })
let bearer: string | null = null

async function pedirBearer() {
  const { data } = await axios.post(`${import.meta.env.VITE_API_URL}/auth/token`, {
    auth_token: import.meta.env.VITE_API_AUTH_TOKEN,
    secret_token: import.meta.env.VITE_API_SECRET_TOKEN,
  })
  bearer = data.access_token
  return bearer
}

api.interceptors.request.use(async (config) => {
  config.headers.Authorization = `Bearer ${bearer ?? (await pedirBearer())}`
  return config
})

api.interceptors.response.use(undefined, async (error: AxiosError) => {
  const config = error.config as (typeof error.config & { _reintento?: boolean }) | undefined
  if (error.response?.status === 401 && config && !config._reintento) {
    config._reintento = true
    config.headers.Authorization = `Bearer ${await pedirBearer()}`
    return api(config)
  }
  return Promise.reject(error)
})
```

### Endpoints disponibles con acceso `panel`

| Método | Ruta | Para qué |
|---|---|---|
| `GET` | `/api/status/` | Estado del sistema y métricas |
| `GET` `POST` | `/api/invitados/` | Listar (`?search=`) y registrar participantes |
| `GET` `PATCH` `DELETE` | `/api/invitados/<id>/` | Ver, editar y eliminar un participante |
| `GET` | `/api/invitados/token/<token>/` | Vista previa de la invitación de un participante |
| `POST` | `/api/invitados/<id>/enviar-waba/` | Enviar la invitación por WhatsApp |
| `POST` | `/api/invitados/enviar-masivo-waba/` | Envío masivo por WhatsApp |
| `POST` | `/api/invitados/<id>/enviar-correo/` | Enviar la invitación por correo |
| `POST` | `/api/invitados/enviar-masivo-correo/` | Envío masivo por correo |
| `GET` `POST` | `/api/invitados/<id>/mensajes/` | Chat de WhatsApp con el participante |
| `GET` | `/api/envios/` | Historial de envíos |
| `POST` | `/api/chat/` | Asistente de consultas |
| `GET` | `/api/invitacion/<token>/` y siguientes | Los endpoints de la invitación (ver `RESPUESTA-BACKEND.md`) |

### Errores de autenticación

| Código | Significa |
|---|---|
| `401` | No mandaron Bearer, o venció, o es inválido. Pidan uno nuevo. |
| `403` | El Bearer es válido pero ese endpoint no está permitido para su acceso. |

### Sin Bearer solo responden

`POST /api/auth/login`, `POST /api/auth/token`, `POST /api/auth/refresh`, `GET /api/salud/` y `/api/webhook/whatsapp/`.

---

## 2. Código OTP por WhatsApp (API de Prime Code)

Solo cambió la función que envía el código. Las invitaciones y el chat de WhatsApp siguen saliendo por Meta.

- **Petición:** `POST {WHATSAPP_API_URL}/message/sendText/{WHATSAPP_INSTANCE}`, con la cabecera `apiKey`. El
  número va sin `+` (`51901981127`) y el cuerpo en UTF-8.
- **Mensaje** (formato de `WHATSAPP-OTP.md`):

  ```
  🔐 *Código de verificación*

  Hola, tu código para ingresar a *XVals* es:

  *735581*

  ⏳ Vence en *5 minutos* (a las 23:45).

  🚫 No compartas este código con nadie. Nuestro equipo nunca te lo va a pedir.

  _Si no solicitaste este código, ignora este mensaje._
  ```

- La hora de vencimiento se muestra en hora de Lima, y el nombre de la app sale de `WHATSAPP_OTP_APP`.
- Si la API falla (número inexistente, `apiKey` incorrecta, instancia desconectada), el endpoint responde `502` y el
  código se anula.
- El código nunca se escribe en los logs.

**Variables del backend:**

```env
WHATSAPP_API_URL=https://api-whatsapp.prime-code.net
WHATSAPP_API_KEY=            # ← falta: la entrega Prime Code
WHATSAPP_INSTANCE=54aab5f1a2ce1622bf1f51d06a7193bc
WHATSAPP_OTP_APP=XVals
```

---

## 3. Vencimiento del OTP

- Si no se usa, el código vence a los **5 minutos** (`expira_en: 300`). Antes eran 10.
- Al usarse queda anulado: un segundo intento con el mismo código responde `410`.
- Pedir un código nuevo anula el anterior.
- Siguen los límites: 30 s entre envíos, 5 envíos por hora y 5 intentos fallidos.

---

## 4. Campos obligatorios del participante

Al registrar desde el panel (`POST /api/invitados/`) son obligatorios:

| Campo | Regla |
|---|---|
| `nombres` | No vacío, máx. 60 |
| `ap_paterno` | No vacío, máx. 40 |
| `dni` (o `documento`) | 8 dígitos |
| `correo` | Correo válido |
| `telefono` | Celular válido. Los 9 dígitos de Perú se completan con `+51`. |

- `ap_materno` es opcional: si falta, el invitado lo completa al confirmar.
- Al editar (`PATCH`), estos campos no se pueden dejar vacíos.
- Si falta alguno: `400 { "campo": "mensaje" }`.
- En el panel, "Nombre completo" pasó a ser tres campos: Nombres \*, Apellido paterno \* y Apellido materno.

---

## 5. Tabla `tutor`

El consentimiento y los datos del tutor salieron de `invitado` y están en una tabla propia, en relación **1 a 1**.

| Campo | Tipo | Antes en `invitado` |
|---|---|---|
| `invitado_id` | FK única | — |
| `consentimiento` | bool | `consentimiento` |
| `consentimiento_en` | fecha-hora | `consentimiento_en` |
| `dni` | 8 caracteres | `tutor_dni` |
| `nombre` | 80 caracteres | `tutor_nombre` |
| `parentesco` | `Madre` / `Padre` / `Tutor legal` | `tutor_parentesco` |

- Se crea cuando el invitado confirma. Si es mayor de 14, `dni`, `nombre` y `parentesco` quedan vacíos.
- La migración copió los datos que ya existían (1 invitado en Railway).
- En `/api/invitados/` llega como `tutor: { consentimiento, consentimiento_en, dni, nombre, parentesco }`, o `null`
  si el invitado no respondió. `consentimiento` y `consentimiento_en` también siguen arriba, por compatibilidad.
- El formulario de la invitación **no cambia**: sigue enviando `tutor_parentesco`, `tutor_nombre` y `tutor_dni`.
- El historial `respuesta_invitado` conserva sus propias columnas `tutor_*` como registro de cada respuesta.

---

## Variables nuevas o cambiadas (Railway)

| Variable | Valor |
|---|---|
| `API_REQUIERE_TOKEN` | `True`. Reemplaza a `PANEL_REQUIERE_AUTH`: borren la vieja. |
| `JWT_CLIENTE_MINUTOS` | `60` |
| `WHATSAPP_API_URL` | `https://api-whatsapp.prime-code.net` |
| `WHATSAPP_API_KEY` | **pendiente** |
| `WHATSAPP_INSTANCE` | `54aab5f1a2ce1622bf1f51d06a7193bc` |
| `WHATSAPP_OTP_APP` | `XVals` |
| `CORS_ALLOWED_ORIGINS` | Agregar el dominio del frontend aparte |

## Pruebas

52 tests del backend (`python manage.py test api`) y 59 del panel (`npx vitest run`) pasan. Se probó contra Railway:
sin Bearer da `401`; con el Bearer de `front-externo`, `/api/invitados/` da `200` y `/api/waba/config/` da `403`.

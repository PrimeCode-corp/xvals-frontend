# Pedido al backend: el invitado elige por dónde recibir su confirmación

**Para:** backend `b-XVals` · **De:** frontend de la invitación (`xvals-frontend`) · **Fecha:** 29/11/2026

**Estado:** implementado por el backend el 30/11/2026. Vea `docs/RESPUESTA-PEDIDOS-INVITACION.md`.

## Qué queremos

Hoy la confirmación se envía por el **mismo canal con el que el invitado verificó el código** (OTP). Queremos que
el invitado **elija** por dónde recibirla: en el formulario ahora hay una pregunta nueva, obligatoria:

> **¿Dónde recibes tu confirmación?** · ( WhatsApp +51 \*\*\* \*\*\* 321 ) ( Correo ma\*\*\*\*\*\*\*@correo.com )

- Solo se muestran los medios que tiene la invitación (los mismos de `contacto` en `GET /api/invitacion/<token>/`).
  Si tiene uno solo, ya viene elegido. Si no tiene ninguno, la pregunta no aparece.
- Ejemplo: alguien verifica por WhatsApp (le llega el código más rápido) pero quiere la confirmación en su correo
  para tenerla guardada.
- El medio elegido pasa a ser **el medio de contacto del invitado para todo lo que venga después**, no solo para esta
  confirmación (vea el punto 3).

El frontend **ya está listo** (envía el campo y lee la respuesta nueva). Hacen falta los cambios de abajo.

## 1. `POST /api/respuestas/`: nuevo campo `canal_confirmacion`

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

| Campo | Regla |
|---|---|
| `canal_confirmacion` | Opcional. `"whatsapp"` o `"correo"`. Si viene, el invitado debe tener ese dato; si no lo tiene o el valor no es válido: **400** con `errores.canal_confirmacion`. |

- **Si viene:** la confirmación se envía por ese canal (en vez del canal del permiso).
- **Si no viene:** se mantiene lo de hoy, por el canal con el que se verificó. Pasa con clientes viejos y con
  `"asistencia": "no"` cuando el frontend no conoce el medio del invitado (si lo conoce, ahora también lo envía).
- **"si" sin datos** (lo de `docs/PEDIDO-BACKEND-DATOS-REGISTRADOS.md`, que reutiliza los datos de la última
  confirmación): si no trae `canal_confirmacion`, reutilizar también el de esa confirmación; si no había, el del
  permiso.
- Guardar `canal_confirmacion` en el historial de la respuesta, junto a `verificado_por` (que sigue siendo el canal
  del permiso: son cosas distintas), y además como medio preferido del invitado (punto 3).

## 2. Respuesta `201`: informar por dónde salió la confirmación

```json
{
  "success": true,
  "otp_vigente": false,
  "confirmacion": { "canal": "correo", "enviada": true }
}
```

| Campo | Valor |
|---|---|
| `confirmacion.canal` | El canal por el que se intentó enviar (`"whatsapp"` o `"correo"`). |
| `confirmacion.enviada` | `true` si Meta o el correo aceptaron el envío; `false` si falló o no se pudo intentar. |
| `confirmacion` | `null` si no se intentó enviar nada. |

El frontend dice **"Te enviamos la confirmación a tu correo ma\*\*\*@correo.com"** solo con `enviada: true`, y por
el canal que venga aquí. Con `false` o `null` no dice nada (la respuesta igual quedó guardada). Hoy, sin este campo,
el frontend supone que salió por el medio elegido, cosa que puede no ser cierta (vea el punto 4).

## 3. El medio elegido es el de todas las comunicaciones futuras

Lo que el invitado elige no vale solo para esta confirmación: es **por dónde quiere que le escribamos de aquí en
adelante**. Pedimos:

- **Guardarlo en el invitado**, no solo en la respuesta: por ejemplo un campo `canal_preferido`
  (`"whatsapp"` | `"correo"` | `null`) en el modelo del invitado.
  - Se actualiza cada vez que envía una respuesta con `canal_confirmacion`; la última elección manda.
  - Una respuesta sin el campo (por ejemplo `"no"`) no lo cambia.
- **Usarlo por defecto en todo envío posterior**, salvo que alguien elija otro a propósito:
  - **reenvío de la confirmación** (por ejemplo desde el panel);
  - **avisos por cambios** en su respuesta o en sus datos (corrección de un dato, cambio de "si" a "no" o al revés);
  - recordatorios, cambios del evento (hora, lugar) o cualquier otro mensaje que se agregue más adelante.
- **Si ese medio no se puede usar** (se borró el dato, no hay plantilla de WhatsApp aprobada o el envío falla),
  usar el otro si existe, y que quede registrado por cuál salió.
- **Sin `canal_preferido`** (invitados que respondieron antes de este cambio): el canal con el que verificó su última
  respuesta (`verificado_por`), como hoy.
- **Panel:** al reenviar o enviar algo a un invitado, que aparezca elegido su `canal_preferido`, con la opción de
  cambiarlo para ese envío sin cambiar su preferencia.

Los **códigos de verificación (OTP)** no cambian en el backend: cada pedido sigue diciendo su `canal`. El frontend
ahora usa por defecto el medio elegido (o el `canal_preferido` de `docs/PEDIDO-BACKEND-CANAL-PREFERIDO.md`) y solo pregunta si no lo conoce.

## 4. WhatsApp: plantilla de confirmación

Según `docs/RESPUESTA-BACKEND.md`, la confirmación por WhatsApp solo sale si en el panel hay una plantilla aprobada
(`plantilla_confirmacion`), y hoy está vacía. Si el invitado elige WhatsApp:

- **Ideal:** aprobar la plantilla en Meta para que el envío por WhatsApp funcione.
- **Mientras tanto:** si WhatsApp no se puede usar y el invitado tiene correo, enviarla por correo y responder
  `"confirmacion": { "canal": "correo", "enviada": true }`. El frontend mostrará el correo, que es lo real.
- Si tampoco tiene correo: `"confirmacion": { "canal": "whatsapp", "enviada": false }`.

## 5. Compatibilidad: confirmar antes de publicar

El frontend ya envía `canal_confirmacion`. **¿El `POST /api/respuestas/` actual ignora los campos que no conoce, o
responde 400?** Si responde 400, hay que publicar primero este cambio del backend (o avisarnos para retrasar la
publicación del frontend). Si los ignora, no hay apuro: hasta que esté, la confirmación sigue saliendo por el canal
del código.

## 6. Panel

- Mostrar en el detalle del invitado su `canal_preferido` y, en cada respuesta del historial, el canal elegido
  (`canal_confirmacion`) y si la confirmación se envió.
- Al reenviar o enviar algo, usar `canal_preferido` por defecto (punto 3).

## 7. Devolver `canal_preferido` al abrir la invitación

Pedido aparte, en `docs/PEDIDO-BACKEND-CANAL-PREFERIDO.md` (30/11/2026).

# Manual de usuario — Dominican Ride

Versión del sistema: **v0.0.1**

Este manual explica cómo usar Dominican Ride según tu papel: **cliente**, **conductor** o **administrador**.
Para instalar o publicar el sistema, consulta el [README](../README.md).

---

## 1. ¿Qué es Dominican Ride?

Es una página de reservas de transporte con un panel privado para los conductores.

- Cada conductor tiene **su propio código QR** pegado en su vehículo.
- El cliente que escanea ese QR ve **solo a ese conductor** y reserva con él.
- La reserva se guarda en el panel del conductor y además le llega por **WhatsApp**.

| Dirección | Para quién | Qué hace |
|---|---|---|
| `tudominio.com/` | Clientes | Página pública con todos los conductores activos |
| `tudominio.com/<código>` (ej. `/edwin`) | Clientes | Página de un solo conductor (la que abre el QR) |
| `tudominio.com/panel` | Conductores y administrador | Panel privado con usuario y contraseña |

---

## 2. Para el cliente

1. **Escanea el QR** del vehículo con la cámara del celular, o entra a la dirección que te dio el conductor.
2. Revisa los datos del conductor que aparece en la página.
3. Completa el formulario de reserva: nombre, teléfono, tipo de servicio, fecha y hora, lugar de recogida, destino, número de pasajeros y, si aplica, número de vuelo.
4. Pulsa **Reservar**. La reserva queda registrada y se abre WhatsApp con el mensaje listo para enviárselo al conductor.
5. El conductor te confirmará por WhatsApp.

> Si envías muchas reservas seguidas desde la misma conexión, el sistema te pedirá que esperes un rato. Es una protección contra abusos.

---

## 3. Para el conductor

### 3.1 Crear tu cuenta (primera vez)

Hay dos formas, según cómo te haya dado acceso el administrador:

- **Con invitación (recomendado):** el administrador te envía por WhatsApp un enlace de invitación.
  1. Abre el enlace (vence a los **7 días** y solo sirve **una vez**).
  2. Elige tu **código de QR** (por ejemplo `edwin`; será tu dirección `tudominio.com/edwin`).
  3. Escribe tu nombre, teléfono de WhatsApp y una **contraseña**.
- **Con contraseña temporal:** si tu cuenta se creó al instalar el sistema, el administrador te da tu usuario y una contraseña temporal.
  Entra a `/panel` y cámbiala de inmediato en **Mi cuenta**.

### 3.2 Entrar al panel

1. Abre `tudominio.com/panel`.
2. Escribe tu usuario (tu código, ej. `edwin`) y tu contraseña.
3. La sesión dura **7 días** en ese dispositivo. Usa **Salir** si el teléfono no es tuyo.

> Tras varios intentos fallidos el sistema bloquea el acceso unos minutos.

### 3.3 Secciones del panel

**Mis reservas**
- Lista de tus reservas con su estado: **pendiente**, **confirmada**, **completada** o **cancelada**.
- Filtra por estado o busca por nombre o teléfono del cliente.
- En cada reserva puedes:
  - **Confirmar**, **Completar** o **Cancelar**.
  - **Escribir por WhatsApp**: abre WhatsApp con un mensaje ya redactado según el estado (confirmación, cancelación, etc.).
  - Agregar **notas privadas** que el cliente no ve.

**Visitas**
- Cuántas personas entraron por tu QR, cuántas son nuevas y cuántas volvieron.
- Cuántas tocaron WhatsApp y cuántas terminaron haciendo una reserva.
- Dispositivo y origen de las visitas, gráfico por día y lista de las últimas visitas.
- Elige el periodo (por ejemplo, últimos 30 días) y descarga los datos en **Excel (CSV)**.

**Resumen**
- Totales de tus reservas por estado.

**Mi cuenta**
- Cambia tu contraseña. Hazlo la primera vez que entres.

---

## 4. Para el administrador

El administrador ve todo lo del conductor y además estas secciones:

**Todas las reservas**
- Reservas de todos los conductores. Puedes filtrar por conductor, estado o texto y cambiar el estado de cualquiera.

**Conductores**
- **Agregar** un conductor nuevo.
- **Editar** nombre o número de WhatsApp. El QR **no cambia** al editar el número.
- **Poner una contraseña nueva** a un conductor que la olvidó (en **Editar**, campo «Nueva contraseña», mínimo 8 caracteres).
- **Desactivar** a un conductor que sale (desmarca "Cuenta activa"): su QR deja de funcionar y sus reservas se conservan.

**Invitaciones**
- Genera un enlace de invitación de un solo uso y envíalo por WhatsApp.
- Vence a los 7 días. Puedes **anular** una invitación que aún no se haya usado.
- Solo quien tenga una invitación puede crear cuenta; nadie ajeno puede registrarse.

**Visitas (vista general)**
- Las mismas estadísticas de visitas, pero de todos los conductores, con un desglose por conductor.

### 4.1 Generar los QR para imprimir

Lo hace quien administra el servidor, desde la carpeta del proyecto:

```
npm run qr -- https://tudominio.com jael edwin ezequiel wilfredo
```

Se crea un PNG por conductor en la carpeta `qr/`. Imprímelo a mínimo **5 × 5 cm** y pruébalo con un celular antes de pegarlo.

---

## 5. Privacidad

- De quien **solo visita** no se guarda nombre, teléfono ni IP. La IP se convierte en un código irreversible que cambia cada día.
- Los robots y buscadores no se cuentan como visitas.
- De quien **reserva** sí se guardan nombre, teléfono y datos de recogida, porque los envía para reservar.

---

## 6. Preguntas frecuentes

| Problema | Solución |
|---|---|
| Olvidé mi contraseña | Pide al administrador que te ponga una nueva en **Conductores → Editar**; luego cámbiala en **Mi cuenta**. |
| Mi QR no abre mi página | Revisa con el administrador que tu cuenta esté **activa**. |
| Cambié de número de WhatsApp | El administrador lo cambia en **Conductores → Editar**. El QR sigue igual. |
| El enlace de invitación no funciona | Pudo vencer (7 días) o ya se usó. Pide uno nuevo. |
| "Demasiados intentos" | Espera unos minutos y vuelve a intentarlo. |

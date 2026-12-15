# Manual de usuario — Dominican Ride

Versión del sistema: **v0.1.0**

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
| `tudominio.com/` | Clientes | Página principal con el formulario de reserva |
| `tudominio.com/conductores` | Clientes | Tarjetas de los conductores con fotos, vehículo y botón de reservar |
| `tudominio.com/<código>` (ej. `/edwin`) | Clientes | Página de un solo conductor (la que abre el QR) |
| `tudominio.com/panel` | Conductores y administrador | Panel privado con usuario y contraseña |

---

## 2. Para el cliente

1. **Escanea el QR** del vehículo con la cámara del celular, o entra a la dirección que te dio el conductor.
2. Revisa los datos del conductor que aparece en la página.
3. Completa el formulario de reserva: nombre, teléfono, tipo de servicio, fecha y hora, lugar de recogida, destino, número de pasajeros y, si aplica, número de vuelo.
4. Pulsa **Reservar**. La reserva queda registrada y se abre WhatsApp con el mensaje listo para enviárselo al conductor.
5. El conductor te confirmará por WhatsApp.

### 2.1 Reservar desde la página «Conductores»

1. En el inicio pulsa **Conductores** (en el menú o el botón «Conoce a los conductores»).
2. Mira la foto de cada conductor y de su vehículo, sus datos y su descripción.
3. Pulsa **Reservar con …** en el conductor que prefieras. Se abre el formulario con ese conductor ya elegido.
4. Completa el formulario y pulsa **Reservar por WhatsApp**. Se abre el **WhatsApp general de Dominican Ride**
   (no el del conductor) con tu reserva lista para enviar.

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
   Si quieres volver a la página principal, usa el botón **← Inicio** de la esquina superior izquierda.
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

Esta sección controla también todo lo que se ve en la página pública **Conductores**.

- **WhatsApp general de Dominican Ride** (arriba): nombre y número que reciben las reservas hechas desde la página
  Conductores y las solicitudes de «Hazte conductor». Cámbialo y pulsa **Guardar**.
- **Agregar** un conductor nuevo. Al guardarlo se abre su ficha para subir fotos y datos del vehículo.
- **Editar** un conductor:
  - Nombre, WhatsApp y **contraseña nueva** (si la olvidó; mínimo 8 caracteres). El QR **no cambia** al editar el número.
  - **Cuenta activa**: desmárcala para pausar a un conductor; su QR deja de funcionar y sus reservas se conservan.
  - **Código QR** (debajo de «Cuenta activa»): la imagen de su QR y la dirección que abre.
    - A un conductor **nuevo** el QR se le crea solo al agregarlo.
    - A un conductor que **ya existía** y no tiene QR le aparece **Crear QR**: púlsalo y la imagen aparece al momento.
    - **Descargar QR** guarda la imagen PNG para imprimir. **Volver a crear** genera otra (por ejemplo, si cambiaste de dominio;
      si el QR apunta a otro dominio, el panel lo avisa en rojo).
  - **Página pública «Conductores»**:
    - **Mostrar en la página Conductores**: desmárcalo para ocultarlo sin desactivar su cuenta.
    - **Foto del conductor** y **foto del vehículo**: pulsa **Cambiar foto**, elige la imagen y se guarda al momento.
      **Quitar** la elimina. Se aceptan JPG, PNG y WebP; las fotos grandes se reducen solas.
    - **Marca, modelo, color, pasajeros** y **descripción corta** (máx. 300 caracteres). Pulsa **Guardar**.
  - **Eliminar conductor**: pulsa **Eliminar** en su fila de la lista (o **Eliminar conductor** al final de su ficha).
    En tu propia cuenta de administrador no aparece, porque no puedes eliminarte a ti mismo.
    1. Se abre el aviso de confirmación.
    2. Si tiene reservas **pendientes o confirmadas**, elige a qué conductor se le pasan.
    3. Pulsa **Sí, eliminar conductor**.

    El conductor desaparece del panel y de la página pública, y su QR y su acceso dejan de funcionar.
    Sus reservas completadas o canceladas y sus estadísticas se conservan. Las reservas que se pasan a otro
    conductor llevan la nota «[Reasignada de …]». No puedes eliminar tu propia cuenta.

En las reservas, el origen aparece junto a los datos: **Vía QR** o **Vía página Conductores (WhatsApp general)**.

**Invitaciones**
- Genera un enlace de invitación de un solo uso y envíalo por WhatsApp.
- Vence a los 7 días. Puedes **anular** una invitación que aún no se haya usado.
- Solo quien tenga una invitación puede crear cuenta; nadie ajeno puede registrarse.

**Visitas (vista general)**
- Las mismas estadísticas de visitas, pero de todos los conductores, con un desglose por conductor.

### 4.1 Generar los QR para imprimir

La forma más fácil es **Conductores → Editar → Descargar QR** (si no tiene, pulsa antes **Crear QR**). También se pueden generar todos de una vez
desde la carpeta del proyecto:

```
npm run qr -- https://tudominio.com jael edwin ezequiel wilfredo
```

Se crea un PNG por conductor en la carpeta `qr/`. Imprímelo a mínimo **5 × 5 cm** y pruébalo con un celular antes de pegarlo.

### 4.2 Copias de seguridad y publicación

- **Copia de seguridad**: en la carpeta del proyecto ejecuta `npm run db:respaldar`. Se crea un archivo `.sql` en
  `database/respaldos/` con todo: reservas, conductores, visitas, fotos y QR. Guárdalo fuera del servidor y no lo compartas.
- En Hostinger también puedes descargar una copia desde **hPanel → Bases de datos → phpMyAdmin → Exportar**.
- **Publicar o actualizar el sitio**: sigue [DESPLIEGUE_HOSTINGER.md](DESPLIEGUE_HOSTINGER.md). Cada cambio que llega a la
  rama `main` de GitHub se publica solo.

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
| Un conductor no sale en la página Conductores | En **Conductores → Editar** revisa que estén marcadas **Cuenta activa** y **Mostrar en la página Conductores**. |
| El QR descargado apunta a `localhost` | En Hostinger define la variable `PUBLIC_URL` con tu dominio y pulsa **Volver a crear** en el QR (ver `docs/DESPLIEGUE_HOSTINGER.md`). |
| Se borraron las fotos al actualizar la página | No debería pasar: desde la versión 0.2.0 las fotos y QR se guardan en la base de datos. Revisa que la app use la base correcta (`npm run db:verificar`). |

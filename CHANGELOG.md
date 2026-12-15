# Historial de versiones

Formato basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y [versionado semántico](https://semver.org/lang/es/).
Cada versión tiene su etiqueta de git (`v0.0.1`, `v0.0.2`, …).

## [v0.2.0] — 2026-12-15

### Cambiado
- **Base de datos: de SQLite a MySQL** (compatible con MariaDB), para publicar en **Hostinger** (plan Web) desde GitHub.
  Conexión con `mysql2` en `src/db.js`; las tablas se crean solas al arrancar a partir de `database/schema.sql`.
- Las **fotos y los QR se guardan dentro de MySQL** (tabla nueva `files`), porque Hostinger puede borrar los archivos
  del disco al redesplegar. Se siguen sirviendo en `/uploads/<nombre>`.
- Todas las fechas se guardan en UTC; los reportes de visitas usan la hora de República Dominicana (`TZ_OFFSET_HOURS`, -4).
- Los comandos `npm run db:*` trabajan con MySQL. El respaldo ahora es **un solo archivo `.sql`** (datos + fotos + QR)
  que se puede importar en phpMyAdmin.
- `better-sqlite3` pasa a dependencia opcional (solo para migrar).

### Añadido
- `npm run db:migrar`: copia los datos de la versión anterior (`data/dominican.db` y `data/uploads/`) a MySQL,
  conservando ids, contraseñas y fechas, y comprueba que las cantidades coincidan.
- Guía **`docs/DESPLIEGUE_HOSTINGER.md`** y archivo **`.env.example`** con todas las variables explicadas.
- `src/config.js`: lee `.env` en tu computadora (en Hostinger las variables vienen del panel).
- Variable `TRUST_PROXY` para el proxy o la CDN de Hostinger.

### Eliminado
- Variable `DB_PATH` y la carpeta `data/` como almacenamiento del servidor (quedan solo como origen de `db:migrar`).
- Instrucciones de Railway.

## [v0.1.0] — 2026-12-12

### Añadido
- Página pública **Conductores** (`/conductores`): foto del conductor y del vehículo, nombre completo, vehículo,
  descripción y botón «Reservar con …». Botón «Conductores» en el menú, el inicio y el pie.
- Las reservas hechas desde la página Conductores se guardan para el conductor elegido y abren el
  **WhatsApp general del administrador** (configurable en el panel).
- Botón **← Inicio** en la esquina superior izquierda del inicio de sesión del panel.
- **QR visual de cada conductor**: imagen PNG guardada que se crea sola al agregar un conductor (también al registrarse
  con invitación). Para los conductores que ya existían, botón **Crear QR**; además **Descargar QR** y **Volver a crear**,
  con aviso si el QR apunta a otro dominio.
- Botón **Eliminar** en cada fila de la lista de conductores (excepto en la cuenta propia del administrador).
- Panel → Conductores → Editar: **fotos** del conductor y del vehículo,
  datos públicos del vehículo y descripción, y opción de ocultarlo de la página pública.
- **Eliminar conductor** (archivar) con reasignación de sus reservas pendientes y confirmadas.
- Las reservas registran su origen (QR, página Conductores o web).
- Variable `PUBLIC_URL` para que los QR del panel usen el dominio real.
- Carpeta **`database/`** para desplegar la base a mano: `schema.sql` comentado, guía de despliegue en hosting y
  comandos `npm run db:crear`, `db:verificar`, `db:respaldar` y `db:restaurar`.

### Cambiado
- `src/app.js` dividido en `src/routes/` (public, auth, driver, admin) y módulos de apoyo.
- Estilos y logo de la página pública movidos a `public/css/site.css` y `public/img/logo.svg`.
- «Hazte conductor» escribe al WhatsApp general del administrador.
- Mejor contraste de botones del panel en modo oscuro.
- Las páginas, el JS y el CSS ya no se guardan 1 hora en el navegador: cada actualización se ve al recargar.

### Base de datos
- Migración automática y sin pérdida de datos: columnas nuevas en `drivers` y `reservations`, tabla `settings`.

## [v0.0.2] — 2026-12-12

### Corregido
- El botón **Iniciar sesión** no abría el panel. La causa era que el servidor no podía arrancar
  (Node desactualizado y `better-sqlite3` 11 incompatible con Node 26), y la página se abría como archivo.

### Cambiado
- `better-sqlite3` actualizado de 11.x a 13.2.0.
- Node mínimo requerido: 22 (antes 18).

### Añadido
- Aviso visible en la página cuando se abre como archivo (`file://`) en lugar de por el servidor.
- Nota en el README sobre cómo abrir la página correctamente.

## [v0.0.1] — 2026-12-12

Primera versión registrada en git.

### Añadido
- Servidor Express con base de datos SQLite (`src/`).
- Página pública de reservas por conductor y enlaces por QR (`/codigo`).
- Panel privado (`/panel`): reservas, visitas, resumen y cuenta.
- Funciones de administrador: todas las reservas, conductores e invitaciones de un solo uso.
- Estadísticas de visitas por QR con exportación CSV.
- Seguridad: bcrypt, cookie httpOnly con JWT, límites de intentos, helmet y validación de datos.
- Generador de QR (`npm run qr`).
- Documentación: README, manual de usuario y bitácora.

# Base de datos — MySQL

Dominican Ride usa **MySQL** (también funciona con **MariaDB**), la base que incluye Hostinger.
Todo vive dentro de la base: conductores, reservas, visitas, ajustes **y también las fotos y las imágenes QR**
(tabla `files`). Por eso un redespliegue de Hostinger no borra ninguna foto.

> El servidor **crea las tablas solo** al arrancar (lee `schema.sql`) y crea los conductores iniciales si la base
> está vacía. Esta carpeta sirve para hacerlo **a mano**: crear, revisar, respaldar, restaurar y migrar.

## Conexión

Los scripts y el servidor leen el archivo `.env` de la carpeta del proyecto (copia `.env.example`):

| Variable | En tu Mac | En Hostinger |
|---|---|---|
| `DB_HOST` | `127.0.0.1` | `127.0.0.1` (**no** `localhost`) |
| `DB_PORT` | `3306` | `3306` |
| `DB_NAME` | `dominican_ride` | el nombre que te da hPanel, ej. `u123456789_dominican` |
| `DB_USER` | `dominican` | ej. `u123456789_dominican` |
| `DB_PASSWORD` | la de tu usuario local | la que pusiste al crear la base en hPanel |

También se puede usar una sola variable: `DATABASE_URL=mysql://usuario:clave@127.0.0.1:3306/base`.

## Qué hay en esta carpeta

| Archivo | Para qué |
|---|---|
| `schema.sql` | Todas las tablas, comentadas. Es la **única** definición: el servidor la ejecuta al arrancar |
| `scripts/comun.js` | Utilidades compartidas (conexión, respaldo, mensajes de error) |
| `scripts/crear.js` | Crea las tablas y los conductores iniciales |
| `scripts/verificar.js` | Revisa la base sin cambiarla: tablas, filas, fotos y conductores |
| `scripts/respaldar.js` | Copia de seguridad completa en **un solo archivo `.sql`** |
| `scripts/restaurar.js` | Restaura ese `.sql` |
| `scripts/migrar-desde-sqlite.js` | Copia los datos de la versión anterior (SQLite: `data/dominican.db` + `data/uploads/`) |
| `respaldos/` | Donde se guardan los `.sql` (**no se sube a git**) |

## Comandos

Ejecútalos desde la carpeta del proyecto:

| Comando | Qué hace |
|---|---|
| `npm run db:crear` | Crea las tablas; si no hay conductores, crea los iniciales y muestra sus contraseñas **una sola vez** |
| `npm run db:verificar` | Revisa la conexión, las tablas, las cantidades y que cada foto/QR exista |
| `npm run db:respaldar` | Crea `database/respaldos/dominican_ride_<fecha>.sql` (se puede con el servidor encendido) |
| `npm run db:respaldar -- ruta/archivo.sql` | Lo guarda en otra ruta |
| `npm run db:restaurar -- <archivo.sql>` | Restaura en una base vacía |
| `npm run db:restaurar -- <archivo.sql> --forzar` | Restaura encima de una base con datos; **antes guarda un respaldo** de lo actual |
| `npm run db:migrar` | Pasa `data/dominican.db` + `data/uploads/` a MySQL (una sola vez) |
| `npm run db:migrar -- --forzar` | Igual, pero reemplaza lo que ya haya en MySQL (antes lo respalda) |

Para fijar la contraseña del administrador al crear la base: `INITIAL_ADMIN_PASSWORD="una-clave-larga" npm run db:crear`

Para usar otra base sin tocar `.env`: `DB_NAME=dominican_test npm run db:verificar`

## Llevar tus datos a Hostinger

1. En tu Mac (una sola vez): `npm run db:migrar` → `npm run db:verificar`.
2. `npm run db:respaldar` → genera `database/respaldos/dominican_ride_<fecha>.sql`.
3. En hPanel → **Bases de datos** → **phpMyAdmin** de tu base → pestaña **Importar** → elige ese archivo → **Importar**.
4. Reinicia la app en Hostinger y entra al panel con tus contraseñas de siempre.
5. Los QR guardados llevan dentro la dirección de tu Mac (`localhost`): en **Conductores → Editar**, pulsa
   **Volver a crear** en el QR de cada conductor (con `PUBLIC_URL` ya configurada).

La guía completa está en [`docs/DESPLIEGUE_HOSTINGER.md`](../docs/DESPLIEGUE_HOSTINGER.md).

## Respaldos

- Haz `npm run db:respaldar` antes de cada actualización y de vez en cuando (por ejemplo, cada semana).
  En Hostinger también puedes exportar desde phpMyAdmin (pestaña **Exportar**) o usar los respaldos de hPanel.
- El `.sql` contiene datos personales de clientes y contraseñas cifradas: guárdalo **fuera del servidor**,
  no lo compartas ni lo subas a git (`respaldos/` ya está excluida).
- Al importar un respaldo se **reemplazan** todas las tablas de Dominican Ride de esa base.

## Importante

- Si cambias las tablas, cambia `schema.sql` y, para bases que ya existen, agrega la columna nueva con
  `db.addColumns()` en `src/db.js` (así se actualizan sin perder datos).
- `better-sqlite3` queda como dependencia **opcional**, solo para `npm run db:migrar`. El servidor ya no la usa,
  y si el hosting no puede instalarla, la instalación sigue sin error.

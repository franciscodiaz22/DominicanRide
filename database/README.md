# Base de datos — despliegue manual

Dominican Ride usa **SQLite**: toda la base de datos es **un solo archivo**, `dominican.db`.
No hace falta instalar un servidor de base de datos (MySQL, PostgreSQL…). Junto al archivo vive la carpeta
`uploads/`, con las fotos de conductores y vehículos y las imágenes QR. **Siempre van juntos.**

```
<carpeta de datos>/          ← la que indica DB_PATH (en Railway: /data)
├── dominican.db             ← la base de datos
└── uploads/                 ← fotos y QR
```

> El servidor **crea y actualiza la base solo** al arrancar. Esta carpeta sirve para hacerlo **a mano**:
> preparar la base antes de subirla, revisarla, respaldarla y restaurarla.

## Qué hay en esta carpeta

| Archivo | Para qué |
|---|---|
| `schema.sql` | Todas las tablas, comentadas. Referencia o creación manual con `sqlite3` |
| `scripts/crear.js` | Crea una base nueva con las tablas y los conductores iniciales |
| `scripts/verificar.js` | Revisa una base sin cambiarla: integridad, tablas, filas y conductores |
| `scripts/respaldar.js` | Copia de seguridad de la base + `uploads/` (con el servidor encendido) |
| `scripts/restaurar.js` | Restaura un respaldo (con el servidor apagado) |
| `salida/` | Donde `crear` deja la base nueva (**no se sube a git**) |
| `respaldos/` | Donde `respaldar` guarda las copias (**no se sube a git**) |

## Comandos

Ejecútalos desde la carpeta del proyecto:

| Comando | Qué hace |
|---|---|
| `npm run db:crear` | Crea `database/salida/dominican.db` y muestra las contraseñas temporales **una sola vez** |
| `npm run db:crear -- ruta/archivo.db` | La crea en otra ruta |
| `npm run db:crear -- --forzar` | Reemplaza la que ya exista (la **borra**) |
| `npm run db:verificar` | Revisa la base que usa el servidor (`DB_PATH` o `data/dominican.db`) |
| `npm run db:verificar -- ruta/archivo.db` | Revisa otra base |
| `npm run db:respaldar` | Crea `database/respaldos/<fecha>/` con `dominican.db` y `uploads/` |
| `npm run db:restaurar -- database/respaldos/<fecha>` | Restaura en `data/` (o en la carpeta de `DB_PATH`) |
| `npm run db:restaurar -- <respaldo> /ruta/dominican.db --forzar` | Restaura encima de una base existente; la actual se guarda antes como `dominican.antes-<fecha>.db` |

Para fijar la contraseña del administrador al crear la base:

```
INITIAL_ADMIN_PASSWORD="una-clave-larga" npm run db:crear
```

## Desplegar en un hosting

### Opción A — Dejar que el servidor la cree (la más simple)

1. Define `DB_PATH` en el hosting (ej. `/data/dominican.db`) y asegúrate de que esa carpeta **sea persistente**
   (en Railway: un **Volume** montado en `/data`).
2. Arranca la app. Crea la base y muestra en los **logs** las contraseñas temporales de los conductores.

### Opción B — Preparar la base en tu computadora y subirla

1. `npm run db:crear` (o `npm run db:respaldar` si quieres subir la base que ya usas).
2. `npm run db:verificar -- database/salida/dominican.db`.
3. Sube el archivo a la carpeta de `DB_PATH` en el hosting, **con la app apagada**:
   - **VPS o servidor con SSH:** `scp database/salida/dominican.db usuario@servidor:/data/dominican.db`
     (si subes un respaldo, sube también su carpeta `uploads/`: `scp -r …/uploads usuario@servidor:/data/`).
   - **cPanel u otro hosting con administrador de archivos:** súbelo con el administrador de archivos
     a la carpeta de `DB_PATH`, **fuera** de `public_html`, para que nadie pueda descargarlo.
   - **Railway u otro hosting sin acceso a archivos:** usa la **Opción A**. Para llevar datos existentes,
     restaura el respaldo con la herramienta de línea de comandos o el acceso SSH que ofrezca el hosting.
4. Enciende la app. Si la base es de una versión anterior, el servidor le agrega las columnas nuevas sin perder datos.
5. Comprueba que entra al panel y, si mueves la app a otro dominio, pulsa **Volver a crear** en el QR de cada conductor
   (Conductores → Editar).

### Variables necesarias en el hosting

| Variable | Ejemplo | Para qué |
|---|---|---|
| `DB_PATH` | `/data/dominican.db` | Dónde está la base (su carpeta también guarda `uploads/`) |
| `JWT_SECRET` | cadena larga y aleatoria | Firma las sesiones; si cambia, todos vuelven a iniciar sesión |
| `NODE_ENV` | `production` | Cookies seguras (solo HTTPS) |
| `PUBLIC_URL` | `https://dominicanride.com` | Dominio que llevan dentro los QR |
| `INITIAL_ADMIN_PASSWORD` | (opcional) | Contraseña del administrador al crear la base |

## Respaldos

- Haz `npm run db:respaldar` antes de cada actualización y de vez en cuando (por ejemplo, cada semana).
- Guarda la carpeta del respaldo **fuera del servidor**. Contiene datos personales de clientes y contraseñas cifradas:
  no la compartas ni la subas a git (`salida/` y `respaldos/` ya están excluidas).
- Para restaurar: apaga el servidor → `npm run db:restaurar -- <carpeta> --forzar` → enciende el servidor.

## Importante

- **No copies solo `dominican.db` con el servidor encendido**: puede faltar lo último guardado (queda en `dominican.db-wal`).
  Usa `npm run db:respaldar`, que hace una copia segura en caliente.
- Si cambias las tablas en `src/db.js`, actualiza también `schema.sql`.

# Bitácora del proyecto — Dominican Ride

Registro de cada trabajo hecho en el proyecto: qué se hizo, en qué versión y dónde quedó.
Las entradas nuevas van **arriba**. El detalle de cambios por versión está en [CHANGELOG.md](../CHANGELOG.md).

---

## Mapa del proyecto: dónde está cada cosa

| Ruta | Qué contiene |
|---|---|
| `src/server.js` | Arranque del servidor y carga de conductores iniciales |
| `src/app.js` | Seguridad (helmet), middleware y montaje de rutas; sirve `/panel`, `/conductores`, `/uploads` y `/:codigo` |
| `src/routes/public.js` | API pública: `/api/drivers`, `/api/public/drivers`, `/api/public/config`, visitas y reservas |
| `src/routes/auth.js` | `/api/auth/*`: login, logout, mi cuenta, contraseña, registro con invitación |
| `src/routes/driver.js` | `/api/me/*`: reservas, resumen y visitas del conductor que inició sesión |
| `src/routes/admin.js` | `/api/admin/*`: reservas, conductores (fotos, QR, archivar), invitaciones, visitas y ajustes |
| `src/db.js` | Conexión a MySQL (pool `mysql2`), ayudas `all/get/run/tx`, creación de tablas y migraciones |
| `src/config.js` | Carga `.env` si existe (en Hostinger las variables vienen de hPanel) |
| `src/auth.js` | Sesiones (JWT en cookie), protección de rutas y de administrador |
| `src/helpers.js` | Límites por IP, conductor activo por código, middleware de administrador y `router()` para rutas async |
| `src/reservations.js` | Listar, resumir y actualizar reservas |
| `src/settings.js` | Ajustes editables (WhatsApp general del administrador) |
| `src/uploads.js` | Validación y guardado de fotos y QR en la tabla `files` de MySQL; los sirve en `/uploads/…` |
| `src/seed.js` | Conductores iniciales y contraseñas temporales del primer arranque |
| `src/visits.js` | Registro y estadísticas de visitas por QR |
| `src/validate.js` | Validación de datos y códigos reservados |
| `public/index.html` | Inicio: menú, calculadora, formulario de reserva, «Hazte conductor» |
| `public/conductores.html`, `public/js/conductores.js` | Página pública «Conductores» |
| `public/css/site.css`, `public/img/logo.svg` | Estilos y logo compartidos del sitio |
| `public/panel.html`, `panel.css`, `panel.js` | Panel privado de conductores y administrador |
| `scripts/make-qr.js` | Generador de códigos QR (`npm run qr`) |
| `database/README.md` | Guía de la base MySQL: conexión, comandos, respaldos y cómo llevar los datos a Hostinger |
| `database/schema.sql` | Esquema MySQL completo y comentado; el servidor lo ejecuta al arrancar |
| `database/scripts/` | `crear.js`, `verificar.js`, `respaldar.js`, `restaurar.js`, `migrar-desde-sqlite.js` (`npm run db:*`) y `comun.js` |
| `src/qr.js` | Genera y guarda la imagen QR de cada conductor |
| `docs/MANUAL_DE_USUARIO.md` | Manual para clientes, conductores y administrador |
| `docs/BITACORA.md` | Esta bitácora |
| `docs/PLAN_v0.1.0.md`, `docs/PLAN_v0.2.0.md` | Plan y decisiones de cada versión |
| `docs/DESPLIEGUE_HOSTINGER.md` | Publicar en Hostinger desde GitHub, paso a paso |
| `.env.example` | Todas las variables de entorno explicadas (copiar como `.env`) |
| `.env` | Datos de tu MySQL local y `JWT_SECRET` (**no se sube a git**) |
| `CHANGELOG.md` | Historial de versiones |
| `README.md` | Instalación, publicación, mantenimiento y ramas |
| `data/` | Base SQLite **anterior** a v0.2.0, solo como origen de `npm run db:migrar` (**no se sube a git**) |
| `database/respaldos/` | Respaldos `.sql` (**no se suben a git**) |
| `qr/` | PNG generados de los QR (**no se sube a git**) |

## Cómo se versiona

- Versión actual: **v0.2.0** (en `develop`; pendiente de pasar a `main`) (en `package.json` y como etiqueta de git).
- Cada versión nueva: actualizar `package.json`, añadir la sección en `CHANGELOG.md`, añadir la entrada en esta bitácora y crear la etiqueta `vX.Y.Z`.
- Los commits se hacen con la identidad de git del autor del proyecto o de sus colaboradores.
- Ramas: `main` (versiones publicadas) ← `develop` (integración) ← `feature/…` (un cambio por rama, unido con `merge --no-ff`).

---

## Entradas

### 2026-12-15 — v0.2.0 · Paso a MySQL y despliegue en Hostinger

**Pedido**
Publicar el proyecto en Hostinger a través de GitHub, con Node.js y una base de datos compatible.
Decisiones: plan **Web (Premium o Business)**, **MySQL de Hostinger**, fotos y QR **dentro de MySQL**, MySQL instalado
en el Mac para desarrollar y **migrar todos los datos** existentes. Plan en [PLAN_v0.2.0.md](PLAN_v0.2.0.md).

**Qué se hizo y dónde**
| Rama | Archivos | Contenido |
|---|---|---|
| `feature/mysql-base` | `src/db.js`, `src/config.js`, `database/schema.sql` | Pool `mysql2` en UTC, ayudas `all/get/run/tx`, `init()` que ejecuta `schema.sql`, `addColumns()` para migraciones; tabla nueva `files` |
| | `src/*.js`, `src/routes/*.js`, `scripts/make-qr.js` | Todo el acceso a datos pasó a `async/await`; `helpers.router()` envía los errores de rutas async al manejador |
| | `src/uploads.js`, `src/qr.js` | Fotos y PNG de los QR guardados en `files` y servidos en `/uploads/…` |
| | `database/scripts/*` | `crear`, `verificar`, `respaldar` (`.sql` importable en phpMyAdmin), `restaurar` y `migrar-desde-sqlite` (`npm run db:migrar`) |
| `feature/despliegue-hostinger` | `docs/DESPLIEGUE_HOSTINGER.md`, `.env.example`, `README.md`, `.gitignore` | Guía paso a paso, variables, `TRUST_PROXY`, `better-sqlite3` opcional |

**Entorno local**
- MySQL de Homebrew en el Mac, bases `dominican_ride` (la de trabajo) y `dominican_test` (pruebas), usuario `dominican`.
- `.env` (no se sube a git) con la conexión y `JWT_SECRET`.

**Verificación**
- Prueba de punta a punta con 59 comprobaciones contra MySQL: reservas, login, visitas y CSV, ajustes, crear/editar
  conductores, fotos (subir, servir, reemplazar, rechazar falsas y > 3 MB), QR automático y «Crear QR», invitaciones y registro,
  eliminar con reasignación, cambio de contraseña. **Todas correctas.**
- Migración de los datos reales: 5 conductores (incluido «frank» con sus 2 fotos), 5 visitas, 1 evento y 5 imágenes; cantidades iguales.
- Respaldo `.sql` → restauración con `db:restaurar` y con el cliente `mysql` estándar (como phpMyAdmin): fotos y QR completos.
- Instalación limpia desde un clon del repositorio, solo con variables de entorno y `NODE_ENV=production` (como Hostinger):
  crea tablas y conductores, y la sesión usa cookie `Secure`.

**Pendiente del usuario**
- Crear la base en hPanel, importar el `.sql` y crear la Web App desde GitHub (ver la guía).
- Tras publicar: **Volver a crear** el QR de cada conductor (los actuales apuntan a `localhost`).


### 2026-12-12 — v0.1.0 · Carpeta para desplegar la base de datos manualmente

**Pedido**
Una carpeta para desplegar la base de datos manualmente en un hosting.

**Qué se hizo y dónde** (rama `feature/carpeta-base-de-datos`)
| Archivo | Contenido |
|---|---|
| `database/README.md` | Qué es la base (SQLite, un archivo + `uploads/`), comandos, despliegue en hosting (VPS/SSH, cPanel, Railway), variables y respaldos |
| `database/schema.sql` | Las 6 tablas e índices, comentados; sirve con `sqlite3 dominican.db < database/schema.sql` |
| `database/scripts/crear.js` | `npm run db:crear`: base nueva con tablas y conductores iniciales, en un solo archivo listo para subir |
| `database/scripts/verificar.js` | `npm run db:verificar`: integridad, tablas, filas, conductores (estado, QR, foto) y fotos |
| `database/scripts/respaldar.js` | `npm run db:respaldar`: copia en caliente de la base + `uploads/` en `database/respaldos/<fecha>/` |
| `database/scripts/restaurar.js` | `npm run db:restaurar`: valida el respaldo, guarda la base actual como copia y restaura |
| `database/.gitignore` | Excluye `salida/` y `respaldos/` (datos personales) |
| `package.json` | Comandos `db:crear`, `db:verificar`, `db:respaldar`, `db:restaurar` |

**Verificación**
- `db:crear` crea la base con 4 conductores; sin `--forzar` no sobrescribe.
- `schema.sql` produce exactamente las mismas tablas y columnas que el servidor.
- `db:respaldar` copia base + fotos/QR; `db:restaurar` restaura, protege la base existente (pide `--forzar` y guarda copia)
  y rechaza archivos dañados o que no son bases de Dominican Ride.
- `db:verificar` sobre la base real: integridad ok, 5 conductores (incluido «frank», agregado desde el panel).

### 2026-12-12 — v0.1.0 · Corrección: QR visual y botón Eliminar

**Problema reportado**
1. El QR se mostraba como un enlace; debía ser un QR visual que se cree solo al agregar un conductor, y para los que
   ya existían, poder crearlo.
2. No se veía el botón para eliminar conductores.

**Causa**
- El QR se dibujaba al vuelo y no quedaba guardado; no había forma de «crearlo» para un conductor existente.
- El servidor dejaba que el navegador guardara `panel.js` durante 1 hora, así que tras actualizar se podía seguir viendo
  el panel viejo (sin QR ni Eliminar).
- «Eliminar» solo estaba al final de la ficha y oculto en la cuenta propia; además el panel comparaba por `id`, que no conoce,
  así que no detectaba bien la cuenta propia.

**Qué se hizo y dónde** (rama `fix/qr-visual-y-eliminar`)
| Cambio | Archivo |
|---|---|
| Nuevo módulo del QR: genera el PNG en `uploads/` y lo guarda en el conductor | `src/qr.js` |
| Columnas `qr_file` y `qr_target` en `drivers` (migración automática) | `src/db.js` |
| QR automático al agregar un conductor y al registrarse con invitación | `src/routes/admin.js` (`POST /drivers`), `src/routes/auth.js` (`/register`) |
| `POST /api/admin/drivers/:id/qr` para «Crear QR» / «Volver a crear» (sustituye a `GET …/qr.png`) | `src/routes/admin.js` |
| Bloque del QR: imagen, Crear QR, Descargar, Volver a crear y aviso de dominio | `public/panel.js` → `qrBlock()` |
| Botón «Eliminar» en cada fila de la lista; aviso explicativo en la cuenta propia | `public/panel.js` → `conductoresView()` / `edit()` |
| La cuenta propia se detecta por código (`slug`) | `public/panel.js` |
| HTML, JS y CSS con `Cache-Control: no-cache` | `src/app.js` |

**Verificación**
- Conductores existentes: sin QR → «Crear QR» → imagen visible y descargable (PNG 1000 × 1000).
- Conductor nuevo: su QR aparece creado automáticamente.
- «Eliminar» aparece en todas las filas menos en la del administrador; en su ficha se explica por qué.
- `panel.js`, `/panel` y `/conductores` responden con `Cache-Control: no-cache`.

### 2026-12-12 — v0.1.0 · Página Conductores y administración de conductores

**Pedido**
1. Botón «Conductores» en el inicio con una página aparte: foto del conductor y del vehículo, datos y opción de reservar,
   que lleve al formulario y de ahí al WhatsApp general del administrador.
2. Botón para volver a la página principal en la esquina superior izquierda del inicio de sesión.
3. En Panel → Conductores → Editar: eliminar, ver el QR actualizado debajo de «Cuenta activa», cambiar las fotos
   y editar todo lo que se ve en la página pública.

**Decisiones del usuario** (detalle en `docs/PLAN_v0.1.0.md`)
- La reserva desde «Conductores» se guarda para el conductor elegido y abre el WhatsApp general del administrador.
- El QR de cada conductor sigue enviando a su propio WhatsApp.
- Eliminar = archivar y reasignar solo las reservas activas (pendientes y confirmadas) a otro conductor.
- Datos públicos: fotos, nombre completo, vehículo y descripción (sin teléfono). Solo el administrador los edita.

**Ramas y commits**
| Rama | Commit | Qué se hizo |
|---|---|---|
| `feature/estructura-backend` | `refactor(backend): …` | `src/app.js` dividido en `src/routes/*`, `helpers.js`, `reservations.js`, `settings.js`; migraciones en `db.js`; plan en `docs/` |
| `feature/login-boton-inicio` | `feat(panel): …` | Botón «← Inicio» en login y registro (`public/panel.js` → `homeLink()`, `panel.css` → `.home-link`) |
| `feature/conductores-publicos` | `feat(conductores): …` | `public/conductores.html`, `public/js/conductores.js`, `/api/public/drivers`, `/api/public/config`, modo `?via=conductores` en `index.html`; CSS y logo extraídos |
| `feature/admin-conductores` | `feat(admin): …` | `src/uploads.js`; en `src/routes/admin.js` fotos, QR, archivar y ajustes; en `public/panel.js` el editor ampliado (`conductoresView`) |

**Dónde quedó cada cosa**
| Función | Servidor | Pantalla |
|---|---|---|
| Página Conductores | `GET /api/public/drivers` (`src/routes/public.js`) | `public/conductores.html` + `public/js/conductores.js` |
| Reserva → WhatsApp del admin | `GET /api/public/config`; `source` en `POST /api/reservations` | `public/index.html` (variables `VIA` y `ADMIN`) |
| WhatsApp general | `GET/PATCH /api/admin/settings` (`src/settings.js`) | Panel → Conductores (`settingsCard()`) |
| QR del conductor | `GET /api/admin/drivers/:id/qr.png` | Panel → Editar (`qrBlock()`) |
| Fotos | `PUT/DELETE /api/admin/drivers/:id/photo/:kind` (`src/uploads.js`) | Panel → Editar (`photoBlock()`) |
| Eliminar y reasignar | `POST /api/admin/drivers/:id/archive` | Panel → Editar (`deleteBlock()`) |
| Datos públicos | `PATCH /api/admin/drivers/:id` | Panel → Editar (sección «Página pública») |

**Base de datos** (migración automática, sin pérdida)
- `drivers`: `photo`, `car_photo`, `vehicle_make`, `vehicle_model`, `vehicle_color`, `vehicle_seats`, `bio`, `show_public`, `archived_at`.
- `reservations`: `source` (`qr`, `conductores`, `web`).
- Tabla nueva `settings` (`admin_whatsapp`, `admin_name`).

**Verificación**
- Todas las rutas anteriores siguen respondiendo igual (prueba con copia de la base de datos).
- Fotos: JPG y PNG aceptados; archivo falso y tipo no permitido rechazados.
- Eliminar: sin reasignar → error; reasignar a sí mismo → error; eliminarse a sí mismo → error; con reasignación → la reserva
  pasa al otro conductor con la nota «[Reasignada de …]», su `/codigo` da 404, desaparece del panel y de la web, y no puede entrar.
- Capturas revisadas: inicio, página Conductores, formulario vía Conductores (WhatsApp del admin), login con «← Inicio»,
  lista y editor de conductores.

**Pendientes / notas**
- Al publicar, definir `PUBLIC_URL` para que el QR del panel use el dominio real.
- En Railway las fotos se guardan en `/data/uploads` (dentro del volumen).
- No hay opción de «restaurar» un conductor eliminado; si se necesita, se puede añadir.

### 2026-12-12 — v0.0.2 · Arreglo del botón «Iniciar sesión»

**Problema reportado**
Al hacer clic en **Iniciar sesión** no se abría el panel con el login.

**Causa**
1. El servidor no podía arrancar: Homebrew había actualizado `simdjson` y el Node instalado (26.13) quedó roto.
2. Al actualizar Node, `better-sqlite3` 11 no compilaba en Node 26.
3. Sin servidor, la página se abría como archivo (`file://`) y el enlace `/panel` apuntaba a `file:///panel`, que no existe.

**Qué se hizo y dónde**
| Cambio | Archivo |
|---|---|
| Node actualizado a 26.15.0 con `brew upgrade node` | (sistema, fuera del repo) |
| `better-sqlite3` de 11.x a 13.2.0 | `package.json`, `package-lock.json` |
| Node mínimo `>=22` en `engines` | `package.json` |
| Versión 0.0.2 | `package.json`, `package-lock.json` |
| Aviso rojo cuando la página se abre como archivo | `public/index.html` (script al inicio de `<body>`) |
| Nota «no abrir con doble clic» y requisito de Node 22 | `README.md` |
| Entrada de versión | `CHANGELOG.md` |

**Verificación**
Servidor de prueba con base de datos temporal: `/`, `/panel`, `/panel.css`, `/panel.js`, `/edwin` y `/api/drivers` responden 200;
login de administrador correcto, `/api/auth/me` devuelve la sesión y `/api/admin/reservations` responde 200.

**Cómo usarlo ahora**
En la carpeta del proyecto: `JWT_SECRET=cualquier-cosa-larga npm start` y abrir `http://localhost:3000`.

### 2026-12-12 — v0.0.1 · Primer registro en git

**Qué se hizo**
1. Se creó `.gitignore` para no subir `node_modules/`, la base de datos (`data/`, `*.db`), los QR generados (`qr/`), archivos `.env` ni `.DS_Store`.
2. La versión de `package.json` y `package-lock.json` pasó de `1.0.0` a `0.0.1`.
3. Se creó `CHANGELOG.md` con la versión v0.0.1.
4. Se creó `docs/MANUAL_DE_USUARIO.md`.
5. Se creó esta bitácora (`docs/BITACORA.md`).
6. Se hicieron los commits por partes (configuración, backend, frontend, scripts y documentación) y se creó la etiqueta `v0.0.1`.

**Commits de esta versión**
| Commit | Contenido |
|---|---|
| `chore: configuración inicial del proyecto` | `package.json`, `package-lock.json`, `.gitignore` |
| `feat(backend): servidor, base de datos, autenticación y visitas` | `src/` |
| `feat(frontend): página pública de reservas y panel privado` | `public/` |
| `feat(scripts): generador de códigos QR` | `scripts/` |
| `docs: README, manual de usuario, bitácora y CHANGELOG` | `README.md`, `docs/`, `CHANGELOG.md` |

**Pendientes / notas**
- ~~No se ha hecho `git push`~~ → subido a GitHub (`origin/main` y etiqueta `v0.0.1`) el 2026-12-12.
- ~~Node falla al arrancar por `libsimdjson`~~ → resuelto en v0.0.2.
- Sugerido en el README: agregar un aviso de privacidad en la página pública.

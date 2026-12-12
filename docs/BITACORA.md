# Bitácora del proyecto — Dominican Ride

Registro de cada trabajo hecho en el proyecto: qué se hizo, en qué versión y dónde quedó.
Las entradas nuevas van **arriba**. El detalle de cambios por versión está en [CHANGELOG.md](../CHANGELOG.md).

---

## Mapa del proyecto: dónde está cada cosa

| Ruta | Qué contiene |
|---|---|
| `src/server.js` | Arranque del servidor y carga de conductores iniciales |
| `src/app.js` | Rutas web y API (reservas, login, panel, administración, visitas) |
| `src/db.js` | Conexión SQLite y creación de tablas |
| `src/auth.js` | Sesiones (JWT en cookie), protección de rutas y de administrador |
| `src/seed.js` | Conductores iniciales y contraseñas temporales del primer arranque |
| `src/visits.js` | Registro y estadísticas de visitas por QR |
| `src/validate.js` | Validación de datos de entrada |
| `public/index.html` | Página pública de reservas |
| `public/panel.html`, `panel.css`, `panel.js` | Panel privado de conductores y administrador |
| `scripts/make-qr.js` | Generador de códigos QR (`npm run qr`) |
| `docs/MANUAL_DE_USUARIO.md` | Manual para clientes, conductores y administrador |
| `docs/BITACORA.md` | Esta bitácora |
| `CHANGELOG.md` | Historial de versiones |
| `README.md` | Instalación, publicación y mantenimiento |
| `data/` | Base de datos local (**no se sube a git**) |
| `qr/` | PNG generados de los QR (**no se sube a git**) |

## Cómo se versiona

- Versión actual: **v0.0.2** (en `package.json` y como etiqueta de git).
- Cada versión nueva: actualizar `package.json`, añadir la sección en `CHANGELOG.md`, añadir la entrada en esta bitácora y crear la etiqueta `vX.Y.Z`.
- Los commits se hacen con la identidad de git del autor del proyecto o de sus colaboradores.

---

## Entradas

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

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

- Versión actual: **v0.0.1** (en `package.json` y como etiqueta de git).
- Cada versión nueva: actualizar `package.json`, añadir la sección en `CHANGELOG.md`, añadir la entrada en esta bitácora y crear la etiqueta `vX.Y.Z`.
- Los commits se hacen con la identidad de git del autor del proyecto o de sus colaboradores.

---

## Entradas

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
- No se ha hecho `git push` al remoto `origin` (GitHub); queda para cuando se decida subir.
- En la máquina de desarrollo, Node falla al arrancar por una librería de Homebrew que falta (`libsimdjson`). Se arregla con `brew reinstall node` o `brew install simdjson`.
- Sugerido en el README: agregar un aviso de privacidad en la página pública.

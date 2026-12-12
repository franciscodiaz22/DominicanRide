# Historial de versiones

Formato basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y [versionado semántico](https://semver.org/lang/es/).
Cada versión tiene su etiqueta de git (`v0.0.1`, `v0.0.2`, …).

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

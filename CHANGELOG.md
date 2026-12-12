# Historial de versiones

Formato basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y [versionado semántico](https://semver.org/lang/es/).
Cada versión tiene su etiqueta de git (`v0.0.1`, `v0.0.2`, …).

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

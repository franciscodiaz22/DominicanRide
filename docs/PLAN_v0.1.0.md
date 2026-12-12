# Plan de la versión v0.1.0 — Conductores públicos y edición desde el panel

Estado: **completado en develop** (pendiente de pasar a `main` como v0.1.0) · Fecha: 2026-12-12

## Objetivo

1. Página pública **Conductores** con foto del conductor, foto del vehículo, datos y botón de reservar.
2. Botón **← Inicio** en el login del panel (arriba a la izquierda).
3. En **Panel → Conductores → Editar** (solo administrador): eliminar (archivar) conductor, ver su QR actualizado,
   cambiar fotos y editar lo que se muestra en la página pública.

## Decisiones tomadas

| Tema | Decisión |
|---|---|
| Reserva desde «Conductores» | Se **guarda** en el panel asignada al conductor elegido **y** se abre el **WhatsApp general del administrador**. |
| Reserva desde el QR de un conductor | **Sin cambios**: sigue yendo al WhatsApp de ese conductor. |
| Eliminar conductor | Se **archiva** (no se borra). El administrador elige a qué conductor **reasignar** sus reservas **activas** (pendientes y confirmadas); las completadas y canceladas quedan en el historial del archivado. Su QR deja de funcionar y sale de la página pública. |
| Datos públicos | Fotos del conductor y del vehículo, **nombre completo**, **vehículo** (marca, modelo, color, pasajeros) y **descripción corta**. El teléfono del conductor **no** se muestra. |
| Quién edita los datos públicos | **Solo el administrador**. |
| WhatsApp general del admin | Configurable desde el panel; empieza con el número de Jael. |

## Ramas de git

```
main                     versiones publicadas (etiquetas vX.Y.Z)
└─ develop               integración y pruebas
   ├─ feature/estructura-backend     división de src/app.js en rutas + migraciones
   ├─ feature/conductores-publicos   punto 1
   ├─ feature/login-boton-inicio     punto 2
   └─ feature/admin-conductores      punto 3
```

Cada rama se integra en `develop` al terminarla. Al final, `develop` → `main` con la etiqueta **v0.1.0**.
Commits siempre con la identidad del autor o de los colaboradores.

## Estructura de archivos

```
src/
  server.js            arranque (sin cambios)
  app.js               seguridad, middleware y montaje de rutas
  helpers.js           utilidades compartidas (límites por IP, conductor activo, middleware admin)
  reservations.js      listar, resumir y actualizar reservas
  settings.js          ajustes editables (WhatsApp general del administrador)
  routes/public.js     /api/drivers, /api/public/*, visitas, reservas
  routes/auth.js       login, logout, mi cuenta, registro con invitación
  routes/driver.js     /api/me/* (lo del conductor que inició sesión)
  routes/admin.js      /api/admin/* (reservas, conductores, QR, fotos, invitaciones, visitas, ajustes)
  uploads.js           guardar/validar fotos (JPG/PNG/WebP, máx. 3 MB) en data/uploads/
  db.js                tablas + migraciones
public/
  index.html           + enlace «Conductores» en menú y pie
  conductores.html     página nueva (tarjetas)
  conductores.js       carga de conductores públicos
  css/site.css         estilos compartidos extraídos de index.html
  panel.js / .css      botón «← Inicio»; editor de conductor ampliado; ajustes (WhatsApp admin)
data/uploads/          fotos (fuera de git; en Railway dentro del volumen /data)
```

## Base de datos (migración sin pérdida de datos)

- `drivers` + columnas: `photo`, `car_photo`, `vehicle_make`, `vehicle_model`, `vehicle_color`, `vehicle_seats`,
  `bio`, `show_public` (0/1), `archived_at`.
- `reservations` + columna `source` (`qr`, `conductores`, `web`) para saber de dónde vino cada reserva.
- Tabla nueva `settings (key, value)` → `admin_whatsapp`.

## API nueva

| Método y ruta | Uso |
|---|---|
| `GET /api/public/drivers` | Conductores visibles en la página pública (sin teléfono) |
| `GET /api/admin/drivers/:id/qr.png` | QR actual del conductor (vista y descarga) |
| `PUT /api/admin/drivers/:id/photo` · `/car-photo` | Subir foto del conductor / del vehículo |
| `POST /api/admin/drivers/:id/archive` | Archivar y reasignar reservas a otro conductor |
| `GET/PATCH /api/admin/settings` | WhatsApp general del administrador |

## Seguridad

- Fotos: solo administrador; se valida el tipo real del archivo, tamaño máximo y nombre generado por el servidor.
- La página pública nunca devuelve teléfonos ni datos privados de los conductores.
- El código `conductores` queda reservado para que ningún conductor lo use como QR.

## Documentación al cerrar la versión

`CHANGELOG.md`, `docs/BITACORA.md`, `docs/MANUAL_DE_USUARIO.md` (secciones nuevas) y `README.md`.

# Plan de la versión v0.2.0 — MySQL y despliegue en Hostinger

Estado: **completado en develop** (pendiente de pasar a `main`) · Fecha: 2026-12-15

## Objetivo

Publicar Dominican Ride en **Hostinger** a través de **GitHub**, con Node.js y una base de datos que Hostinger ofrezca.

## Decisiones tomadas

| Tema | Decisión | Por qué |
|---|---|---|
| Plan de Hostinger | **Web Premium o Business** (Web App de Node.js) | Admite apps Node.js conectadas a GitHub con publicación automática en cada `push` |
| Base de datos | **MySQL de Hostinger** (compatible con MariaDB) | Es la base incluida en el plan; SQLite necesita un disco persistente que el plan Web no garantiza |
| Fotos y QR | **Dentro de MySQL** (tabla `files`) | Hostinger puede borrar los archivos escritos por la app al redesplegar |
| Desarrollo local | **MySQL instalado en el Mac** (Homebrew) | Se prueba igual que en el hosting |
| Datos existentes | **Migrar todo** (`npm run db:migrar`) | Conserva conductores, contraseñas, fotos, QR, reservas y visitas |
| Node.js | **22** | Versión estable que admite Hostinger (el proyecto exige 22 o superior) |
| Conexión | `DB_HOST=127.0.0.1` | Hostinger no acepta `localhost` para MySQL desde la app |

## Ramas de git

```
main                               versiones publicadas (etiquetas vX.Y.Z)
└─ develop                         integración y pruebas
   ├─ feature/mysql-base           backend en MySQL + scripts de database/ + migración
   ├─ feature/despliegue-hostinger guía, .env.example, ajustes de producción
   └─ docs/v0.2.0                  CHANGELOG, bitácora, manual y este plan
```

## Pasos

1. ✔ `src/db.js` con `mysql2` y `database/schema.sql` en sintaxis MySQL; todo el acceso a datos en `async/await`.
2. ✔ Fotos y QR en la tabla `files`, servidos en `/uploads/…`.
3. ✔ Scripts `db:crear`, `db:verificar`, `db:respaldar` (`.sql` para phpMyAdmin), `db:restaurar` y `db:migrar`.
4. ✔ Pruebas de punta a punta (59 comprobaciones) y migración de los datos reales.
5. ✔ Guía `docs/DESPLIEGUE_HOSTINGER.md` y `.env.example`.
6. ☐ Pasar `develop` a `main`, etiquetas `v0.1.0` y `v0.2.0`, y `push` a GitHub (con aprobación del usuario).
7. ☐ En Hostinger: crear la base, importar el `.sql`, crear la Web App, variables, dominio y SSL.
8. ☐ Volver a crear el QR de cada conductor con el dominio real.

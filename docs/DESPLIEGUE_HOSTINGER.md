# Publicar Dominican Ride en Hostinger (desde GitHub)

Guía paso a paso para un plan **Web Premium o Business** de Hostinger. La app es Node.js (Express) y la base de datos es
**MySQL de Hostinger**. Cada vez que subas cambios a la rama `main` de GitHub, Hostinger vuelve a publicar la app solo.

```
GitHub (rama main) ──push──▶ Hostinger Web App (Node 22) ──127.0.0.1──▶ MySQL de Hostinger
                                     │                                  (datos, fotos y QR)
                                     └── tudominio.com
```

## Antes de empezar

- El repositorio `franciscodiaz22/DominicanRide` en GitHub, con la versión a publicar en `main`.
- Tu dominio conectado a Hostinger (o el dominio temporal que da Hostinger para probar).
- En tu Mac: el respaldo `.sql` con tus datos (paso 2).

## 1. Crear la base de datos MySQL

1. hPanel → **Sitios web** → tu sitio → **Bases de datos** → **Administración**.
2. Crea una base nueva: nombre (ej. `dominican`), usuario y una **contraseña fuerte**. Hostinger les agrega un prefijo,
   por ejemplo `u123456789_dominican`. **Anota los tres valores exactos.**
3. No hace falta crear tablas: la app las crea sola al arrancar.

## 2. Preparar tus datos (en tu Mac)

Si quieres llevar los conductores, fotos, QR, reservas y visitas que ya tienes:

```
npm run db:verificar     # revisa que todo esté en MySQL local
npm run db:respaldar     # crea database/respaldos/dominican_ride_<fecha>.sql
```

Luego en hPanel → **Bases de datos** → **phpMyAdmin** (de la base del paso 1) → pestaña **Importar** → elige ese `.sql`
→ **Importar**. Debe terminar con un mensaje verde y mostrar las 7 tablas.

> Si prefieres empezar de cero, sáltate este paso: la app crea los 4 conductores iniciales y escribe sus contraseñas
> temporales en los **registros (logs)** de la app la primera vez que arranca.

## 3. Crear la Web App desde GitHub

1. hPanel → **Sitios web** → **Agregar sitio web** → **Web App de Node.js**.
2. Elige **Importar repositorio de Git** → **Conectar con GitHub** y autoriza a Hostinger a leer el repositorio
   `DominicanRide` (puede ser privado).
3. Rama: **`main`**.
4. Configuración de compilación:

   | Campo | Valor |
   |---|---|
   | Framework | **Express** |
   | Versión de Node.js | **22** |
   | Directorio raíz | `/` (la raíz del repositorio) |
   | Archivo de entrada | `src/server.js` |
   | Comando de compilación | (vacío) |
   | Gestor de paquetes | npm |

5. **Variables de entorno** (en la misma pantalla, o después en la configuración de la app):

   | Variable | Valor |
   |---|---|
   | `DB_HOST` | `127.0.0.1` (**no** `localhost`) |
   | `DB_PORT` | `3306` |
   | `DB_NAME` | el nombre del paso 1, ej. `u123456789_dominican` |
   | `DB_USER` | el usuario del paso 1 |
   | `DB_PASSWORD` | la contraseña del paso 1 |
   | `JWT_SECRET` | una cadena larga y aleatoria **distinta** a la de tu Mac (ver abajo) |
   | `NODE_ENV` | `production` |
   | `PUBLIC_URL` | `https://tudominio.com` (sin `/` al final) |
   | `INITIAL_ADMIN_PASSWORD` | opcional: solo si empiezas con la base vacía |

   Para generar `JWT_SECRET` en tu Mac:
   `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`

6. **Desplegar**. Cuando termine, abre los **registros** de la app: debe decir
   `Dominican Ride escuchando en el puerto …`. Si dice `No se pudo conectar a la base de datos`, revisa las variables `DB_*`.

7. Asigna tu dominio a la Web App y activa el **SSL** (HTTPS) desde hPanel si no se activó solo.
   Con `NODE_ENV=production` el inicio de sesión **solo funciona por HTTPS**.

## 4. Comprobar que todo funciona

1. `https://tudominio.com` → se ve la página y los conductores.
2. `https://tudominio.com/conductores` → se ven las fotos.
3. `https://tudominio.com/panel` → entra con tu usuario de siempre (o con la contraseña temporal de los registros).
4. **Conductores → Editar → Volver a crear** en el QR de **cada** conductor: los QR que venían de tu Mac apuntan a
   `localhost`. El panel te avisa con un mensaje cuando un QR no lleva el dominio correcto.
5. Descarga los QR nuevos, imprímelos y pruébalos con un celular.
6. Haz una reserva de prueba y confírmala desde el panel.

## Actualizar la app

Todo cambio entra por `develop` y, cuando está probado, se une a `main` con su etiqueta de versión:

```
git checkout main
git merge --no-ff develop
git tag v0.X.Y
git push origin main --tags     # Hostinger vuelve a desplegar solo
```

Antes de una actualización grande, exporta la base desde phpMyAdmin (pestaña **Exportar**) o con los respaldos de hPanel.
Si algo sale mal, Hostinger guarda las **2 publicaciones anteriores**: puedes volver a una con un clic
(Web App → Despliegues). Las tablas nuevas o columnas nuevas se agregan solas al arrancar, sin perder datos.

## Reiniciar la app

Desde hPanel → tu Web App → **Reiniciar**. Hace falta después de cambiar variables de entorno.

## Límites del plan Web que conviene conocer

| Límite | Qué significa para Dominican Ride |
|---|---|
| Cada petición puede tardar como máximo 120 s | Sin problema: todas tardan menos de 1 s |
| Sin WebSockets ni procesos que corran en segundo plano | La app no los usa |
| Los archivos que la app escribe pueden borrarse al redesplegar | Por eso las fotos y QR se guardan **dentro de MySQL** |
| Procesos y conexiones limitados | La app usa como máximo 5 conexiones a MySQL (`DB_POOL`) |

## Problemas frecuentes

| Síntoma | Causa y solución |
|---|---|
| Registros: `No se pudo conectar … ECONNREFUSED` | `DB_HOST` debe ser `127.0.0.1` |
| Registros: `Access denied` | Usuario o contraseña de MySQL mal copiados (con el prefijo `u123…_`) |
| Registros: `Falta JWT_SECRET` | Agrega `JWT_SECRET` en las variables y reinicia |
| No deja iniciar sesión, vuelve al login | El sitio se abrió por `http://`: usa `https://` (activa el SSL) |
| Los QR abren `localhost` | Falta `PUBLIC_URL` o no se pulsó **Volver a crear** en cada QR |
| phpMyAdmin: `#1046 No database selected` | Selecciona primero la base a la izquierda y luego Importar |
| phpMyAdmin: el archivo es muy grande | Comprímelo en `.zip` o `.gz` (phpMyAdmin los acepta) |
| Los cambios de GitHub no aparecen | Revisa que hiciste `push` a `main` y mira el estado del despliegue en hPanel |

## Seguridad

- `.env` y `database/respaldos/` **nunca** se suben a GitHub (ya están en `.gitignore`).
- Las contraseñas solo van en las **variables de entorno** de hPanel.
- Usa una contraseña de MySQL y un `JWT_SECRET` distintos a los de tu Mac.

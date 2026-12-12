# Dominican Ride

Sitio de reservas + backend para 4–5 conductores. Cada conductor tiene su QR; el cliente que lo escanea
solo ve y reserva con ese conductor, y la reserva queda guardada en el panel de ese conductor
(además de llegarle por WhatsApp).

## Qué incluye
- **Sitio** (`public/index.html`): el que ya diseñamos. Carga los conductores desde el servidor.
- **QR limpio**: `tudominio.com/edwin` abre la página con Edwin y cuenta el escaneo.
- **Reservas guardadas** en base de datos (SQLite) con estados: pendiente, confirmada, completada, cancelada.
- **Panel privado** en `tudominio.com/panel`: cada conductor ve **solo sus** reservas, las confirma o cancela,
  escribe al cliente por WhatsApp con un mensaje ya armado, agrega notas privadas y ve sus escaneos de QR.
- **Cada conductor crea su propio usuario**, pero solo con una **invitación de un solo uso** que genera el administrador
  (panel → Invitaciones → enlace por WhatsApp, vence en 7 días). El conductor elige su código de QR y su contraseña.
  Así nadie ajeno puede registrarse.
- **Control de visitas por QR** (panel → Visitas): cuántas personas entraron por el QR de cada conductor, cuántas son nuevas
  y cuántas volvieron, cuántas tocaron WhatsApp, cuántas hicieron una reserva, desde qué dispositivo y por cuál origen,
  gráfico por día y lista de las últimas visitas. Se puede descargar todo en Excel (CSV).
- **Administrador** (Jael): ve todas las reservas, agrega/edita/desactiva conductores y cambia números sin tocar código.
- **Seguridad**: contraseñas con bcrypt, sesión en cookie httpOnly, límite de intentos de login y de reservas por IP,
  validación de todos los datos, protección contra XSS e inyección SQL, cabeceras de seguridad (helmet).

## Privacidad de las visitas
No se guarda el nombre, el teléfono ni la IP de quien solo visita. Cada visitante recibe un identificador aleatorio en su
navegador y la IP solo se usa para generar un código irreversible que cambia cada día. Los robots y buscadores no se cuentan.
Los datos de una reserva (nombre, teléfono, recogida) sí se guardan, porque el cliente los envía para reservar. Conviene
poner un aviso de privacidad en la página; pídeme que lo agregue y lo redacto.

## Probarlo en tu computadora
Requiere **Node 22 o superior**.

    npm install
    JWT_SECRET=cualquier-cosa-larga npm start
    # abre http://localhost:3000   y   http://localhost:3000/panel

> No abras `public/index.html` con doble clic: así el botón **Iniciar sesión** no lleva al panel y las reservas
> no se guardan. Siempre entra por `http://localhost:3000` con el servidor encendido.
Al primer arranque se crean los conductores y las **contraseñas temporales salen en la consola** (solo esa vez).

## Publicarlo (recomendado: Railway, unos 5 USD al mes)
1. Sube esta carpeta a un repositorio **privado** de GitHub.
2. En railway.app: New Project → Deploy from GitHub repo.
3. En Variables agrega: `NODE_ENV=production`, `JWT_SECRET` (larga y aleatoria), `DB_PATH=/data/dominican.db`,
   `PUBLIC_URL=https://tudominio.com` (para que los QR del panel usen tu dominio)
   y, si quieres, `INITIAL_ADMIN_PASSWORD`.
4. Agrega un **Volume** montado en `/data` (ahí viven la base de datos y las fotos en `/data/uploads`; sin volumen se pierden en cada despliegue).
5. En Settings → Domains conecta tu dominio (por ejemplo dominicanride.com). HTTPS es automático.
6. Mira los **Logs**: ahí aparecen las contraseñas temporales de cada conductor. Cada uno entra a `/panel`
   y las cambia en "Mi cuenta".

## Generar los QR finales
    npm run qr -- https://dominicanride.com jael edwin ezequiel wilfredo
Crea un PNG por conductor en `qr/`, listo para imprimir. Imprime a mínimo 5 × 5 cm y prueba cada uno con
un celular antes de pegarlo en el vehículo.

## Mantenimiento
- **Respaldo**: `npm run db:respaldar` (base + fotos y QR, con el servidor encendido). Para crear, verificar,
  restaurar o subir la base a mano a un hosting, sigue [database/README.md](database/README.md).
- **Nuevo conductor**: panel → Conductores → Agregar. Luego `npm run qr -- https://tudominio.com codigo`.
- **Cambió el número de un conductor**: panel → Conductores → Editar. El QR no cambia.
- **Conductor que sale**: Editar → desmarcar "Cuenta activa". Su QR deja de funcionar y sus reservas se conservan.

## Estructura
    src/server.js        arranque                  src/app.js        seguridad, middleware y montaje de rutas
    src/routes/          public, auth, driver (/api/me), admin (/api/admin)
    src/db.js            tablas SQLite + migraciones   src/auth.js   sesiones
    src/settings.js      WhatsApp general del admin    src/uploads.js  fotos (data/uploads)
    src/reservations.js  reservas                  src/visits.js     visitas por QR
    src/seed.js          conductores iniciales (edítalo si cambian nombres o números)
    public/index.html    inicio y formulario       public/conductores.html + js/conductores.js  página Conductores
    public/css/site.css  estilos del sitio         public/img/logo.svg  logo
    public/panel.*       panel privado
    scripts/make-qr.js   generador de QR
    database/            base de datos: schema.sql y scripts crear/verificar/respaldar/restaurar (guía en database/README.md)
    docs/                manual de usuario, bitácora y planes de versión

## Ramas de git
    main        solo versiones publicadas (etiquetas vX.Y.Z)
    develop     integración; cada cambio entra por una rama feature/… y se une con merge

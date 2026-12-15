# Dominican Ride

Sitio de reservas + backend para 4–5 conductores. Cada conductor tiene su QR; el cliente que lo escanea
solo ve y reserva con ese conductor, y la reserva queda guardada en el panel de ese conductor
(además de llegarle por WhatsApp).

## Qué incluye
- **Sitio** (`public/index.html`): el que ya diseñamos. Carga los conductores desde el servidor.
- **QR limpio**: `tudominio.com/edwin` abre la página con Edwin y cuenta el escaneo.
- **Reservas guardadas** en base de datos (**MySQL**) con estados: pendiente, confirmada, completada, cancelada.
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

## Tecnologías
Node.js 22 + Express · MySQL (o MariaDB) con `mysql2` · HTML, CSS y JavaScript sin frameworks en el navegador.
Las fotos y los QR también se guardan en MySQL, así que la app no necesita disco persistente.

## Probarlo en tu computadora
Requiere **Node 22 o superior** y **MySQL** (en Mac: `brew install mysql && brew services start mysql`).

    npm install
    cp .env.example .env        # y pon ahí los datos de tu MySQL local
    npm run db:verificar        # comprueba la conexión
    npm start
    # abre http://localhost:3000   y   http://localhost:3000/panel

> No abras `public/index.html` con doble clic: así el botón **Iniciar sesión** no lleva al panel y las reservas
> no se guardan. Siempre entra por `http://localhost:3000` con el servidor encendido.
Con una base vacía, al primer arranque se crean las tablas y los conductores, y las **contraseñas temporales salen en
la consola** (solo esa vez).

¿Vienes de la versión anterior (SQLite, `data/dominican.db`)? Ejecuta una vez `npm run db:migrar`.

## Publicarlo en Hostinger (desde GitHub)
Plan **Web Premium o Business**: Web App de Node.js conectada a este repositorio (rama `main`) + base MySQL de Hostinger.
Cada `push` a `main` se publica solo. Sigue la guía paso a paso: [docs/DESPLIEGUE_HOSTINGER.md](docs/DESPLIEGUE_HOSTINGER.md).

Resumen de variables: `DB_HOST=127.0.0.1`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `JWT_SECRET`,
`NODE_ENV=production`, `PUBLIC_URL=https://tudominio.com` (todas explicadas en [.env.example](.env.example)).

## Generar los QR finales
    npm run qr -- https://dominicanride.com jael edwin ezequiel wilfredo
Crea un PNG por conductor en `qr/`, listo para imprimir. Imprime a mínimo 5 × 5 cm y prueba cada uno con
un celular antes de pegarlo en el vehículo.

## Mantenimiento
- **Respaldo**: `npm run db:respaldar` crea un `.sql` con todo (datos, fotos y QR) que se importa en phpMyAdmin.
  Para crear, verificar, restaurar o migrar la base, sigue [database/README.md](database/README.md).
- **Nuevo conductor**: panel → Conductores → Agregar. Su QR se crea solo (Editar → Descargar QR).
- **Cambió el número de un conductor**: panel → Conductores → Editar. El QR no cambia.
- **Conductor que sale**: Editar → desmarcar "Cuenta activa", o **Eliminar** (sus reservas activas pasan a otro conductor).

## Estructura
    src/server.js        arranque                  src/app.js        seguridad, middleware y montaje de rutas
    src/routes/          public, auth, driver (/api/me), admin (/api/admin)
    src/db.js            conexión MySQL + migraciones   src/auth.js   sesiones
    src/settings.js      WhatsApp general del admin    src/uploads.js  fotos y QR (tabla files)
    src/reservations.js  reservas                  src/visits.js     visitas por QR
    src/seed.js          conductores iniciales (edítalo si cambian nombres o números)
    src/config.js        lee .env (en Hostinger las variables vienen de hPanel)
    public/index.html    inicio y formulario       public/conductores.html + js/conductores.js  página Conductores
    public/css/site.css  estilos del sitio         public/img/logo.svg  logo
    public/panel.*       panel privado
    scripts/make-qr.js   generador de QR
    database/            schema.sql (MySQL) y scripts crear/verificar/respaldar/restaurar/migrar (guía en database/README.md)
    docs/                manual de usuario, bitácora, planes de versión y guía de Hostinger
    .env.example         variables de entorno explicadas (copia como .env)

## Ramas de git
    main        solo versiones publicadas (etiquetas vX.Y.Z)
    develop     integración; cada cambio entra por una rama feature/… y se une con merge

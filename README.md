# Tribu Fit Club

Página web y sistema de reservas de Tribu Fit Club: cycling, jump, pilates, barre y boxing.
Cada clase cuesta $20 e incluye té (frío o caliente) y batido de proteína (12 sabores). El pago es por Zelle.

## Qué incluye

- **Letrero inmersivo**: el logo se "enciende" al cargar, la luz sigue el mouse o el dedo y un brillo recorre
  las letras una vez.
- **Ligera**: las animaciones se pausan cuando no están en pantalla y en el teléfono no hay desenfoques pesados.
- **Franja animada** con frases para animarte a venir.
- **Carrusel de clases** a color (cycling, jump, pilates, barre y boxing) con horario, coaches y cupo de cada una.
- **Batido interactivo**: tocas un sabor y el vaso cambia de color; el té cambia entre hielos y vapor.
  "Reservar con este batido" abre la reserva con ese sabor ya elegido.
- **Próxima clase con cuenta regresiva** y horario semanal con lugares libres en tiempo real.
- **El estudio**: foto del lugar y las coaches con las clases que da cada una.
- **Así se vive una clase**: tres videos cortos de clases reales (recortados, sin sonido, menos de 600 KB cada uno) que
  solo se reproducen mientras están en pantalla, y la foto de grupo. En el teléfono los videos se deslizan de lado.
- **Pago por Zelle en el paso Pago**: al terminar la reserva aparece el código QR de Zelle, a nombre de Katia A Perez
  Ponce, con el número 720-877-6988 y un botón para copiarlo. Los datos de pago no se muestran en el resto de la página.
- **Ubicación**: 12971 E Elgin Dr, Denver, CO 80239, con mapa ilustrado y botones de "Cómo llegar" (Google Maps),
  Mapas de Apple y copiar dirección. También aparece en el pase de la clase y en el pie de página.
- **Mi pase**: el pase de la última reserva queda guardado en el teléfono hasta el día de la clase; se vuelve a abrir
  desde el botón "Mi pase" aunque se haya cerrado la página.
- **Reserva en 4 pasos** con confeti al terminar: clase y fecha → té y sabor → datos → pase de la clase.
- **Pase con código QR**: al reservar, la persona recibe un pase tipo boleto con su clase, día, hora, té, batido, nombre,
  código de reserva y un QR. Al escanearlo con cualquier cámara se leen esos mismos datos.
- **Mensaje automático de WhatsApp** al +1 (720) 877-6988: se arma solo con todo lo que eligió la persona (código, clase,
  día, hora, té, batido, nombre y teléfono). Se ve antes de enviarlo y se manda con un botón; también se puede copiar.
- **«Ya pagué»**: después de pagar por Zelle, la persona toca «Ya pagué» en su pase y, si quiere, sube la captura del
  pago. Su pase cambia a «Pago por revisar» y, cuando la administradora lo confirma, a «Pagada». Nadie necesita cuenta
  ni Google para reservar: solo nombre y teléfono.
- **Panel del equipo** ("Panel de reservas" en el pie de página, o `#admin`). Cada persona entra con su propio correo
  (o un usuario corto, como `karina`) y contraseña:
  - **Administradora**: ve todo.
    - **Clases**: las clases de las próximas 2 semanas (aunque nadie haya reservado), quién viene, marcar «Llegó»,
      **lista de asistencia en PDF**, **agregar a alguien** que llegó sin reservar o pagó en persona y mandar
      un **recordatorio por WhatsApp** a cada persona.
    - **Pagos**: los que dijeron «Ya pagué» con su captura; se confirman con un toque y se les avisa por WhatsApp.
      También ve quién no ha pagado, para mandarle un recordatorio o cancelar.
    - **Página web** permite editar las tarjetas de clases, los perfiles de maestros y el contacto del estudio.
    - **Reservas**: búsqueda por nombre, código o teléfono, con filtros, y **descarga para Excel**.
    - **Horarios**: agregar, cambiar, pausar o quitar clases; coaches y cupo de cada clase; con cuántos días de
      anticipación se puede reservar (1 a 30) y en cuántas horas se libera un lugar que no se pagó (o nunca).
      **Reinicio de cupos**: automático cada N días (1 a 30, encendido cada 7 de fábrica, se puede apagar) y botón
      «Reiniciar cupos ahora» que pregunta antes de hacerlo. Suelta los lugares de quien no pagó; a quien pagó o
      tocó «Ya pagué» nunca se le quita. Además, cada fecha tiene sus propios lugares.
    - **Estadísticas**: reservas, ingresos, asistencia, qué clase y qué horario se llenan más, batidos y té más pedidos,
      clientas frecuentes y **«Qué vender más»** (recomendaciones automáticas). También como **reporte en PDF**.
    - **Equipo**: agregar coaches, cambiar contraseñas y quitar o dar acceso.
  - **Coach**: solo ve sus clases, la lista de quién viene y marca quién llegó. No ve teléfonos, correos ni dinero.
- **Navegación que funciona en cualquier lugar**: los enlaces del menú hacen el desplazamiento con JavaScript, así que
  funcionan aunque la página se vea dentro de otra app o visor que bloquee los enlaces `#seccion`.
- **Teléfono primero**: menú a pantalla completa, botón fijo de "Reservar" abajo y hoja de reserva que se desliza.
- **Modo claro y oscuro**, y respeta "reducir movimiento" del sistema.
- **Cupos reales**: la base de datos bloquea el horario al reservar para no vender más lugares de los que hay.
- **Teléfono con país**: EE. UU. +1, México +52 u otro país; el número se guarda en formato internacional.
- **Marca en alta resolución** en `marca/` (SVG y PNG de 3000 px): logo completo e ícono con la T sola.

## Tecnologías

| Parte | Tecnología |
| --- | --- |
| Frontend | React 18, Vite 6, Framer Motion 11, qrcode-generator, CSS con variables (temas) |
| API | Node.js 20+, Express 4, Zod (validación), Helmet, express-rate-limit |
| Base de datos | PostgreSQL 16 (`db/schema.sql` y `db/seed.sql`) |

## Estructura

```
tribu-fit-club/
├── client/                 React + Vite
│   ├── public/             favicon, íconos, theme.js, manifest, foto del estudio (img/) y media/
│   │                       (videos de clases, foto de grupo y QR de Zelle)
│   └── src/
│       ├── components/     Hero (letrero), Disciplines (carrusel), Drinks (batido), Schedule, Studio,
│       │                   BookingSheet, PaymentReport («Ya pagué»), AdminPage, Effects…
│       │   └── admin/      pestañas del panel: Clases, Pagos, Reservas, Estadísticas y Equipo
│       ├── data/           demo.js (los mismos datos del seed) y demo-history.js (historial de ejemplo)
│       ├── lib/            api, fechas, hooks, enlaces, validation.js (mismas reglas que el servidor),
│       │                   stats.js (estadísticas y recomendaciones), pdf.js y reports.js (los PDF)
│       └── styles.css      colores, tipografía y diseño responsivo
├── server/                 API de Express
│   └── src/                index.js (seguridad y límites), auth.js (contraseñas y sesiones), validation.js,
│                           routes/public.js y routes/admin.js
├── db/                     schema.sql y seed.sql
├── marca/                  logo e íconos en SVG y PNG
├── tools/build-preview.mjs genera una vista previa de un solo archivo, sin servidor
└── docker-compose.yml      PostgreSQL listo para desarrollo
```

## Cómo correrlo en tu compu

Necesitas Node.js 20.12 o más nuevo y Docker (o un PostgreSQL instalado).

```bash
# 1. Dependencias
npm install

# 2. Base de datos (con Docker crea las tablas y carga los datos la primera vez)
npm run db:up

# 3. Variables del servidor
cp server/.env.example server/.env
#    Genera la clave de instalación y pégala en ADMIN_TOKEN:
npm run token --workspace server

# 4. Prepara PostgreSQL o actualiza un volumen que ya contiene reservas
npm run db:setup

# 5. Arranca API (puerto 4000) y página (puerto 5173)
npm run dev
```

Abre http://localhost:5173. El panel está en http://localhost:5173/#admin. La base ya trae la cuenta de
administradora `admin@tribufitclub.com` (la contraseña inicial se entregó aparte; no está en el código, solo su huella
cifrada en `db/seed.sql`).

En la vista previa (modo demo) ya hay usuarios de prueba: `admin` (administradora) y `karina`, `leo` o `lina` (coaches),
todos con la contraseña `demo1234`. El historial de ejemplo solo existe en la demo.

## Publicar (producción)

Lo más sencillo: **Render** para la página y el servidor, y **Neon** para la base de datos. El archivo `render.yaml`
ya trae toda la configuración.

1. Sube el proyecto a un repositorio **privado** de GitHub (antes corre `npm install` una vez para que se cree
   `package-lock.json` y súbelo también). No subas `server/.env`.
2. En [neon.com](https://neon.com) crea un proyecto en la región **AWS US West (Oregon)** y copia la cadena de
   conexión (empieza con `postgresql://`).
3. En [render.com](https://render.com): **New > Blueprint**, elige el repositorio y pega la cadena de Neon en
   `DATABASE_URL`. Render construye la página, crea las tablas y la publica en una dirección `.onrender.com`.
4. **Primera vez en el panel**: abre `tudominio.com/#admin` y entra con `admin@tribufitclub.com` y la contraseña
   inicial. Lo primero: en la pestaña **Equipo**, toca **Cambiar contraseña** en tu nombre y pon una que solo tú sepas.
   Ahí mismo agregas a cada coach.
   Si algún día olvidas la contraseña, toca «¿Olvidaste tu contraseña de administradora?» en el panel y usa la
   **clave de instalación**: está en Render, pestaña **Environment**, variable `ADMIN_TOKEN`. Escribe el mismo correo y
   una contraseña nueva.
5. Dominio propio: cómpralo (Cloudflare, Namecheap o Porkbun), agrégalo en Render en **Settings > Custom Domains** y
   copia en tu proveedor los registros DNS que te indica. Render pone el candado HTTPS solo.
6. Cuando tengas el dominio, cambia `og:image` en `client/index.html` por la dirección completa
   (`https://tudominio.com/media/tribu-grupo-1200.jpg`) para que se vea la foto al compartir el enlace.

Cada vez que subas cambios a GitHub, Render vuelve a publicar solo.

## Producción en otro hosting

```bash
npm run build   # construye client/dist
npm start       # Express sirve la API y la página en el mismo puerto
```

Sirve en cualquier hosting con Node 20.12+ y PostgreSQL (Railway, Render, Fly.io…). Define `DATABASE_URL`,
`DATABASE_SSL=true` (si la base está en la nube), `ADMIN_TOKEN`, `STUDIO_TZ` y `PORT`, y corre `npm run db:setup` una vez.

Para probar la demo, descomprime el ZIP y abre `preview/index.html`. Al pie de la página elige **Panel de reservas → Ver como administradora**. La demo guarda los cambios en ese navegador. Para regenerarla después de editar el proyecto, usa `npm run preview:demo`.

## Lugares sin pagar

Si alguien reserva y no paga ni toca «Ya pagué», su lugar se libera solo después de las horas que se eligen en
**Horarios** (12 por defecto; también se puede apagar). La clienta ve en su pase que el lugar se liberó y puede
escribir por WhatsApp. A quien ya avisó que pagó nunca se le quita el lugar. Si la administradora reactiva una
reserva liberada, el tiempo vuelve a empezar.

Un horario que ya tiene reservas próximas no se puede mover de día u hora (para no confundir a nadie): se pausa
y se crea el nuevo. Los horarios que se cambian o se quitan se guardan para que el historial y las estadísticas
sigan correctos.

## Español e inglés

La página detecta el idioma del navegador: si está en español se ve en español; en cualquier otro idioma, en
inglés. El botón **ES / EN** (arriba, en el menú del teléfono, abajo de la página y en el panel) lo cambia a mano y
se recuerda en ese navegador. El panel, los PDF y los mensajes de error del servidor también cambian de idioma.

Cada reserva guarda el idioma con el que se hizo, así los recordatorios de WhatsApp que se mandan desde el panel
(«Recordarle», «Avisarle», el recordatorio de clase) salen en el idioma de la clienta, aunque el panel esté en otro.

Los textos en inglés de las clases, los sabores y las políticas están en la base de datos (`summary_en`,
`description_en`, `name_en` y el ajuste `policies_en`). Si uno está vacío, se usa el de español.

## Mi pase y cómo recuperarlo

- El pase se guarda en el navegador del teléfono. Si alguien reserva varias clases, se guardan todas.
- El día de la clase dice «Hoy es tu clase»; mientras pasa, «Tu clase está en curso»; en cuanto termina (hora de
  Denver), desaparece solo.
- Si falta pagar, lo primero que se ve al abrir el pase es cómo pagar y el botón «Ya pagué». El botón «Mi pase»
  lleva un punto rosa mientras falte el pago.
- **Si cambió de navegador o se borró:** «Mi pase» siempre está arriba. Sin pases guardados, pide el código
  (TRB-XXXXX) y el WhatsApp con el que reservó. Para que nadie pruebe códigos al azar, el servidor bloquea un rato
  a quien falle 20 búsquedas en 15 minutos.
- **Enlace del pase:** `https://<tu-página>/#pass/TRB-XXXXX`. Va en el mensaje de WhatsApp que la clienta manda al
  reservar y en los recordatorios del panel; al abrirlo solo pide su WhatsApp.

## Actualizaciones de la base de datos

`npm run db:setup` crea las tablas la primera vez y, en cada publicación, aplica lo que haya en `db/migrations`
(cada archivo se puede correr muchas veces sin cambiar lo que ya está). Por eso el comando de pre-despliegue en
Railway o Render debe seguir siendo `npm run db:setup`.

## Seguridad

- **Datos limpios antes de guardar**: nombre solo con letras (sin enlaces, números ni símbolos que cambien el mensaje de
  WhatsApp), teléfono en formato internacional (+17205550142) para que el mismo número no cuente como dos, correo en
  minúsculas y fechas reales. La base de datos repite estas reglas como última red.
- **Límites contra abusos**: 8 reservas cada 15 minutos y 25 al día por conexión; máximo 3 reservas sin pagar por teléfono
  (`MAX_PENDING_PER_PHONE`); campo trampa invisible que detiene a los robots.
- **Panel con usuarios**: cada persona del equipo tiene su usuario; las contraseñas se guardan cifradas (scrypt) y
  nunca en texto. La sesión es un código al azar del que solo se guarda su huella; dura 12 horas como máximo, se cierra
  sola tras 30 minutos sin uso y se borra al cerrar la pestaña. 8 intentos fallidos bloquean 15 minutos. Al cambiar la
  contraseña de alguien o quitarle acceso, se cierran sus sesiones. Siempre queda al menos una administradora activa.
- **Cada quien ve lo suyo**: las coaches solo ven sus clases y no ven teléfonos, correos ni capturas de pago.
- **Capturas de pago**: se reducen en el teléfono antes de enviarse (máx. 1.5 MB), el servidor revisa que de verdad sean
  imágenes JPG, PNG o WebP y solo la administradora puede verlas.
- **Clave de instalación** (`ADMIN_TOKEN`): solo sirve para crear o recuperar la cuenta de administradora. Si es corta
  (menos de 24 caracteres) o la de ejemplo, no funciona.
- **Cuenta inicial**: `db/seed.sql` guarda solo la huella cifrada de su contraseña. Al cambiarla en **Equipo**, la
  anterior deja de servir y se cierran las sesiones en otros teléfonos.
- **Cabeceras seguras** (Helmet): solo se ejecutan scripts del propio sitio, nadie puede meter la página en un marco,
  sin acceso a cámara, micrófono ni ubicación. Solo se aceptan datos en JSON de hasta 10 KB, así que otra página no
  puede mandar reservas a escondidas.
- **Errores sin datos personales** en los registros, consultas con tiempo máximo, apagado ordenado y conexión cifrada a
  la base de datos con `DATABASE_SSL=true`.

## API

| Método | Ruta | Para qué |
| --- | --- | --- |
| GET | `/api/config` | Datos del estudio, clases, horarios, sabores y políticas |
| GET | `/api/availability?from=AAAA-MM-DD&to=AAAA-MM-DD` | Lugares ocupados por clase y fecha |
| POST | `/api/reservations` | Crea una reserva (`pendiente` hasta que se pague) |
| GET | `/api/reservations/:codigo?phone=` | Pase completo y su estado (con el teléfono de quien reservó) |
| POST | `/api/reservations/:codigo/payment-report` | «Ya pagué», con captura opcional → `reportada` |
| GET | `/api/admin/setup-status` · POST `/api/admin/setup` | Primera cuenta de administradora (clave de instalación) |
| POST | `/api/admin/login` · `/api/admin/logout` | Entrar y salir del panel |
| GET | `/api/admin/reservations` | Reservas (coach: solo sus clases y sin datos de contacto) |
| PATCH | `/api/admin/reservations/:id` | Administradora: `pendiente`, `reportada`, `pagada` o `cancelada` |
| POST | `/api/admin/reservations/:id/check-in` | Marcar si la persona llegó |
| GET | `/api/admin/reservations/:id/proof` | Ver la captura de pago (administradora) |
| GET · POST · PATCH | `/api/admin/staff` | Equipo: agregar, cambiar contraseña, quitar o dar acceso |
| POST | `/api/admin/reservations` | Agregar a alguien a una clase (pagado o no) |
| GET | `/api/admin/schedule` | Horarios, clases y ajustes de reservas |
| POST · PATCH · DELETE | `/api/admin/slots` | Agregar, cambiar, pausar o quitar un horario |
| PATCH | `/api/admin/disciplines/:clase` | Coaches y cupo de una clase |
| PUT | `/api/admin/booking-settings` | Días de anticipación y horas para liberar lugares |
| POST | `/api/admin/release-unpaid` | Liberar ahora los lugares sin pago |

Las rutas `/api/admin/*` (menos setup y login) usan `Authorization: Bearer <sesión>`, la que da `/api/admin/login`.

La página manda su idioma en el encabezado `X-Lang` (`es` o `en`) y el servidor contesta los errores en ese idioma.

Las estadísticas y los PDF se calculan en el navegador con las reservas que ya trae el panel, así que no cargan el
servidor.

## Cambiar datos del estudio

En **Panel de reservas → Página web**, entra con una cuenta de administradora.

- En **Tarjetas**, elige **Editar** junto a Jump para cambiar el nombre, los textos en español e inglés, los maestros o el cupo. En **Qué mostrar en la tarjeta** elige **Foto del maestro** o **Dibujo animado**. La vista previa muestra el cambio antes de guardar.
- Para una actividad nueva, usa **Nueva tarjeta** y después agrega su primer horario en **Horarios** para abrir las reservas. Cada horario puede tener un maestro o un cupo propios.
- Las flechas cambian el orden en la portada. **Eliminar** retira la tarjeta y conserva los horarios, los pases y el historial. Puedes recuperarla en **Tarjetas retiradas**.
- En **Maestros** puedes crear perfiles y subir o cambiar sus fotos. También puedes agregar un maestro mientras editas una tarjeta. Un perfil se puede asignar a varias clases. Los permisos para entrar al panel se gestionan en **Equipo**.
- En **Contacto y pagos** puedes cambiar WhatsApp, Instagram, dirección y horario. Los datos de Zelle tienen sus propios campos de destinatario, teléfono o correo y código QR. Al cambiar de destinatario, sube su QR si quieres mostrarlo junto al contacto.

Para actualizar una instalación existente, ejecuta `npm run db:setup` usando su conexión actual a PostgreSQL antes de arrancar la nueva versión. La migración incorpora los maestros que ya tenía el estudio y conserva las reservas.

## Datos que faltan

Los horarios, coaches y cupos ya se cambian desde el panel (**Horarios**), sin tocar código:

1. El día de la clase de pilates de las 10:00 a.m. (por ahora: miércoles).
2. Horario y coach de barre.
3. Si sigue habiendo clase el sábado a las 12:00 p.m. y de qué es.

El Instagram y el horario del club se editan en **Página web → Contacto y pagos**. Queda por confirmar lo siguiente.

4. Instagram.
5. Horario del club (para recoger té y batido si alguien no llega).
6. El dominio de la página, para que la imagen al compartir el enlace (`og:image` en `client/index.html`) lleve la
   dirección completa.

## Horario cargado

| Día | Hora | Clase | Coach |
| --- | --- | --- | --- |
| Lunes | 6:00 p.m. | Boxing | Leo |
| Martes | 7:00 p.m. | Jump | Karina o Katia |
| Miércoles | 10:00 a.m. | Pilates | Karina, Lina o Katia |
| Miércoles | 6:00 p.m. | Cycling | Lina |
| Jueves | 7:00 p.m. | Jump | Karina o Katia |
| Domingo | 10:30 a.m. | Jump | Karina o Katia |

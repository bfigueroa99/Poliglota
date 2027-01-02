# Backend de Políglota

Un servidor Django que le suma a la app cuatro cosas:

- **Cuentas** con sesión de Django (cookie, sin tokens) y el **progreso guardado en el servidor**, para jugar en
  varios dispositivos. El servidor guarda el `Progress` que manda el navegador tal cual, después de validarlo; juntar
  lo de dos dispositivos es trabajo del cliente.
- Un **ranking** de XP: el de la semana (desde el lunes a las 00:00 en `DJANGO_TIME_ZONE`) y el de siempre.
- La **racha con amigos**: dos cuentas que se aceptan ven los días seguidos que llevan las dos (`friends/`).
- El **contenido** (pistas, mundos, niveles y ejercicios) en la base de datos, editable desde el admin de Django.

El editor Vim y la corrección de los ejercicios siguen en el navegador. Django 6.1, gunicorn, WhiteNoise para los
archivos del admin, y PostgreSQL (o SQLite en desarrollo).

## Correrlo en local

Con Python 3.13, desde `backend/`:

```bash
python3.13 -m venv .venv
.venv/bin/pip install -r requirements.txt
export DJANGO_DEBUG=1                       # clave de desarrollo, SQLite en backend/db.sqlite3
.venv/bin/python manage.py migrate
.venv/bin/python manage.py import_content   # carga content/seeds/
.venv/bin/python manage.py createsuperuser
.venv/bin/python manage.py runserver
```

El admin queda en http://localhost:8000/admin/ y la API en http://localhost:8000/api/.

Los tests no necesitan variables de entorno ni red:

```bash
.venv/bin/python manage.py test
.venv/bin/python manage.py makemigrations --check --dry-run
.venv/bin/python manage.py check
```

Con `POSTGRES_HOST` (y los demás `POSTGRES_*`) apuntando a un PostgreSQL, los tests corren sobre él y suman los que
SQLite no puede probar: dos guardados del mismo jugador a la vez y dos cambios de la racha con amigos a la vez, con hilos y
conexiones de verdad, y el candado de `migrate_locked`. El usuario tiene que poder crear la base `test_<POSTGRES_DB>`.

## La API

Todo es JSON y va bajo `/api/`, con la barra final. Los `POST` y `PUT` llevan la cabecera `X-CSRFToken` con el valor
de la cookie `csrftoken` (la cookie se lee desde JavaScript).

| Método y ruta | Respuesta |
|---|---|
| `GET /api/csrf/` | 204. Deja puesta la cookie `csrftoken`. |
| `GET /api/auth/me/` | `{"user": {"username": "ana"}}` o `{"user": null}`. |
| `POST /api/auth/register/` `{"username", "password"}` | 201 `{"user": {…}}` y la sesión iniciada; 400 `{"errors": {"username": […], "password": […]}}` con los validadores de Django, en español (el nombre, de hasta 150 caracteres: letras (también con tilde o ñ), números y `@ . + - _`; la contraseña, de hasta 256, y que no se parezca al nombre; esos cuatro mensajes son propios, en el tú de la app); 429 `{"errors": {"__all__": ["Demasiados registros desde esta conexión. Prueba más tarde."]}}` pasadas 10 cuentas en una hora desde la misma IP. |
| `POST /api/auth/login/` `{"username", "password"}` | 200 `{"user": {…}}` (el nombre no distingue mayúsculas, como en el registro: «Ana» entra a la cuenta «ana», y la respuesta trae el nombre guardado); 400 `{"errors": {"__all__": ["Usuario o contraseña incorrectos."]}}`; 429 `{"errors": {"__all__": ["Demasiados intentos. Espera 10 minutos."]}}` tras 8 fallos con ese nombre en 10 minutos. |
| `POST /api/auth/logout/` | 200 `{"user": null}`. |
| `POST /api/auth/delete/` `{"password"}` | Borra la cuenta de la sesión y todo lo suyo, y cierra la sesión: 200 `{"user": null}` (ver «Borrar la cuenta»). 400 `{"errors": {"password": ["La contraseña no es correcta."]}}` si falta o no es la de la cuenta; 401 `{"error": "Inicia sesión para borrar tu cuenta."}` sin sesión; 409 `{"error": "Una cuenta del admin se borra desde el admin."}` si la cuenta es del staff; 429 como el login, con el mismo contador. |
| `GET /api/progress/` | `{"progress": <Progress o null>, "updated_at": <ISO o null>}`; 401 `{"error": "Inicia sesión para guardar tu progreso."}` sin sesión. |
| `PUT /api/progress/` `{"progress": <Progress>}` | 200 con la misma forma que el GET, con la XP que quedó guardada (recortada si pasaba los topes: ver «Límites»); 400 `{"errors": ["…"]}` si no es un `Progress` válido o si trae una compra nueva que no alcanza (ver «Progreso»); 413 si el cuerpo pasa de 640 KB; 429 `{"error": "Demasiados guardados seguidos. Espera unos segundos."}` y `Retry-After` pasados 20 guardados en 10 s del mismo jugador; 401 sin sesión. |
| `GET /api/leaderboard/?period=week\|all` | `{"period", "entries": [{"rank", "username", "xp", "medal"}], "me": {"rank", "xp", "medal"} \| null}`. Los 20 primeros; `week` por omisión. `medal` es la medalla que el jugador destaca, `{"track", "grade"}` (`grade`: `bronce`, `plata`, `oro` o `epica`), o `null`. |
| `POST /api/certificates/` `{"track"}` | Emite el certificado de esa pista, o devuelve el que ya tiene: 201 (nuevo) o 200 `{"certificate": {"code", "name", "track", "trackName", "issuedAt"}}`. Solo si el progreso **guardado** lo respalda: el reclamo en `certificates`, el examen aprobado en `exams` (con `passedAt` y una mejor nota que aprueba: el 90 % de `total`, redondeado hacia arriba) y todos los niveles de la pista (los saltados cuentan); en JavaScript, TypeScript, SQL, Python, HTML y CSS y React, además, sus talleres y labs con todos los pasos (`progress/certification.py`). Si no, 409 `{"errors": ["…"]}` con lo que falta. 401 sin sesión, 404 `{"error": "No hay una pista con ese id."}`, 429 pasados 30 pedidos por minuto del mismo jugador. |
| `GET /api/certificates/<código>/` | Público, sin sesión: `{"certificate": {"code", "name", "track", "trackName", "issuedAt"}}`, o 404 `{"error": "No hay un certificado con ese código."}`. El código son 10 caracteres de `23456789ABCDEFGHJKMNPQRSTUVWXYZ` (sin los que se confunden al copiarlos). Solo eso: ni el usuario ni el progreso. |
| `GET /api/friends/` | La racha con amigos de quien tiene la sesión: `{"friends": [{"id", "username", "days"}], "requests": [{"id", "username"}], "sent": [{"id", "on"}], "invite": {"code", "expiresAt"} \| null, "blocked": [{"id", "username"}], "limit", "sharing"}` (ver «Racha con amigos»). |
| `POST /api/friends/invite/` · `DELETE /api/friends/invite/` | Crea un código nuevo (201; el anterior deja de servir) o lo anula (200). 409 `{"error": "…"}` con 5 rachas compartidas o 5 solicitudes sin responder. |
| `POST /api/friends/redeem/` `{"code"}` | Usa el código de otra persona: le deja una solicitud. 404 `{"error": "Ese código no sirve: …"}`, siempre igual, si está mal escrito, usado, vencido o de alguien con quien hay un bloqueo; 409 si es propio, si ya comparten o si no queda lugar; 429 pasados 10 intentos en 10 minutos. Quien repite el código que ya usó recibe 200 mientras la solicitud que dejó (o la amistad) siga ahí: si la respuesta se perdió en el camino, volver a enviar no es un error. Un código usado cuando ya había una solicitud entre los dos no deja otra, y repetirlo da el 404. |
| `POST /api/friends/<id>/accept/` · `POST /api/friends/<id>/block/` · `DELETE /api/friends/<id>/` | Aceptar una solicitud (solo quien creó el código; repetirlo no cambia nada); cortar y bloquear; dejar de compartir, rechazar o retirar. 404 `{"error": "Eso ya no está. …"}` con un id ajeno o que no existe. |
| `DELETE /api/friends/blocks/<id>/` | Desbloquear a alguien. |
| `POST /api/friends/opt-out/` · `DELETE /api/friends/opt-out/` | «No quiero compartir mi racha» (termina sus amistades, sus solicitudes y su código; `sharing` pasa a `false`) o volver a compartirla. Las dos se pueden repetir. Mientras no comparte, crear o usar un código da 409. |
| `GET /api/tracks/` | `{"tracks": [Track, …]}` en el orden de la app, con `ETag` (y 304 con `If-None-Match`). |
| `GET /api/tracks/?summary=1` | `{"tracks": […]}`: las mismas pistas con sus datos y mundos, pero cada nivel es solo `{id, title, boss?, exerciseCount}` (sin lección ni ejercicios). Mismo orden; su propia `ETag` y 304. |
| `GET /api/tracks/<id>/` | `{"track": Track}`: una pista completa, igual que en la lista, con su `ETag` y 304; 404 `{"error": "No existe esa pista."}`. |
| `GET /api/health/` | 200 `{"ok": true}` si la base responde a un `SELECT 1`; 503 `{"ok": false, "error": "La base de datos no responde."}` si no. Para el chequeo de salud: responde con cualquier `Host` (no pasa por `ALLOWED_HOSTS`), sin sesión ni cookies, y con `Cache-Control: no-store`. |

Detalles que importan al cliente:

- **CSRF**: pedir `/api/csrf/` antes del primer `POST`. Iniciar sesión o registrarse **cambia el token**: leer la
  cookie justo antes de cada petición, no guardarlo. Un fallo de CSRF responde 403 `{"error": "…"}`.
- **Error del servidor**: un error sin atrapar en `/api/` responde 500 `{"error": "…"}`, sin el detalle (queda en el
  log, `config.views.server_error`). El cliente lo distingue así de «no hay servidor», que es una respuesta que no es
  JSON (un servidor estático, o un 502 del proxy). También van en JSON el 404 de una ruta de `/api/` que no existe (la
  app y el servidor no son de la misma versión) y el 400 de lo que Django rechaza antes de llegar a una vista. Con
  `DJANGO_DEBUG=1`, Django responde en su lugar su página técnica en HTML.
- **Progreso**: la validación sigue `Progress` de `src/core/game.ts` (version 1) y es estricta también adentro: un
  campo desconocido en cualquier objeto se rechaza, y ningún texto (valor ni clave) puede traer el carácter nulo ni un
  sustituto suelto de UTF-16, que PostgreSQL no guarda en un `jsonb` (con SQLite pasaban, y en producción daban 500).
  Las fechas que la app fusiona comparándolas como texto también se revisan: `streak.lastDay` (`"AAAA-MM-DD"` o
  `null`), `daily.day` (`"AAAA-MM-DD"`, o `""` si todavía no hay XP del día), `firstAt` y `lastAt` de cada nivel y
  los valores de `achievements` (fecha y hora ISO): un «zzzz» guardado ganaría siempre la fusión.
  Además de los campos de siempre acepta, opcionales, `review`
  (la cola de repaso: `pista/nivel/hash` → `{box 1..5, due "AAAA-MM-DD", misses}`, hasta 5.000), `learned` (lo que
  salió del repaso por aprendido en los últimos 60 días: `pista/nivel/hash` → el día, `"AAAA-MM-DD"`, hasta 5.000; con
  eso, fusionar con la copia vieja de otro dispositivo no lo devuelve al repaso). La app guarda menos de cada uno
  (1.900, `MAX_REVIEW_ITEMS` en `frontend/src/core/review.ts`): con 5.000 de los dos, el progreso no cabe en 640 KB, `freezes` (0 a 2),
  `streakGoal` (la meta de racha: `{days}` con 7, 14, 30, 50, 100 o 365, y `reached`, `"AAAA-MM-DD"`, si se cumplió),
  `goalsAt` (`{daily?, streak?}`: la fecha y hora ISO en que se eligió la meta diaria y en que se eligió o se quitó la de
  racha, hasta 40 caracteres; al fusionar dos dispositivos, la app se queda con lo más nuevo),
  `streakRepair` (la racha cortada que se recupera jugando: `{day, count, lastDay, sessions}`, con `day` y `lastDay`
  fechas `"AAAA-MM-DD"`, `count` desde 1 y `sessions` de 0 a 3),
  `onboarded` (booleano), `challengeDay` (el último día en que se terminó el reto del día, `"AAAA-MM-DD"`), `codeDay` (el
  último día en que se resolvió su reto de código, también `"AAAA-MM-DD"`), `codeDays` (los días cuyo reto de código se
  resolvió, ese día o después; hasta 440 fechas), las
  misiones y el desafío del mes (`quests`, `monthly`), `boosts` (0 a 30), el historial (`history`, `frozenDays`, `repairedDays`, `offStreakDays`; hasta 440 días cada uno),
  `puzzles` (los puzzles resueltos: `tipo/id` → `{stars 1..3, at}`, con `tipo` uno de `laberinto`, `regex`,
  `tuberias`, `ramas`, `fantasma`, `invernadero`, `fabrica`, `banco`, `transmisiones`, `misterio`, `automatas`, `compuertas`, `maquetar`, `permisos`, `selectores`, `subredes`, `planificador` o `registros`, el id en kebab-case y `at` la fecha y
  hora ISO de la primera vez que se resolvió, como `"2026-11-30T14:05:00.000Z"`; hasta 500), `skipped` y
  `legendary` (booleanos), `mastery` (el dominio de las rondas, entero de 1 a 3) y `unlockedAt` (la fecha y hora ISO en
  que ese dominio abrió el nivel siguiente; la usa el reto del día) y `playedAt` (la fecha y hora ISO en que un nivel
  saltado con la prueba se jugó la primera vez; la usa «Tu año») en cada nivel, y `ability` (la
  habilidad en cada pista: id de pista en kebab-case → `{rating, answers}`, con `rating` un número entre -4 y 4 y
  `answers` un entero de 0 a 1.000.000; hasta 200 pistas). Cada vez que la XP guardada sube, se anota la diferencia: con eso se arma el
  ranking semanal. La XP tiene topes de subida (ver «Límites»): un guardado que los pasa responde 200 y se guarda
  **recortado**; la respuesta trae la XP que quedó, y el resto entra en los guardados siguientes. A lo más 20 guardados cada 10 s por jugador (la app sube 800 ms después del
  último cambio, así que jugando no se acerca); el contador es de cada proceso, como los del login.

  Con la personalización, tres campos más, también opcionales:
  - `counts`: `{review, bugs}`, enteros de 0 a 1.000.000 (los dos juntos). Los ejercicios acertados en el repaso y los
    errores encontrados en «Encuentra el error»; desde que salió esta versión, porque nada los medía antes. Los
    usan los logros «Pato de goma» y «Cazabichos».
  - `look`: lo que el jugador lleva puesto, `{theme, mascot, medal, at, accessory}`. `theme` es `atlas` (también se aceptan
    los de antes, `cristal`, `papel`, `holograma` y `mision`, y se guardan como `atlas`); `mascot`, `peuco` (también se aceptan las doce de antes,
    `prisma`, `cursi`, `termi`, `tilde`, `patito`, `bichi`, `michi`, `rulo`, `pulpi`, `moka`, `axo` y `semi`, y se
    guardan como `peuco`); `medal`, `null` o
    el id (kebab-case) de la pista cuya medalla destaca; `at`, opcional, la fecha y hora ISO en que se eligió (hasta 40
    caracteres): al fusionar dos dispositivos, la app se queda con la elección más nueva; `accessory`, opcional, `null`
    o `lentes`, `bufanda`, `gorro` o `corona` (un look de antes de los accesorios no lo trae). Un tema, una mascota o
    un accesorio que el jugador no tiene (el logro que lo abre no está en `achievements`, o su compra no está en
    `purchases`) no da 400: se guarda `atlas`, `peuco` o `null` en su lugar, después de revisar las compras, y la
    respuesta lo trae. Que la pista
    de la medalla exista y tenga grado necesita el contenido, y no se rechaza: al guardar se calcula la medalla que el
    progreso respalda y, si no la respalda, el ranking muestra `null` (el contenido puede cambiar sin que el jugador
    haga nada).
  - `purchases`: lo comprado en la tienda, `artículo` → `{at, price}` (la fecha y hora ISO de la compra y lo que
    costó). Los artículos son los accesorios `lentes` (40), `bufanda` (50), `gorro` (60) y `corona` (120). También se
    acepta `holograma`, el tema que se vendía hasta diciembre de 2026: su compra guardada queda, pero no cuenta como
    gastada (quien lo compró recupera sus monedas) y no se puede volver a comprar. Otra clave se rechaza.
  - `reading`: los ajustes de lectura, `{size, motion, contrast, at}`: `size` es `normal`, `large` o `xlarge` (el tamaño
    del texto), `motion` es `auto` (según el sistema), `reduce` o `full` (reducir movimiento: sí o no), `contrast`,
    opcional, es `auto` (según el sistema), `more` (alto contraste) o `normal`, y `at` la fecha y hora ISO en que se
    eligieron (hasta 40 caracteres): al fusionar dos dispositivos, la app se queda con lo más nuevo.
  - `keyboard`: la distribución del teclado de la mecanografía, `{layout, at}`: `layout` es `latam` (Latinoamérica) o
    `es` (España) y `at` la fecha y hora ISO en que se eligió (hasta 40 caracteres); al fusionar, gana lo más nuevo.

  Con los talleres y la certificación, tres más, también opcionales (las claves son ids en kebab-case de hasta 100
  caracteres, y cada campo admite hasta 200 entradas):
  - `workshops`: los talleres empezados, `id` → `{steps, at, doneAt?}`: los pasos aprobados (1 a 100, siempre los
    primeros), cuándo se aprobó el primero y, al terminarlo, cuándo se aprobó el último.
  - `exams`: el examen de la certificación de cada pista, `pista` → `{best, total, lastDay, passedAt?}`: la mejor nota
    (no más que `total`, de 1 a 100), el último día en que se rindió (`"AAAA-MM-DD"`) y cuándo se aprobó.
  - `certificates`: los certificados reclamados, `pista` → `{at, name}`. `name` es el nombre que va en el
    certificado: de 2 a 60 caracteres, sin caracteres de control ni espacios de sobra. Cada uno pide su examen
    aprobado (`exams.<pista>.passedAt`): si no, 400.
- **Certificados**: el navegador decide cuándo se puede reclamar y lo anota en `certificates`; el servidor no le cree
  al botón. `POST /api/certificates/` mira el progreso que tiene guardado y el contenido de la pista, y solo entonces
  emite un `Certificate` con un código al azar (uno por jugador y pista). La nota del examen la corrige el navegador,
  así que el servidor solo puede rechazar lo que se contradice: un examen con `passedAt` y una nota que no aprueba. La
  fecha del certificado es la del reclamo (`certificates.<pista>.at`) si pudo ocurrir, entre el día en que salió la
  certificación (`CLAIMS_SINCE`) y el momento de la emisión; si no, la de la emisión. Los talleres que pide cada pista, el largo del examen y el del nombre están escritos en
  los dos lados (`progress/certification.py`, `frontend/src/workshops/list.ts` y `frontend/src/core/exams.ts`);
  `progress/tests/fixtures/certificacion.json`, que corren las pruebas de los dos, los ata. En el admin se ven y se
  pueden borrar (eso anula el código), no editar.
- **Monedas y compras**: las monedas no se guardan, se calculan (`progress/economy.py`, la misma cuenta que
  `frontend/src/core/coins.ts`; los casos de `progress/tests/fixtures/economia.json` los corren las pruebas de los dos
  lados). Saldo = ganado menos gastado: ganado es 1 por estrella de nivel jugado (no saltado) y de puzzle, 5 por
  misión cumplida (`monthly`) y 10 por grado de medalla; gastado es la suma de los `price` de `purchases`. Al guardar,
  con la fila del jugador bloqueada, las compras viejas se conservan tal como estaban (su fecha y su precio) y a cada
  compra nueva se le cobra lo que cuesta hoy (`price` queda con ese número, mande el cliente el que mande) mientras lo
  gastado no pase de lo ganado; la que no alcanza **se quita y el resto del progreso se guarda igual**. Las compras
  nunca dan 400: un rechazo dejaba sin guardar también la XP, los niveles y la racha, y como el navegador vuelve a
  mandar la compra, también todos los guardados siguientes. La respuesta trae lo que se guardó y la app lo adopta
  (`adoptSaved` en `frontend/src/core/game.ts`). Las compras viejas no se revisan otra vez: si el contenido cambia y
  lo ganado baja de lo gastado, lo comprado sigue siendo del jugador. Los precios y lo que abre cada tema y mascota
  están escritos en los dos lados; `progress/tests/fixtures/catalogo.json`, que corren las pruebas de los dos, los
  ata.
- **Borrar la cuenta** (#181, «Borrar mi cuenta» en el perfil): pide la contraseña, porque una sesión abierta en un
  computador compartido no alcanza para borrar lo de otro. Los fallos suman en el contador del login de ese nombre: 8 en
  10 minutos bloquean las dos rutas, así que quien bloquea el login de un nombre (adivinando su contraseña) también le
  impide borrar esa cuenta durante esos 10 minutos. Se borran el usuario y lo que cuelga de él (el progreso, las subidas de XP del
  ranking, los certificados, cuyos códigos pasan a dar 404, y todo lo de la racha con amigos: para los demás es como si
  los hubiera dejado). La sesión del pedido se borra; las de otros dispositivos quedan sin usuario y Django las trata
  como anónimas, pero sus filas siguen en `django_session` hasta que corre `clearsessions`. Un guardado del progreso
  que estaba en vuelo al borrarla responde 401, como sin sesión. El nombre queda libre. Las listas del ranking en caché
  se vacían al tiro, pero la caché es de cada proceso: con varios workers, los demás pueden mostrar el nombre hasta
  30 s. Lo jugado en el navegador la app lo borra también, salvo que se desmarque la casilla; si queda, la próxima
  cuenta que entre en ese navegador se lo lleva (decisión provisional, #181).
- **Ranking**: a igual XP gana quien llegó primero (en `all`, quien alcanzó esa XP antes; en `week`, el de la
  última subida más temprana). Quien tiene 0 XP en el periodo no aparece; `me` solo viene con sesión y XP mayor que 0.
  Para sacar a alguien del ranking, se desactiva su usuario en el admin. La lista de cada periodo puede tener hasta
  30 s de atraso (se guarda en caché); `me` se calcula siempre en el momento. `medal` es la que el jugador destaca
  (`look.medal`) con el grado que respaldan sus niveles guardados: se calcula al guardar el progreso, y si no la
  respaldan (o no destaca ninguna) va `null`. La app no muestra una medalla de una pista o un grado que no conoce.
- **Racha con amigos** (`friends/`; el diseño y lo que se quiere evitar, en
  `docs/superpowers/specs/2026-12-22-racha-con-amigos-design.md`): todo pide sesión (401 sin ella) y cada cambio contesta la
  lista entera al día. Las reglas están en `friends/service.py`, y toda consulta parte de las amistades propias. `requests`
  son quienes usaron el código propio y esperan respuesta; `sent`, las solicitudes propias, **sin nombre** hasta que las
  acepten. `days` son los días seguidos en que los dos mantuvieron su racha, desde que aceptaron y **hasta ayer** (el día del
  servidor, `DJANGO_TIME_ZONE`): se calculan al mirar con `streak` y `freezes` de los dos progresos (`friends/streak.py`),
  así que no hay un contador que corregir cuando alguien sube tarde. La racha del otro se mira una sola vez por día y queda
  en `DailyStreak`: mirar la lista a cada rato no dice a qué hora juega. Los ids son UUID que no se adivinan: el de una
  solicitud sale del código y de la clave del servidor, para reconocer a quien lo repite, y los demás, al azar. Una cuenta
  desactivada desaparece de las listas; borrarla borra lo suyo. Con `DJANGO_FRIEND_STREAK=0` todas sus rutas responden 404
  `{"error": "Este servidor no tiene la racha con amigos."}`, antes de mirar la sesión (también sin ella), y la app no la muestra. Un método que la ruta no acepta sigue
  dando 405. Lo guardado queda, y lo que vence mientras tanto lo borra igual `clear_expired_invites`. Cada cuenta puede
  decir «No quiero compartir mi racha» (`opt-out/`, `FriendOptOut`): se borran todas sus amistades y solicitudes, también
  las vencidas, su código y la racha que los demás veían de ella hoy, sin avisarle a nadie; los bloqueos quedan. Para los
  demás es igual que si los hubiera dejado, y su código viejo responde lo mismo que uno mal escrito. Mientras siga así no
  puede crear ni usar códigos (409), y volver a compartir no devuelve nada de antes.
- **Contenido**: cada pista tiene exactamente la forma de `Track` en `src/core/types.ts`, con las claves en el orden
  del tipo. Los opcionales vacíos no se mandan (`hint`, `code`, `placeholder`, `caseSensitive` falso,
  `minAccuracy`, `feedback`, `lineFeedback`) y `boss` solo va cuando es `true`. La lista completa pesa cientos de KB:
  conviene que nginx la comprima, o pedir el resumen y después cada pista por su id.
- **La animación de la lección**: cada nivel puede traer `demo`, después de `lesson` (las semillas la traen en
  todos): `{kind, …, steps: [{…, say}]}`, con la forma de `Demo` en `src/core/types.ts` y docs/CONTENIDO.md, «La
  animación». Las claves de cada objeto van en el orden del tipo y las de `vars`, `set` y `move` por largo y después
  por bytes (el orden de jsonb), con cualquier base. El resumen no la trae.
- **Comentarios por respuesta**: un ejercicio `choice` puede traer `feedback` y uno `bug`, `lineFeedback`, después de
  `answer`: `{"1": "texto"}`, con el índice (como texto, `"0"`, `"1"`, …) de una opción o línea **incorrecta** y el
  comentario que se muestra al elegirla. El índice existe y no es el de la respuesta; las claves van en orden numérico.

## El contenido

Las **semillas** viven en `content/seeds/`: un `<pista>.json` por pista (el mismo objeto que da la API) y
`order.json` con los ids de las pistas en orden. Están escritas como `JSON.stringify(pista, null, 2)` más un salto
de línea final, así que importar y volver a exportar da los mismos bytes.

```bash
.venv/bin/python manage.py import_content [--dir CARPETA] [--if-changed | --if-empty]
.venv/bin/python manage.py export_content [--dir CARPETA] [--from-import NÚMERO]
```

- `import_content` **sincroniza**: crea y actualiza lo que está en las semillas y borra lo que ya no está, todo en
  una transacción. Si algo no valida, no cambia nada y dice dónde está cada problema. Un nivel se reconoce por su id
  dentro de la pista (si cambia de mundo, conserva su fila); un ejercicio, por su posición en el nivel. Cada
  importación queda anotada (`ContentImport`, en el admin) con la huella de sus semillas; si pisa algo que no venía
  de las semillas de la importación anterior (cambios del admin), lo guarda en esa fila. Se recuerdan las 10 últimas.
  `--if-changed` importa solo si las semillas cambiaron desde la última importación (una base vacía, siempre): es lo
  que corre el contenedor al arrancar. `--if-empty` no hace nada si ya hay alguna pista.
- `export_content` escribe la base en las semillas y borra el archivo de una pista que ya no existe. Por eso no
  escribe en una carpeta que tiene archivos `.json` pero no `order.json`: un `--dir` equivocado no pisa ni borra nada.
  Con `--from-import N` escribe, en vez de la base, lo que guardó la importación N.

Para editar contenido:

1. Editar en el admin (`/admin/`): pistas con sus mundos, mundos con sus niveles, niveles con sus ejercicios. Los
   campos propios de cada tipo de ejercicio van en `datos`, en JSON; la ayuda del campo dice cuáles son. La animación
   de la lección va en el campo `animación` del nivel, también en JSON.
2. `manage.py export_content` y revisar el diff de `content/seeds/`.
3. Hacer commit de las semillas.
4. Correr la puerta del frontend (`npm run verificar`): el admin revisa la forma, las respuestas y que el par alcance
   para la solución, pero **solo el motor de Vim en TypeScript puede ejecutar la solución de un reto de Vim**. Después
   de editar retos de Vim, la puerta es la que dice si se resuelven. Con las animaciones pasa lo mismo: el admin
   revisa su forma, y la puerta, lo que nombra cada paso y las teclas de las de Vim.

Los ids de pistas y niveles son parte de la clave del progreso guardado (`pista/nivel`): no se renombran.

La API guarda en la caché cada respuesta del contenido ya armada, junto a la **versión del contenido**, una fila en la
base que cambia con cada `save()` o `delete()` de una pista, mundo, nivel o ejercicio (`content/version.py`). Por eso
lo editado en el admin o importado se ve en la petición siguiente, en todos los workers: cada uno compara la versión
de la base con la de lo que guardó. Un cambio que no pasa por `save()` ni `delete()` (SQL a mano, `QuerySet.update()`)
no cambia la versión: se ve recién con el cambio siguiente, o después de reiniciar el backend.

## Variables de entorno

| Variable | Para qué | Por omisión |
|---|---|---|
| `DJANGO_SECRET_KEY` | Clave para firmar sesiones. Sin `DJANGO_DEBUG`, el servidor no arranca si falta, tiene menos de 50 caracteres o empieza con `cambia` (la del ejemplo); los comandos como `migrate` sí corren. | Una fija e insegura solo con `DJANGO_DEBUG=1`. |
| `DJANGO_DEBUG` | `1` para desarrollo. | Apagado. |
| `DJANGO_ALLOWED_HOSTS` | Nombres con que se llega al servidor, separados por coma (lo que nginx pasa en `Host`). | Con `DEBUG`: `localhost`, `127.0.0.1`. |
| `DJANGO_CSRF_TRUSTED_ORIGINS` | Orígenes completos, separados por coma (`https://poliglota.example`). Hace falta detrás de un proxy con HTTPS. | Ninguno. |
| `DJANGO_SECURE_COOKIES` | Cookies de sesión y CSRF solo por HTTPS, y HSTS de un año. Apagarlo (`0`) para probar sin HTTPS fuera de `localhost`. | Encendido sin `DEBUG`. |
| `DJANGO_BEHIND_HTTPS_PROXY` | `1` detrás de un proxy que termina el HTTPS: Django cree en su `X-Forwarded-Proto: https`. Solo si ese proxy pisa siempre la cabecera. | Apagado. |
| `DJANGO_TIME_ZONE` | Zona horaria (la semana del ranking empieza el lunes a las 00:00 en ella). | `America/Santiago` |
| `DJANGO_FRIEND_STREAK` | `0` apaga la racha con amigos (una instalación escolar, por ejemplo): sus rutas responden 404 y la app no la muestra. Lo guardado no se borra; al encenderla vuelve como estaba. | Encendida. |
| `DJANGO_TRUST_X_REAL_IP` | `1` para contar los límites de registro por la IP de `X-Real-IP`, que el nginx de este repo pisa con la de la conexión. Solo si al backend no se llega sin pasar por ese nginx (en `compose.yaml` está en `1` y el backend no tiene puerto publicado). | Apagado. |
| `POSTGRES_HOST` | Si está, se usa PostgreSQL; si no, SQLite en `backend/db.sqlite3`. | — |
| `POSTGRES_PORT`, `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD` | La conexión a PostgreSQL. | `5432`, `poliglota`, `poliglota`, vacía. |
| `POSTGRES_SSLMODE`, `POSTGRES_SSLROOTCERT` | El `sslmode` y el certificado raíz que usa libpq. Con un host de Supabase, `POSTGRES_SSLMODE` es obligatorio y cifrado (`require`, `verify-ca` o `verify-full`), y el puerto 6543 se rechaza (ver «Con Supabase»). | Los de libpq. |

## El contenedor

`Dockerfile` (`python:3.13.18-slim`, versión fija; usuario sin privilegios) instala las dependencias y corre
`collectstatic` al construirse; `entrypoint.sh` corre `migrate_locked` (reintenta un minuto mientras PostgreSQL arranca),
`import_content --if-changed` y después gunicorn en el puerto 8000, con su archivo de latido en `/dev/shm`. nginx,
delante, le pasa `/api/`, `/admin/` y `/static/`. gunicorn arranca con un worker; para más, `WEB_CONCURRENCY` (o
`GUNICORN_CMD_ARGS`), sabiendo que los límites de intentos se cuentan por worker (ver «Límites»).

Con PostgreSQL, cada conexión tiene 5 s para conectarse y cada consulta 10 s (`OPTIONS` en `config/settings.py`): una
base colgada no traba a un worker hasta que gunicorn lo mate. `manage.py migrate_locked` es `migrate` sin ese tope
(una migración que crea un índice sobre una tabla grande puede tardar más) y bajo un candado de PostgreSQL
(`pg_advisory_lock`): si varias réplicas arrancan juntas, migra una, las demás esperan (hasta `--wait`, 600 s por
omisión) y después no tienen nada que aplicar. En SQLite es un `migrate` normal.

## Despliegue en internet

`compose.yaml` sirve todo por http en el puerto 8080, abierto solo en esta máquina (`127.0.0.1`; `POLIGLOTA_BIND`
lo cambia): está pensado para correrlo en local o detrás de un proxy en el mismo servidor. Para publicarlo:

1. **HTTPS delante.** Un proxy con TLS (Caddy, nginx, Traefik o el balanceador del proveedor) atiende el 443,
   redirige el 80 a https y le pasa todo a `127.0.0.1:8080`. Ese proxy tiene que **pisar** `X-Forwarded-Proto` con el
   esquema real (nunca dejar pasar el que mande el cliente) y agregar la IP del jugador a `X-Forwarded-For` (Caddy y
   Traefik lo hacen solos; en nginx, `proxy_set_header X-Forwarded-Proto $scheme;` y
   `proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;`). El nginx de la app les cree esas dos cabeceras
   solo a conexiones desde la misma máquina o una red privada (127/8, 10/8, 172.16/12, 192.168/16): así los límites
   cuentan por jugador y Django sabe que el jugador entró por https. Si el proxy está en otra máquina,
   `POLIGLOTA_BIND` con la IP privada por la que llega, nunca el 8080 abierto a internet: Docker abre sus puertos por
   encima del firewall del sistema. Si en esa red privada hay máquinas ajenas, dejar en `set_real_ip_from` y `geo`
   de `frontend/nginx.conf` solo la IP del proxy.
2. **Las variables**, en `.env`, además de `DJANGO_SECRET_KEY` (al menos 50 caracteres al azar) y
   `POSTGRES_PASSWORD`:

   ```bash
   DJANGO_ALLOWED_HOSTS=poliglota.example
   DJANGO_CSRF_TRUSTED_ORIGINS=https://poliglota.example
   DJANGO_SECURE_COOKIES=1        # cookies solo por https y HSTS de un año
   DJANGO_BEHIND_HTTPS_PROXY=1    # Django cree en el X-Forwarded-Proto del proxy
   POLIGLOTA_PUBLIC_ORIGIN=https://poliglota.example   # al construir la app: og:image completa y sitemap.xml
   ```

   `POLIGLOTA_PUBLIC_ORIGIN` no es del backend: la toma el build de la app (`compose.yaml` la pasa como `args` del
   frontend, así que se aplica con `docker compose up -d --build frontend`). Con ella, la imagen de un enlace
   compartido (`og:image`, `twitter:image` de `frontend/index.html`) va con la dirección completa, que piden X,
   LinkedIn y Facebook; sin ella, con ruta relativa. Solo esquema y dominio: otra cosa corta el build.

   También hace falta para que un buscador encuentre las páginas de las pistas: con ella el build escribe
   `sitemap.xml`, lo anuncia en `robots.txt` y pone en cada página su dirección canónica. Sin ella, las páginas
   están igual, pero sin sitemap: el build no inventa un dominio. Una vez publicada, la dirección
   `https://<dominio>/sitemap.xml` se da de alta en Google Search Console y en Bing Webmaster Tools.

   HSTS no se deshace con un cambio de configuración: durante un año el navegador no vuelve a entrar por http a ese
   dominio. Encender `DJANGO_SECURE_COOKIES` cuando el HTTPS ya funciona. Una variable nueva en `.env` llega al
   backend solo si `compose.yaml` la nombra en `environment`.
3. **El admin** no queda abierto a internet. En `frontend/nginx.conf`, dentro de `location ^~ /admin/` (vale también
   para su login, que va adentro): `allow 203.0.113.7; deny all;` con las IP de quienes editan, o una contraseña
   antes de llegar a Django (`auth_basic` con un `htpasswd`). Después, `docker compose up -d --build frontend`. Un
   `location /admin/` aparte no sirve: las location con regex le ganan. El bloqueo por intentos de la API no cubre el
   login del admin; ahí solo frena el límite por IP de nginx.
4. **El superusuario**, con una contraseña larga, única y guardada en un gestor de contraseñas:
   `docker compose exec backend python manage.py createsuperuser`. Ni el usuario ni la contraseña van al repo.
5. **Revisar** con `docker compose exec backend python manage.py check --deploy`. Quedan tres avisos esperables:
   `SECURE_SSL_REDIRECT` (la redirección la hace el proxy) y `SECURE_HSTS_INCLUDE_SUBDOMAINS` / `SECURE_HSTS_PRELOAD`
   (los decide quien maneja el dominio entero). `check --deploy` no ve el proxy: que el HTTPS llegue a Django se
   comprueba con `curl -sI https://poliglota.example/api/csrf/`, que tiene que traer `Strict-Transport-Security`.
6. **Respaldos** desde el primer día (abajo).

### Con Supabase

[Supabase](https://supabase.com) es un PostgreSQL alojado: el backend se conecta como a cualquier otro, y
`compose.supabase.yaml` cambia el PostgreSQL del contenedor por el de Supabase. El resto (nginx, Django, la
actualización con `git pull`) no cambia.

Django no entra como `postgres` ni crea sus tablas en `public`. Supabase publica `public` en su API REST, y lo que
`postgres` crea ahí queda con todos los permisos para los roles `anon` y `authenticated`: `auth_user` (con los hashes
de las contraseñas) y `django_session` quedarían al alcance de cualquiera con la clave pública del proyecto. Por eso
`backend/supabase/crear.sql` crea un rol `poliglota` sin privilegios especiales, dueño de un esquema `poliglota`
que la API no publica y al que `anon` y `authenticated` no entran. El rol tampoco ve lo de Supabase (auth, storage…).

1. **El proyecto**, en el panel de Supabase, en la región más cercana al servidor del backend.
2. **El rol y el esquema**, una vez: correr `backend/supabase/crear.sql` en el editor SQL del panel (o con el
   conector de Supabase). El rol queda sin contraseña.
3. **La contraseña**, en el servidor: `python3 backend/supabase/clave.py`. Escribe una línea `alter role … password
   'SCRAM-SHA-256$…'` para pegar en el editor SQL (lleva el verificador, no la contraseña: el panel, su historial y
   los logs de la base no la ven) y la contraseña para `POSTGRES_PASSWORD`. Correrlo de nuevo la cambia.
4. **`.env`**: descomentar las líneas de Supabase de `.env.example`. `COMPOSE_FILE` suma `compose.supabase.yaml` a
   todo `docker compose`; `POSTGRES_HOST` es el host del «Session pooler» (botón «Connect» del panel, del tipo
   `aws-1-us-east-1.pooler.supabase.com`: el índice no se deduce de la región); `POSTGRES_USER`,
   `poliglota.<ref del proyecto>`; `POSTGRES_SSLMODE=verify-full`.
5. `docker compose up -d --build`: el backend migra y carga el contenido en Supabase al arrancar. Después, el
   superusuario como en el paso 4 de arriba. En el panel, las tablas están en el esquema `poliglota`.

**La conexión.** El pooler compartido en modo sesión (puerto 5432) llega por IPv4, que es lo que tiene la red de
Docker; la conexión directa (`db.<ref>.supabase.co`) es solo IPv6 salvo que el proyecto pague la dirección IPv4. El
modo transacción (puerto 6543) no sirve y `config/settings.py` no arranca con él: reparte las transacciones de una
sesión entre conexiones distintas, y el candado de `migrate_locked` y lo que fija para su sesión quedarían en una
conexión que después usa otro cliente. El pooler tampoco le pasa a PostgreSQL las `options` de la conexión, así
que con Supabase el backend no las manda: el tope de 10 s por consulta y el esquema los fija el rol (`crear.sql`).

**El cifrado.** Supabase está en internet, así que con un host de Supabase el backend no arranca sin
`POSTGRES_SSLMODE` cifrado. `verify-full` cifra y comprueba que el servidor sea Supabase, con su certificado raíz:
`backend/supabase/prod-ca-2021.crt` («Supabase Root 2021 CA», vence el 26 de abril de 2031; SHA-256
`80:70:25:AD:50:D4:ED:21:9D:2C:9C:7D:29:9C:00:4F:82:4E:B0:0C:F7:F6:5A:FE:F6:07:D0:7B:72:E6:CA:FA`, el mismo que
baja el panel en «Database», «SSL Configuration»). Va dentro de la imagen del backend. Si `verify-full` no conecta
por el certificado, `POSTGRES_SSLMODE=require` cifra igual, pero sin comprobar el nombre del servidor.

**Respaldos.** Supabase respalda según el plan; uno propio, fuera de Supabase, igual hace falta. El servicio
`respaldo` (solo con `compose.supabase.yaml`) corre `pg_dump` del esquema `poliglota` con la misma conexión:

```bash
docker compose run --rm -T respaldo > poliglota-$(date +%F).dump
```

Para restaurar (pisa las tablas del esquema, no el esquema mismo):

```bash
docker compose stop backend
docker compose run --rm -T --entrypoint pg_restore respaldo -d postgres --clean --if-exists --schema=poliglota < poliglota-AAAA-MM-DD.dump
docker compose start backend
```

El hook `post-merge` (abajo) hace su respaldo local con el mismo servicio.

**Lo demás.** Los tests no corren contra Supabase (el rol no puede crear la base `test_…`): van en SQLite o en un
PostgreSQL propio. En el plan gratis, Supabase pausa un proyecto sin actividad. La API REST de Supabase (la Data
API) no publica el esquema `poliglota`; si la app no la usa para nada, se puede apagar en el panel («Settings»,
«Data API»).

### Respaldos de PostgreSQL

Con el PostgreSQL de compose (con Supabase, ver arriba), las cuentas, el progreso, el ranking y lo editado en el
admin viven solo en el volumen `db-data` (`docker compose down -v` lo borra). Un respaldo diario, guardado
**fuera** de ese servidor:

```bash
docker compose exec -T db pg_dump -U poliglota -Fc poliglota > poliglota-$(date +%F).dump
```

`-T` es necesario: con terminal, Docker corrompe el archivo. En `cron`, desde la carpeta del repo y con `%` escrito
`\%`; los viejos se borran con `find … -name '*.dump' -mtime +30 -delete`. Para restaurar (pisa la base entera):

```bash
docker compose stop backend
docker compose exec -T db pg_restore -U poliglota -d poliglota --clean --if-exists < poliglota-AAAA-MM-DD.dump
docker compose start backend
```

Un respaldo que nunca se restauró no está probado: restaurar uno de vez en cuando en otra máquina.
`postgres:18-alpine` recibe solas las versiones menores; para pasar a la 19 hay que respaldar, crear un volumen nuevo
y restaurar (el formato de los datos cambia entre versiones mayores).

### Actualizar y volver atrás

1. Un respaldo (arriba).
2. `git pull` y `docker compose up -d --build`. El backend migra y carga el contenido nuevo al arrancar (abajo).
   Mientras se reinicia, la API responde 502: la app sigue funcionando sola (lo jugado se guarda en el navegador) y
   el progreso sube con el siguiente cambio del jugador.
3. `docker compose ps` (el backend tiene que quedar `healthy`) y `docker compose logs --tail 50 backend`.

**Solo con `git pull`**: en el servidor, una vez, `git config core.hooksPath scripts/hooks`. Desde entonces, cada
`git pull` que trae cambios corre `scripts/hooks/post-merge`: un respaldo local de la base (en `respaldos/`, los 5
últimos; si falla, no actualiza) y `docker compose up -d --build`. No reemplaza el respaldo diario fuera del
servidor. Se apaga con `git config --unset core.hooksPath`; en una máquina de desarrollo, no se activa.

Para volver atrás, `git checkout` de la versión anterior y `docker compose up -d --build`. Si la versión nueva
migró, el código viejo puede no entender la base: antes de cambiar el código, deshacer la migración
(`docker compose exec backend python manage.py migrate <app> <migración anterior>`) o, si no es reversible,
restaurar el respaldo del paso 1 (se pierde lo guardado después). Una migración que borra o renombra columnas va en
dos versiones: primero el código que ya no las usa, después la migración.

**La app instalada y el caché.** La app deja una copia en cada dispositivo (`sw.js`, el service worker de
`frontend/src/pwa/`), y no hay que hacer nada para que se actualice: con conexión, abrirla o recargarla trae siempre lo
publicado, y la copia se renueva sola por detrás. A quien la tenga abierta le aparece «Hay una versión nueva» con un
botón, a lo más una hora después de que vuelva a mirarla. Lo que importa si se pone otro servidor o un CDN delante:

- `sw.js`, `manifest.webmanifest` y la página van sin caché largo (`no-cache`, como en `frontend/nginx.conf`); solo
  `/assets/` se guarda para siempre.
- Al volver a una versión anterior a esta función, `sw.js` deja de existir: con conexión todos ven la versión publicada;
  sin conexión, quien ya la tenía abre la última que guardó. Para borrar también esa copia hay que publicar, una vez, un
  `sw.js` que se retire solo:

  ```js
  self.addEventListener('install', () => self.skipWaiting());
  self.addEventListener('activate', (e) => e.waitUntil((async () => {
    for (const name of await caches.keys()) if (name.startsWith('poliglota ')) await caches.delete(name);
    await self.registration.unregister();
  })()));
  ```

  El progreso no se toca: no vive en ese caché.

**Volver a una versión sin la racha con amigos.** Las migraciones de `friends` solo crean tablas propias, y `migrate friends
zero` las quita (con las rachas compartidas y los bloqueos) sin tocar cuentas ni progreso. Tiene que correrlo el código nuevo: el
anterior no conoce `friends` y responde «No installed app with label 'friends'». Y va con el backend detenido, porque en los
dos órdenes hay un rato en que borrar una cuenta en el admin da error: con el código nuevo y sin las tablas, falla siempre;
con el código anterior y las tablas puestas, falla si la cuenta tiene filas ahí.

```bash
docker compose stop backend
docker compose run --rm -e POLIGLOTA_MIGRATE_ON_START=0 backend python manage.py migrate friends zero
git checkout <versión anterior> && docker compose up -d --build
```

A una versión que tiene la racha pero no «No quiero compartir mi racha» (anterior al Loop 172), igual, con `migrate friends
0001_initial` en vez de `zero`: quita solo `FriendOptOut`, y las cuentas que no compartían vuelven a poder hacerlo.

**Varias réplicas del backend** (`docker compose up -d --scale backend=3`; nginx reparte entre ellas): el
entrypoint migra con `migrate_locked`, así que migra una y las demás esperan el candado. Quien prefiera migrar a mano
antes de levantarlas pone `POLIGLOTA_MIGRATE_ON_START=0` en `.env` y, en cada actualización:

```bash
docker compose run --rm backend python manage.py migrate_locked
docker compose run --rm backend python manage.py import_content --if-changed
```

### El contenido en producción

Con servidor, la app muestra el contenido de la base (el empaquetado se usa solo sin servidor). El contenido de una
versión nueva **llega solo**: al arrancar, el contenedor importa las semillas si cambiaron desde la última
importación (`import_content --if-changed`). Si no cambiaron, no importa nada, así que reiniciar no pisa lo editado
en el admin. Con varias réplicas, importa una y las demás esperan su candado.

Lo editado en el admin de producción sí se pisa cuando llega una versión con semillas nuevas: importar sincroniza y
borra lo que no está en ellas. No se pierde: la importación lo guarda y el log del backend dice en qué número
(«lo guardé en la importación N»; también se ve en el admin, en «Importaciones del contenido»). Para llevarlo al repo
(el contenedor no puede escribir en sus propias semillas), exportarlo y seguir los pasos de «El contenido»: revisar
el diff, la puerta y commit. Mejor aún, exportar antes de actualizar:

```bash
docker compose exec backend python manage.py export_content --dir /tmp/semillas                 # antes de actualizar
docker compose exec backend python manage.py export_content --from-import N --dir /tmp/semillas  # después
docker compose cp backend:/tmp/semillas/. backend/content/seeds/
```

Para forzar una importación (por ejemplo, para deshacer cambios del admin): `docker compose exec backend python
manage.py import_content`.

### Logs y mantención

- `docker compose logs -f frontend`: los accesos (nginx), con la IP de cada jugador. `docker compose logs -f
  backend`: los errores de Django con su traza, y gunicorn. Docker guarda hasta 5 archivos de 10 MB por servicio.
- Nadie avisa de un error 500: queda solo en el log del backend.
- `docker compose exec backend python manage.py clearsessions` una vez por semana (en `cron`): borra de la base las
  sesiones vencidas, que si no se acumulan. Lo mismo con `clear_expired_invites`: los códigos (7 días) y las solicitudes
  (14 días) de la racha con amigos que vencieron. Ya no se ven ni sirven, pero dicen quién quiso compartir con quién.
  También borra las rachas del día (`DailyStreak`) de días pasados.

### Límites

- **Login**: 8 fallos con un mismo nombre (sin importar mayúsculas, como las compara la base: «ſara» y «Sara» cuentan
  para «sara») en 10 minutos lo bloquean hasta que se cumplen
  los 10 minutos: responde 429 sin mirar la contraseña. Un login correcto borra la cuenta de fallos. El precio: quien
  quiera puede dejar a otro jugador sin entrar 10 minutos. Que el contador pliegue como la base lo comprueba una
  prueba carácter por carácter (`test_every_character_the_database_joins_shares_the_count`) contra la base de las
  pruebas: con `POSTGRES_HOST` mide el PostgreSQL de verdad, cuyo UPPER cambia con la libc de la imagen.
- **Registro**: 10 cuentas por hora desde una misma IP; los registros rechazados no cuentan. La IP es
  `REMOTE_ADDR`, que detrás de un proxy es la del proxy (el cupo sería de todo el sitio), salvo con
  `DJANGO_TRUST_X_REAL_IP=1`: entonces es la de `X-Real-IP`, que pone el nginx de la app (la del jugador, también
  detrás del proxy con TLS del paso 1).
- **Guardados**: 20 `PUT /api/progress/` cada 10 s por jugador; pasado eso, 429 con `Retry-After` (la app sube 800 ms
  después del último cambio: jugando no se acerca).
- **Certificados**: 30 `POST /api/certificates/` por minuto por jugador (la pantalla del certificado pide uno cuando
  el progreso guardado ya tiene el reclamo, y no vuelve a pedirlo).
- **Racha con amigos** (`friends/service.py`): 10 códigos usados cada 10 minutos por jugador, buenos o malos, y 30 de los
  demás cambios por minuto; pasado eso, 429 con `Retry-After`. Además, 5 rachas compartidas y 5 solicitudes sin responder por
  persona; un código vence a los 7 días y una solicitud a los 14. Un código de alguien que te bloqueó hace las mismas
  consultas que uno que no existe, para que la demora no los distinga; lo que queda es esperar el candado si esa persona está
  cambiando algo en ese instante.
- Estos contadores viven en la memoria de cada proceso (`CACHES` en `config/settings.py`): con N workers de
  gunicorn el límite real es N veces el de arriba, y se pierden al reiniciar.
- **nginx**, por IP: el login y el registro de la API y el login del admin, 10 por minuto entre los tres (con una
  ráfaga de 5); el resto de la API, el admin y sus archivos, 10 por segundo (ráfaga de 30). Pasado eso responde 429;
  en `/api/`, con el mismo JSON de errores que Django.
- **XP** (`progress/store.py`): un `PUT /api/progress/` que sube la XP más de 3.000 sobre la guardada, o más de lo
  que queda del tope de 6.000 por hora, se guarda **recortado**: entra lo permitido y el resto llega en los guardados
  siguientes (la app reenvía siempre su XP). Así nadie queda trabado por haber jugado mucho sin conexión, y el ranking
  no se infla de golpe. La primera subida de una cuenta puede traer hasta 20.000 (quien jugó sin cuenta y después la
  crea) y no cuenta para el tope por hora. Un nivel da a lo más ~150 XP y una sesión de repaso ~100.
- **Tamaños**: cuerpos de más de 750 KB ni se leen (400); el progreso, hasta 640 KB (413); contraseñas de hasta 256
  caracteres.

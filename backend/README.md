# Backend de Políglota

Un servidor Django que le suma a la app tres cosas:

- **Cuentas** con sesión de Django (cookie, sin tokens) y el **progreso guardado en el servidor**, para jugar en
  varios dispositivos. El servidor guarda el `Progress` que manda el navegador tal cual, después de validarlo; juntar
  lo de dos dispositivos es trabajo del cliente.
- Un **ranking** de XP: el de la semana (desde el lunes a las 00:00 en `DJANGO_TIME_ZONE`) y el de siempre.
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

## La API

Todo es JSON y va bajo `/api/`, con la barra final. Los `POST` y `PUT` llevan la cabecera `X-CSRFToken` con el valor
de la cookie `csrftoken` (la cookie se lee desde JavaScript).

| Método y ruta | Respuesta |
|---|---|
| `GET /api/csrf/` | 204. Deja puesta la cookie `csrftoken`. |
| `GET /api/auth/me/` | `{"user": {"username": "ana"}}` o `{"user": null}`. |
| `POST /api/auth/register/` `{"username", "password"}` | 201 `{"user": {…}}` y la sesión iniciada; 400 `{"errors": {"username": […], "password": […]}}` con los validadores de Django, en español (contraseña de hasta 256 caracteres); 429 `{"errors": {"__all__": ["Demasiados registros desde esta conexión. Prueba más tarde."]}}` pasadas 10 cuentas en una hora desde la misma IP. |
| `POST /api/auth/login/` `{"username", "password"}` | 200 `{"user": {…}}`; 400 `{"errors": {"__all__": ["Usuario o contraseña incorrectos."]}}`; 429 `{"errors": {"__all__": ["Demasiados intentos. Espera 10 minutos."]}}` tras 8 fallos con ese nombre en 10 minutos. |
| `POST /api/auth/logout/` | 200 `{"user": null}`. |
| `GET /api/progress/` | `{"progress": <Progress o null>, "updated_at": <ISO o null>}`; 401 `{"error": "Inicia sesión para guardar tu progreso."}` sin sesión. |
| `PUT /api/progress/` `{"progress": <Progress>}` | 200 con la misma forma que el GET; 400 `{"errors": ["…"]}` si no es un `Progress` válido o si la XP sube más de lo que permiten los topes (ver «Límites»); 413 si el cuerpo pasa de 512 KB; 401 sin sesión. |
| `GET /api/leaderboard/?period=week\|all` | `{"period", "entries": [{"rank", "username", "xp"}], "me": {"rank", "xp"} \| null}`. Los 20 primeros; `week` por omisión. |
| `GET /api/tracks/` | `{"tracks": [Track, …]}` en el orden de la app, con `ETag` (y 304 con `If-None-Match`). |
| `GET /api/tracks/?summary=1` | `{"tracks": […]}`: las mismas pistas con sus datos y mundos, pero cada nivel es solo `{id, title, boss?, exerciseCount}` (sin lección ni ejercicios). Mismo orden; su propia `ETag` y 304. |
| `GET /api/tracks/<id>/` | `{"track": Track}`: una pista completa, igual que en la lista, con su `ETag` y 304; 404 `{"error": "No existe esa pista."}`. |

Detalles que importan al cliente:

- **CSRF**: pedir `/api/csrf/` antes del primer `POST`. Iniciar sesión o registrarse **cambia el token**: leer la
  cookie justo antes de cada petición, no guardarlo. Un fallo de CSRF responde 403 `{"error": "…"}`.
- **Progreso**: la validación sigue `Progress` de `src/core/game.ts` (version 1) y es estricta también adentro: un
  campo desconocido en cualquier objeto se rechaza. Además de los campos de siempre acepta, opcionales, `review`
  (la cola de repaso: `pista/nivel/hash` → `{box 1..5, due "AAAA-MM-DD", misses}`, hasta 5.000), `freezes` (0 a 2),
  `onboarded` (booleano) y `skipped` (booleano) en cada nivel. Cada vez que la XP guardada sube, se anota la
  diferencia: con eso se arma el ranking semanal. La XP tiene topes de subida (ver «Límites»): un guardado que los
  pasa responde 400 y no guarda nada.
- **Ranking**: a igual XP gana quien llegó primero (en `all`, quien alcanzó esa XP antes; en `week`, el de la
  última subida más temprana). Quien tiene 0 XP en el periodo no aparece; `me` solo viene con sesión y XP mayor que 0.
  Para sacar a alguien del ranking, se desactiva su usuario en el admin. La lista de cada periodo puede tener hasta
  30 s de atraso (se guarda en caché); `me` se calcula siempre en el momento.
- **Contenido**: cada pista tiene exactamente la forma de `Track` en `src/core/types.ts`, con las claves en el orden
  del tipo. Los opcionales vacíos no se mandan (`hint`, `code`, `placeholder`, `caseSensitive` falso,
  `minAccuracy`, `feedback`, `lineFeedback`) y `boss` solo va cuando es `true`. La lista completa pesa cientos de KB:
  conviene que nginx la comprima, o pedir el resumen y después cada pista por su id.
- **Comentarios por respuesta**: un ejercicio `choice` puede traer `feedback` y uno `bug`, `lineFeedback`, después de
  `answer`: `{"1": "texto"}`, con el índice (como texto, `"0"`, `"1"`, …) de una opción o línea **incorrecta** y el
  comentario que se muestra al elegirla. El índice existe y no es el de la respuesta; las claves van en orden numérico.

## El contenido

Las **semillas** viven en `content/seeds/`: un `<pista>.json` por pista (el mismo objeto que da la API) y
`order.json` con los ids de las pistas en orden. Están escritas como `JSON.stringify(pista, null, 2)` más un salto
de línea final, así que importar y volver a exportar da los mismos bytes.

```bash
.venv/bin/python manage.py import_content [--dir CARPETA] [--if-empty]
.venv/bin/python manage.py export_content [--dir CARPETA]
```

- `import_content` **sincroniza**: crea y actualiza lo que está en las semillas y borra lo que ya no está, todo en
  una transacción. Si algo no valida, no cambia nada y dice dónde está cada problema. Un nivel se reconoce por su id
  dentro de la pista (si cambia de mundo, conserva su fila); un ejercicio, por su posición en el nivel.
  `--if-empty` no hace nada si ya hay alguna pista: es lo que corre el contenedor al arrancar.
- `export_content` escribe la base en las semillas y borra el archivo de una pista que ya no existe. Por eso no
  escribe en una carpeta que tiene archivos `.json` pero no `order.json`: un `--dir` equivocado no pisa ni borra nada.

Para editar contenido:

1. Editar en el admin (`/admin/`): pistas con sus mundos, mundos con sus niveles, niveles con sus ejercicios. Los
   campos propios de cada tipo de ejercicio van en `datos`, en JSON; la ayuda del campo dice cuáles son.
2. `manage.py export_content` y revisar el diff de `content/seeds/`.
3. Hacer commit de las semillas.
4. Correr la puerta del frontend (`npm run verificar`): el admin revisa la forma, las respuestas y que el par alcance
   para la solución, pero **solo el motor de Vim en TypeScript puede ejecutar la solución de un reto de Vim**. Después
   de editar retos de Vim, la puerta es la que dice si se resuelven.

Los ids de pistas y niveles son parte de la clave del progreso guardado (`pista/nivel`): no se renombran.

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
| `DJANGO_TRUST_X_REAL_IP` | `1` para contar los límites de registro por la IP de `X-Real-IP`, que el nginx de este repo pisa con la de la conexión. Solo si al backend no se llega sin pasar por ese nginx (en `compose.yaml` está en `1` y el backend no tiene puerto publicado). | Apagado. |
| `POSTGRES_HOST` | Si está, se usa PostgreSQL; si no, SQLite en `backend/db.sqlite3`. | — |
| `POSTGRES_PORT`, `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD` | La conexión a PostgreSQL. | `5432`, `poliglota`, `poliglota`, vacía. |

## El contenedor

`Dockerfile` (`python:3.13.18-slim`, versión fija; usuario sin privilegios) instala las dependencias y corre
`collectstatic` al construirse; `entrypoint.sh` corre `migrate` (reintenta un minuto mientras PostgreSQL arranca),
`import_content --if-empty` y después gunicorn en el puerto 8000, con su archivo de latido en `/dev/shm`. nginx,
delante, le pasa `/api/`, `/admin/` y `/static/`. gunicorn arranca con un worker; para más, `WEB_CONCURRENCY` (o
`GUNICORN_CMD_ARGS`), sabiendo que los límites de intentos se cuentan por worker (ver «Límites»).

## Despliegue en internet

`compose.yaml` sirve todo por http en el puerto 8080: está pensado para correrlo en local. Para publicarlo:

1. **HTTPS delante.** Un proxy con TLS (Caddy, nginx, Traefik o el balanceador del proveedor) atiende el 443,
   redirige el 80 a https y le pasa todo al nginx de la app. Ese proxy tiene que **pisar** `X-Forwarded-Proto` con el
   esquema real, nunca dejar pasar el que mande el cliente. Si hay dos nginx en cadena, el de adentro tiene que
   reenviar el `X-Forwarded-Proto` del de afuera: su propio `$scheme` sería `http`.
2. **Las variables**, además de `DJANGO_SECRET_KEY` (al menos 50 caracteres al azar) y `POSTGRES_PASSWORD`:

   ```bash
   DJANGO_ALLOWED_HOSTS=poliglota.example
   DJANGO_CSRF_TRUSTED_ORIGINS=https://poliglota.example
   DJANGO_SECURE_COOKIES=1        # cookies solo por https y HSTS de un año
   DJANGO_BEHIND_HTTPS_PROXY=1    # Django cree en el X-Forwarded-Proto del proxy
   ```

   HSTS no se deshace con un cambio de configuración: durante un año el navegador no vuelve a entrar por http a ese
   dominio. Encender `DJANGO_SECURE_COOKIES` cuando el HTTPS ya funciona.
3. **El admin** no queda abierto a internet. En el nginx, un `location /admin/` limitado a las IP de quienes editan
   (`allow 203.0.113.7; deny all;`) o con contraseña antes de llegar a Django (`auth_basic` con un `htpasswd`). El
   bloqueo por intentos de la API no cubre el login del admin; ahí solo frena el límite por IP de nginx.
4. **El superusuario**, con una contraseña larga, única y guardada en un gestor de contraseñas:
   `docker compose exec backend python manage.py createsuperuser`. Ni el usuario ni la contraseña van al repo.
5. **Revisar** con `docker compose exec backend python manage.py check --deploy`. Quedan tres avisos esperables:
   `SECURE_SSL_REDIRECT` (la redirección la hace el proxy) y `SECURE_HSTS_INCLUDE_SUBDOMAINS` / `SECURE_HSTS_PRELOAD`
   (los decide quien maneja el dominio entero).

### Límites

- **Login**: 8 fallos con un mismo nombre (sin importar mayúsculas) en 10 minutos lo bloquean hasta que se cumplen
  los 10 minutos: responde 429 sin mirar la contraseña. Un login correcto borra la cuenta de fallos. El precio: quien
  quiera puede dejar a otro jugador sin entrar 10 minutos.
- **Registro**: 10 cuentas por hora desde una misma IP; los registros rechazados no cuentan. La IP es
  `REMOTE_ADDR`, que detrás de un proxy es la del proxy (el cupo sería de todo el sitio), salvo con
  `DJANGO_TRUST_X_REAL_IP=1`: entonces es la de `X-Real-IP`, que pone el nginx de la app.
- Los dos contadores viven en la memoria de cada proceso (`CACHES` en `config/settings.py`): con N workers de
  gunicorn el límite real es N veces el de arriba, y se pierden al reiniciar.
- **XP** (`progress/store.py`): un `PUT /api/progress/` que sube la XP más de 3.000 sobre la guardada, o más de lo
  que queda del tope de 6.000 por hora, se guarda **recortado**: entra lo permitido y el resto llega en los guardados
  siguientes (la app reenvía siempre su XP). Así nadie queda trabado por haber jugado mucho sin conexión, y el ranking
  no se infla de golpe. La primera subida de una cuenta puede traer hasta 20.000 (quien jugó sin cuenta y después la
  crea) y no cuenta para el tope por hora. Un nivel da a lo más ~150 XP y una sesión de repaso ~100.
- **Tamaños**: cuerpos de más de 600 KB ni se leen (400); el progreso, hasta 512 KB (413); contraseñas de hasta 256
  caracteres.

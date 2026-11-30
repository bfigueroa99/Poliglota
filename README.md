# Políglota

Una app para aprender **Vim**, **mecanografía**, **IA y agentes**, y lenguajes de programación (**Rust**,
**Python**, **JavaScript**, **TypeScript**, **Go**, **C**, **SQL** y **Bash**) jugando. Cada pista se divide en
mundos; cada mundo, en niveles con una lección corta y sus ejercicios; y cada mundo termina con un **jefe** que
repasa todo. Hay XP, rangos, estrellas, vidas, combos, una racha diaria con protectores, una meta diaria, logros,
un repaso espaciado de lo que costó, cuentas y un ranking semanal.

Contenido: 11 pistas, 55 mundos, 202 niveles y 1523 ejercicios, con más de 1500 explicaciones para las respuestas equivocadas típicas.

## Cómo se juega

- **Lección**: una idea por nivel, explicada en pocas líneas y con un ejemplo.
- **Ejercicios**: elegir la respuesta, completar el código, predecir la salida, ordenar líneas, encontrar la línea
  con el error, **retos en un editor Vim de verdad** dentro de la app (con el par de teclas, como en el golf) y
  **mecanografía** con un teclado en pantalla que muestra qué dedo usar.
- **Vidas**: 3 por nivel (4 en los jefes). Un error cuesta una vida y el ejercicio vuelve al final de la cola.
- **Estrellas**: 3 sin errores; cada error, o cada reto resuelto por sobre el par, quita una.
- **Repaso**: lo que costó (un error, una pista, ver la solución) vuelve días después, con intervalos que crecen.
- **Racha**: avanza con algo nuevo (un nivel, mejores estrellas, un repaso o una práctica de 5 ejercicios). Cada
  7 días seguidos se gana un protector, que cubre un día sin jugar.
- **Práctica**: el repaso del día, práctica libre de cada pista (sin vidas), un editor Vim libre con chuleta y retos
  al azar, mecanografía libre (con tus propios textos) y una zona de código donde JavaScript corre de verdad.
- **Saltar lo que ya sabes**: en el mapa, cada mundo tiene una prueba (su jefe, con dos vidas); con a lo más un
  error, el mundo queda como sabido.

## Estructura

```
frontend/   la app (React 19 + Vite + TypeScript): el juego, el editor Vim, la mecanografía
backend/    la API (Django): cuentas, progreso sincronizado, ranking y el contenido con su admin
backend/content/seeds/   el contenido: una semilla JSON por pista (lo carga Django; la app lo empaqueta)
compose.yaml             todo junto: PostgreSQL, Django y nginx sirviendo la app
```

La app funciona también sola, sin backend: entonces usa el contenido empaquetado y guarda el progreso solo en el
navegador (se puede exportar desde el perfil).

## Correrla con Docker

```bash
cp .env.example .env
```

Completa las dos claves del `.env` (las instrucciones están en el mismo archivo) y:

```bash
docker compose up --build
```

La app queda en http://localhost:8080 y el admin de Django en http://localhost:8080/admin/. Para entrar al admin,
crea un superusuario:

```bash
docker compose exec backend python manage.py createsuperuser
```

## Desarrollo

La app (necesita Node 22 o más nuevo):

```bash
npm --prefix frontend install
```

```bash
npm run dev
```

El backend (Python 3.13), en otra terminal; `npm run dev` le deriva `/api` y `/admin`:

```bash
python3 -m venv backend/.venv && backend/.venv/bin/pip install -r backend/requirements.txt
```

```bash
cd backend && .venv/bin/python manage.py migrate && .venv/bin/python manage.py import_content && DJANGO_DEBUG=1 .venv/bin/python manage.py runserver
```

Más sobre el backend (API, variables de entorno, despliegue): [`backend/README.md`](backend/README.md).

## La puerta

```bash
npm run verificar
```

Corre los tipos, los tests y el build del frontend, y los tests, las migraciones y el chequeo de Django. Termina
con `verificar: VERDE` o `verificar: ROJO (…)`. Los tests del frontend validan **todo el contenido**: cada pista
pasa por `validateTrack`, que ejecuta la solución de cada reto de Vim en el editor y comprueba que llegue a la
meta dentro del par. Además juegan las pantallas como un jugador (Testing Library: botones, teclas, vidas, la
cuenta con un servidor simulado) y pasan [axe](https://github.com/dequelabs/axe-core) en cada una.

## Contenido

Las semillas de `backend/content/seeds/` son la fuente. Se editan en el admin de Django (y se exportan con
`python manage.py export_content`) o a mano; la puerta las valida. Cómo se escribe una pista:
[`docs/CONTENIDO.md`](docs/CONTENIDO.md). Por qué la app está hecha así: [`docs/DISEÑO.md`](docs/DISEÑO.md).

## Ramas

`dev` es la rama de integración; `master` es el release y solo recibe `dev` cuando se promueve.

# Políglota

Una app web para aprender **Vim**, **Rust** y otros lenguajes de programación jugando. Cada pista se divide en
mundos; cada mundo, en niveles con una lección corta y sus ejercicios; y cada mundo termina con un **jefe** que
repasa todo. Hay XP, niveles de jugador, estrellas, vidas, combos, rachas diarias, una meta diaria y logros.

Pistas: Vim, Rust, Python, JavaScript, TypeScript, Go, C, SQL y Bash.

## Cómo se juega

- **Lección**: una idea por nivel, explicada en pocas líneas y con un ejemplo.
- **Ejercicios**: elegir la respuesta, completar el código, predecir la salida, ordenar líneas, encontrar la línea
  con el error y, en la pista de Vim, **retos en un editor Vim de verdad** dentro de la app.
- **Vidas**: 3 por nivel (4 en los jefes). Un error cuesta una vida y el ejercicio vuelve al final de la cola.
- **Estrellas**: 3 sin errores; cada error, o cada reto de Vim resuelto con más teclas que el par, quita una.
- **Retos de Vim**: se resuelven solos al llegar a la meta (el texto final, una posición del cursor o ambas). Se
  cuentan las teclas contra un **par**, como en el golf: bajo el par hay logro. Algunos retos solo aceptan ciertas
  teclas (por ejemplo, solo `h j k l`) para practicar lo que enseñan.
- **Dojo de Vim**: práctica libre, con una chuleta y retos al azar de los niveles que ya abriste.

El progreso se guarda en el navegador (`localStorage`). Desde el perfil se puede exportar e importar como JSON.

## Correrla

Necesita Node 22 o más nuevo.

```bash
npm install
```

```bash
npm run dev
```

y abrir la URL que muestra (por omisión, http://localhost:5173). Para generar los archivos estáticos en `dist/`
(funcionan desde cualquier carpeta o servidor, la navegación va en el `#` de la URL):

```bash
npm run build
```

## La puerta

```bash
npm run verificar
```

Corre los tipos (`tsc`), los tests (`vitest`) y el build, y termina con `verificar: VERDE` o `verificar: ROJO (…)`.
Los tests cubren el editor Vim (`src/vim/engine.test.ts`), las reglas del juego (`src/core/game.test.ts`) y
**todo el contenido**: cada pista pasa por `validateTrack`, que ejecuta la solución de cada reto de Vim en el
editor y comprueba que llegue a la meta dentro del par.

## Cómo está hecha

- `src/vim/`: un Vim propio en TypeScript, sin DOM (`engine.ts`), y el componente que lo dibuja (`VimEditor.tsx`).
  Modos normal, insertar, visual y línea de comandos; operadores con movimientos, conteos y objetos de texto;
  registros, marcas, macros, `.`, deshacer, búsqueda, `:s`, `:g`, `:normal` y `:sort`.
- `src/core/`: el modelo del contenido (`types.ts`) y las reglas del juego, puras y con tests (`game.ts`).
- `src/content/`: una pista por archivo. Cómo escribir o sumar una: [`docs/CONTENIDO.md`](docs/CONTENIDO.md).
- `src/screens/` y `src/exercises/`: las pantallas (inicio, mapa, partida, perfil, dojo) y los ejercicios.

React 19 y Vite, sin backend. Las decisiones de diseño están en [`docs/DISEÑO.md`](docs/DISEÑO.md).

## Ramas

`dev` es la rama de integración; `master` es el release y solo recibe `dev` cuando se promueve.

# poliglota: notas para Claude

App web para aprender Vim, Rust y otros lenguajes jugando (React 19 + Vite + TypeScript, sin backend). Qué hace y
cómo se corre: `README.md`. Por qué está hecha así: `docs/DISEÑO.md`. Todo va en español: textos, comentarios,
commits y PR; los identificadores del código, en inglés.

- **Puerta**: `npm run verificar` (tipos, tests y build). Termina en `verificar: VERDE` o `verificar: ROJO (…)`.
  Va antes de cada commit que se publique.
- **Ramas**: `dev` es la de integración; `master` es el release y solo recibe `dev` cuando Benjamin lo promueve.
  Nadie commitea, empuja ni fusiona a `master` por su cuenta.
- **Contenido**: una pista por archivo en `src/content/`, con las reglas de `docs/CONTENIDO.md`. Los ids de pistas
  y niveles son claves del progreso guardado: no se renombran. Todo reto de Vim lleva una `solution` que los tests
  ejecutan; si un reto necesita un comando que el editor no tiene, primero se suma al editor, con su test.
- **Editor Vim** (`src/vim/engine.ts`): sin DOM, todo pasa por `feed(tecla)`. Un cambio de comportamiento lleva un
  test en `engine.test.ts` que compare con lo que hace Vim de verdad.
- **Reglas del juego** (`src/core/game.ts`): funciones puras; cambiar XP, estrellas o logros lleva su test en
  `game.test.ts`.
- **Seguridad**: el contenido se dibuja como elementos de React (`ui/Markdown.tsx`), nunca como HTML crudo.

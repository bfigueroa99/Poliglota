# poliglota: notas para Claude

App para aprender Vim, mecanografía, IA y lenguajes de programación jugando. `frontend/` es la app (React 19 +
Vite + TypeScript); `backend/` es la API (Django: cuentas, progreso, ranking y contenido con admin); el contenido
son las semillas JSON de `backend/content/seeds/`. Qué hace y cómo se corre: `README.md`. Por qué está hecha así:
`docs/DISEÑO.md`. Todo va en español: textos, comentarios, commits y PR; los identificadores, en inglés.

- **Loop**: una iteración sigue `.claude/skills/iteracion/SKILL.md` (o `/iteracion`); el protocolo y la directiva
  vigente están en `LOOP.md`, lo hecho en `loop/BITACORA.md` y quién lo dispara en `loop/PROGRAMADOR.md`.
  `loop/loop.py` hace lo mecánico (`contexto`, `turno`, `reclamar`, `puerta`, `cierre`, `fusionada`, `check`) y sus
  pruebas entran en la puerta. El loop trabaja en ramas `loop/N` y fusiona su PR en `dev` con commit de merge; toma
  los issues de `OWNER`, `MEMBER` o `COLLABORATOR`. Una sesión que no es del loop no reclama ni toca la bitácora.
- **Puerta**: `npm run verificar` en la raíz (frontend: tipos, tests y build; backend: tests, migraciones y
  chequeo). Termina en `verificar: VERDE` o `verificar: ROJO (…)`. Va antes de cada commit que se publique.
- **Ramas**: `dev` es la de integración; `master` es el release y solo recibe `dev` cuando Benjamin lo promueve.
  Nadie commitea, empuja ni fusiona a `master` por su cuenta.
- **Contenido**: una semilla por pista en `backend/content/seeds/` más `order.json`, con las reglas de
  `docs/CONTENIDO.md`. Los ids de pistas y niveles son claves del progreso guardado: no se renombran. Todo reto de
  Vim lleva una `solution` que los tests del frontend ejecutan. Si se edita en el admin, se exporta con
  `export_content` y se commitea el resultado.
- **Contrato frontend ↔ backend**: la API está en `backend/README.md`; el cliente, en `frontend/src/api.ts`. Un
  campo nuevo del progreso (`Progress` en `frontend/src/core/game.ts`) también se agrega a la validación estricta
  del backend (`backend/progress/validation.py`), con su test.
- **Editor Vim** (`frontend/src/vim/engine.ts`): sin DOM, todo pasa por `feed(tecla)`. Un cambio de
  comportamiento lleva un test en `engine.test.ts` que compare con lo que hace Vim de verdad.
- **Reglas del juego** (`frontend/src/core/`): funciones puras; cambiar XP, estrellas, racha, repaso o logros
  lleva su test.
- **Pantallas**: las pruebas de componentes (`*.test.tsx`, Testing Library en jsdom; las ayudas en
  `frontend/src/test/utils.tsx`) prueban lo que ve y hace el jugador, con consultas por rol y teclas de verdad, y
  pasan axe. Un cambio de comportamiento en una pantalla lleva la suya; la red se simula ahí, nunca se usa.
- **Seguridad**: el contenido se dibuja como elementos de React (`ui/Markdown.tsx`), nunca como HTML crudo; el
  backend valida todo lo que recibe y limita intentos (ver `backend/README.md`).

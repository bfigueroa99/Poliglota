# poliglota: notas para Claude

App para aprender Vim, mecanografía, IA y lenguajes de programación jugando. `frontend/` es la app (React 19 +
Vite + TypeScript); `backend/` es la API (Django: cuentas, progreso, ranking y contenido con admin); el contenido
son las semillas JSON de `backend/content/seeds/`. Qué hace y cómo se corre: `README.md`. Por qué está hecha así:
`docs/DISEÑO.md`. Todo va en español: textos, comentarios, commits y PR; los identificadores, en inglés.

- **Loop**: una iteración sigue `.claude/skills/iteracion/SKILL.md` (o `/iteracion`); el protocolo y la directiva
  vigente están en `LOOP.md`, lo hecho en `loop/BITACORA.md` y quién lo dispara en `loop/PROGRAMADOR.md`.
  `loop/loop.py` hace lo mecánico (`contexto`, `turno`, `reclamar`, `puerta`, `cierre`, `fusionada`, `check`) y sus
  pruebas entran en la puerta. El loop trabaja en ramas `loop/N` y fusiona su PR en `dev` con commit de merge; toma
  los issues de `OWNER`, `MEMBER` o `COLLABORATOR`, y los reportes de jugadores a los que Benjamin les puso a mano
  `loop:reporte-aceptado` (LOOP.md §9). Una sesión que no es del loop no reclama ni toca la bitácora.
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
  backend valida todo lo que recibe y limita intentos (ver `backend/README.md`). La única excepción es la página que
  escribe el jugador en un taller de HTML: se dibuja solo dentro de un `iframe` con `sandbox=""`, por `srcdoc` y con
  `PREVIEW_CSP` (`workshops/html.ts`), y nunca se le suma un `allow-*`. Lo que dibuja el componente de un taller de
  React va por el mismo marco; el componente no se ejecuta: se lee (`workshops/jsx-reader.ts`, ver `docs/DISEÑO.md`).

<!-- skillsf99:enlace -->
## Skills y herramientas: skillsf99 y supermcp

Las skills de este repo salen de [skillsf99](https://github.com/bfigueroa99/skillsf99) y sus herramientas de
[supermcp](https://github.com/bfigueroa99/supermcp), los dos de la cuenta. Los comandos están en `ENLACE.md` de
skillsf99. Esto es para el agente que trabaja en el repo: las reglas de este archivo sobre ramas, puerta y
vendorizado siguen mandando, y lo que el proyecto construye (sus propios conectores, servidores MCP o skills para
quien lo usa) sigue sus reglas.

- **Buscar y elegir** una skill, también para un paso del loop: `elegir-skills` de skillsf99, y el modelo y el
  esfuerzo de cada paso con `elegir-modelo`. skillsf99 va primero; buscar afuera (`find-skills`, skills.sh) es solo
  para lo que su catálogo no tiene, y lo que sirva se anota para que entre a skillsf99.
- **Rotar**: cada iteración del loop suma, a las skills fijas de su tabla, una de turno: la que hace más que este repo
  no usa. La nombra `python3 "$SKILLSF99/loop/loop.py" rotar .` (`SKILLSF99` es el clon, en `dev`), con lo que hay que
  mirar y su ruta. Se lee entera, se usa en el trabajo y queda en el cuerpo de un commit de la iteración como
  `Skill-de-turno: <nombre>`. Si no se puede correr, sigue con la tabla y dilo.
- **Guardar** una skill nueva o mejorada: la que sirve a otros proyectos va a skillsf99 (PR a su `dev`, o un issue
  allí si esta sesión no puede) y vuelve aquí con `elegir.py copiar`; la que es solo de este repo vive en su carpeta
  de skills y skillsf99 la guarda en `propias/`. Nunca una instalación global ni `npx skills update`.
- **Herramientas**: un servidor MCP, una API o un programa de terminal se conecta como conector de supermcp, con
  versión fija y su aprobación, no suelto en este repo (`.mcp.json`) ni con la clave en el repo.
- **Sin los repos a mano**: en Claude Code en la nube, adjunta `bfigueroa99/skillsf99` (y `bfigueroa99/supermcp`
  si hace falta) con `add_repo`, de solo lectura. Si no se puede, sigue con lo que hay y dilo.
<!-- /skillsf99:enlace -->

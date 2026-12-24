// El tipo `ramas` de la sección Puzzles: llevar un repositorio de Git a un grafo objetivo escribiendo comandos. Nada
// corre Git: es un modelo en TypeScript (repo.ts), comparado con el de verdad.

import type { PuzzleKind } from '../types';
import { PUZZLES, type RamasDef } from './puzzles';
import { Ramas } from './Ramas';

export const ramas: PuzzleKind<RamasDef> = {
  id: 'ramas',
  name: 'Ramas de Git',
  tagline: 'Escribe comandos de Git hasta que tus ramas queden como las del objetivo: switch, merge, rebase.',
  howTo: [
    'Cada círculo es un **commit**, con el más nuevo arriba, como en `git log --graph`. Las etiquetas son las ramas, y `HEAD →` marca en cuál estás.',
    '',
    '- Escribe comandos de Git hasta que tu repositorio tenga la misma forma que el objetivo, con `HEAD` en la misma rama. Los números de los commits nuevos no importan.',
    '- `git commit` agrega un commit: no hay archivos, así que no hace falta `add` y nunca hay conflictos.',
    '- Un commit se nombra con su número (`c2`), con su rama (`main`) o contando hacia atrás (`main~1`).',
    "- La copia que deja un rebase lleva un apóstrofo: `c3'`. El original se queda, sin rama.",
    '- Un comando que falla no cuenta, y **Deshacer** quita el último.',
    '',
    '> Con los comandos justos son 3 estrellas; con uno o dos de más, 2; con más, 1.',
  ].join('\n'),
  puzzles: PUZZLES,
  Component: Ramas,
};

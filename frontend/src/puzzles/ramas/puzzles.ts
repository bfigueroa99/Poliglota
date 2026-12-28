// Los retos de Ramas: de qué grafo se parte (`setup`, desde un repositorio con dos commits en `main`) y una solución
// (`solution`), que es la que arma el grafo objetivo y pone el par. Las pruebas comprueban que ninguna más corta llega.

import type { PuzzleDef } from '../types';
import { run, type Repo } from './repo';

export interface RamasDef extends PuzzleDef {
  /** Qué pasa en la nave, en mini-markdown. */
  story: string;
  setup: readonly string[];
  solution: readonly string[];
  /** Una pista corta, en mini-markdown. */
  hint: string;
  /** Lo que conviene recordar, al resolverlo. */
  lesson: string;
}

const START: Repo = { commits: [{ id: 'c1', parents: [] }, { id: 'c2', parents: ['c1'] }], branches: { main: 'c2' }, head: { branch: 'main' } };

/** El grafo que dejan unos comandos. Los de un reto siempre salen bien: lo comprueban las pruebas. */
export function play(lines: readonly string[], from: Repo = START): Repo {
  return lines.reduce((repo, line) => {
    const out = run(repo, line);
    if (!out.ok) throw new Error(`${line}: ${out.text}`);
    return out.repo;
  }, from);
}

export const PUZZLES: RamasDef[] = [
  {
    id: 'primera-rama',
    title: 'Una rama para probar',
    difficulty: 1,
    story: 'Peuco quiere probar un **radar** nuevo sin tocar `main`, que es lo que la nave usa para volar. Crea la rama `radar` y deja ahí un commit.',
    setup: [],
    solution: ['git switch -c radar', 'git commit'],
    hint: '`git switch -c nombre` crea la rama y te pasa a ella en un solo paso.',
    lesson: 'Una rama es solo un nombre que apunta a un commit. Al hacer un commit avanza la rama en la que estás (la de `HEAD`), y las demás se quedan donde estaban.',
  },
  {
    id: 'avance-rapido',
    title: 'El arreglo ya está listo',
    difficulty: 1,
    story: 'La rama `arreglo` tiene dos commits probados y nadie tocó `main` mientras tanto. Lleva `main` hasta ahí.',
    setup: ['git switch -c arreglo', 'git commit', 'git commit', 'git switch main'],
    solution: ['git merge arreglo'],
    hint: 'Se fusiona desde la rama que recibe, y ya estás en `main`.',
    lesson: 'Como `main` no tenía nada propio, Git no hizo un commit nuevo: movió el nombre hacia adelante. Eso es un **avance rápido** (*fast-forward*).',
  },
  {
    id: 'desde-un-commit-viejo',
    title: 'Desde un commit viejo',
    difficulty: 1,
    story: 'La versión que vuela es la de `c1`, y tiene una fuga. Hay que arreglarla **desde ese commit**, sin lo que vino después: crea la rama `parche` en `c1` y haz ahí el commit.',
    setup: ['git commit', 'git commit'],
    solution: ['git switch -c parche c1', 'git commit'],
    hint: '`git switch -c nombre` acepta al final desde dónde sale la rama: un commit (`c1`), otra rama o `main~3`.',
    lesson: 'Una rama puede salir de cualquier commit. `main~3` es otra forma de nombrar el mismo: tres pasos atrás desde `main`.',
  },
  {
    id: 'dos-caminos',
    title: 'Dos caminos que se juntan',
    difficulty: 2,
    story: 'Mientras alguien trabajaba en `sensor`, `main` también avanzó. Junta los dos caminos en `main` y borra la rama `sensor`, que ya no hace falta. Fíjate dónde estás.',
    setup: ['git switch -c sensor', 'git commit', 'git switch main', 'git commit', 'git switch sensor'],
    solution: ['git switch main', 'git merge sensor', 'git branch -d sensor'],
    hint: 'Primero pasa a `main`: `merge` trae la otra rama a la que estás. Y una rama no se puede borrar desde ella misma.',
    lesson: 'Los dos lados tenían commits propios, así que Git hizo un **commit de merge**, con dos padres. Borrar la rama solo quita el nombre: sus commits siguen en la historia de `main`.',
  },
  {
    id: 'que-quede-la-marca',
    title: 'Que quede la marca',
    difficulty: 2,
    story: 'El equipo quiere ver en la historia de `main` cuándo entró cada módulo. `motor` se podría juntar con un avance rápido, pero el objetivo tiene un commit de merge.',
    setup: ['git switch -c motor', 'git commit', 'git commit', 'git switch main'],
    solution: ['git merge --no-ff motor'],
    hint: '`ff` es *fast-forward*. Hay una opción de `merge` que dice que no.',
    lesson: 'Con `--no-ff`, Git hace el commit de merge aunque no haga falta. La historia queda con más curvas, pero se ve qué commits llegaron juntos.',
  },
  {
    id: 'una-sola-linea',
    title: 'Una sola línea',
    difficulty: 2,
    story: 'La rama `sonda` salió de un `main` viejo. Esta vez se quiere una historia **recta**: los commits de `sonda` después del último de `main`, y `main` al final con todo.',
    setup: ['git switch -c sonda', 'git commit', 'git commit', 'git switch main', 'git commit', 'git switch sonda'],
    solution: ['git rebase main', 'git switch main', 'git merge sonda'],
    hint: '`git rebase main` vuelve a poner los commits de tu rama encima de `main`. Después, `main` solo tiene que avanzar.',
    lesson: "`rebase` no mueve los commits: hace **copias** (`c3'`, `c4'`) con otro padre, y los originales quedan sin rama. Por eso no se usa en una rama que otra persona ya tiene.",
  },
  {
    id: 'rama-sobre-rama',
    title: 'Una rama sobre otra',
    difficulty: 3,
    story: '`antena` salió de `main`, y `prueba` salió de `antena`. Ahora `main` avanzó: pon `antena` encima de `main`, y `prueba` encima de la `antena` nueva.',
    setup: ['git switch -c antena', 'git commit', 'git switch -c prueba', 'git commit', 'git switch main', 'git commit', 'git switch antena'],
    solution: ['git rebase main', 'git rebase antena prueba'],
    hint: 'Un rebase por rama, empezando por la de abajo. `git rebase base rama` pasa a `rama` y la pone encima de `base`.',
    lesson: 'En el segundo rebase, `prueba` traía también el commit viejo de `antena`. Git vio que ese cambio ya estaba copiado y se lo saltó.',
  },
  {
    id: 'tres-en-fila',
    title: 'Tres en fila',
    difficulty: 3,
    story: '`alas` y `cabina` salieron del mismo commit que `main`, que también avanzó. El capitán quiere una sola línea: `main`, después `alas`, después `cabina`, y `main` al final de todo.',
    setup: ['git switch -c alas', 'git commit', 'git switch -c cabina main', 'git commit', 'git switch main', 'git commit'],
    solution: ['git rebase main alas', 'git rebase alas cabina', 'git switch main', 'git merge cabina'],
    hint: 'Con `git rebase base rama` no hace falta un `switch` antes. Empieza por la rama que va pegada a `main`, sigue con la otra y deja `main` para el final.',
    lesson: 'Cada rebase pone una rama encima de la anterior. Cuando todo está en línea, el último `merge` es un avance rápido.',
  },
];

/** El par: los comandos de la solución, que es la forma que se enseña. Con un truco se puede bajar de él. */
export const parOf = (p: RamasDef) => p.solution.length;

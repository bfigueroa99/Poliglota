// Cómo es un taller: un programa que se arma paso a paso, como en los currículos que enseñan construyendo proyectos.
// Cada paso trae sus instrucciones, sus pruebas y la solución de referencia, que es el código de partida del paso
// siguiente. Un lab es lo mismo en un solo paso y sin guía: las historias de usuario y todas sus pruebas juntas.
//
// Las pruebas no leen el código como texto salvo que el paso sea de sintaxis («usa una plantilla»): miran lo que el
// programa hizo (lo que imprimió, lo que valen sus variables, lo que devuelven sus funciones). Eso lo junta el
// corredor (run.ts), en el worker de los programas, y lo devuelve como datos: `StepRun`.

import type { OutLine } from '../puzzles/codigo/run';
import type { QueryOutcome, QueryResult } from '../puzzles/misterio/engine';
import type { PageRun } from './html';

/** Los que corre el worker de los programas (run.ts). TypeScript, además, con su revisor (type-checker.ts). */
export type ProgramLang = 'javascript' | 'typescript' | 'python';
/**
 * Los lenguajes de los talleres: SQL corre aparte, en el worker de SQLite (sql.ts), y HTML no corre: la página se lee con
 * `DOMParser`, que no ejecuta nada (html.ts). React tampoco corre: el componente se lee como árbol y un evaluador propio
 * dice qué dibuja (jsx-reader.ts), en el worker de los programas.
 */
export type WorkshopLang = ProgramLang | 'sql' | 'html' | 'react';

/** Lo que puede valer una variable para las pruebas: lo que viaja por JSON entre JavaScript y Python. */
export type WValue = number | string | boolean | null | WValue[] | { [key: string]: WValue };

/** Lo que el corredor vio de un nombre: no existe, un valor, una función (con cuántos parámetros) u otra cosa. */
export type Seen =
  | { kind: 'missing' }
  | { kind: 'value'; value: WValue }
  | { kind: 'function'; params: number }
  /** `undefined`, un `NaN`, un objeto de una clase, un `set`…: lo que no es un valor de JSON. `type` dice qué es. */
  | { kind: 'other'; type: string };

/**
 * Una llamada de prueba a una función del programa: qué devolvió y qué imprimió, o el error que lanzó. En React, además,
 * si la función cambió lo que recibió (`mutated`): un reductor que muta el estado.
 */
export type CallResult = { ok: true; value: Seen; printed: string[]; mutated?: boolean } | { ok: false; error: string };

/** Lo que el paso le pide mirar al corredor después de correr el programa. */
export interface Inspect {
  /** Los nombres de arriba del programa cuyo valor leen las pruebas. */
  vars?: string[];
  /** Las funciones que se llaman con estos argumentos (una copia cada vez), en este orden. */
  calls?: { fn: string; args: WValue[] }[];
  /**
   * Solo TypeScript: fragmentos que se revisan después del programa, cada uno en su bloque (`typed` en grade.ts lee si el
   * número `i` calza con los tipos del jugador). Así una prueba mira qué deja pasar un tipo y no cómo se escribió.
   */
  types?: string[];
  /** Solo SQL: consultas que se corren después del programa, cada una sobre la base tal como quedó (`probe` en grade.ts). */
  probes?: string[];
  /**
   * Solo SQL: sentencias que cambian los datos antes de volver a correr la última consulta del jugador. Así se ve si la
   * consulta contesta lo que se pide o si trae la respuesta escrita.
   */
  again?: string;
  /**
   * Solo React: los componentes que se dibujan, cada uno con sus props (una copia cada vez), como
   * `renderToStaticMarkup(<Component {...props} />)`. `preview` marca el que muestra la vista previa (si ninguno, el primero).
   */
  renders?: { component: string; props?: { [key: string]: WValue }; preview?: boolean }[];
}

/** Un hook que usó un componente al dibujarse; el de `useReducer` dice el nombre de su reductor. */
export interface HookUse {
  name: string;
  reducer?: string;
}

/** Lo que dibujó un componente: su HTML, los problemas de `key` de sus listas y los hooks que usó; o el error. */
export type ReactRender =
  | {
      ok: true;
      html: string;
      /** El mismo HTML con `data-on="click …"` en cada elemento que recibió un manejador: lo leen las pruebas. */
      marked: string;
      keys: string[];
      /** Las `key` de cada lista que armó el programa, en el orden en que se dibujaron. */
      lists: string[][];
      hooks: HookUse[];
      /** Lo que pasó al tocar cada botón, en el orden de `data-click`: lo que mandó a `dispatch` o a un `set…`. */
      clicks: ClickResult[];
    }
  | { ok: false; error: string };

/** Lo que mandó un `onClick` al llamarlo una vez, o el error que lanzó. */
export type ClickResult = { ok: true; sent: WValue[] } | { ok: false; error: string };

/** Lo que hizo un programa de SQL, para las pruebas. */
export interface SqlRun {
  /** Lo que devolvió cada consulta del programa, en orden. */
  results: QueryResult[];
  /** Lo que dio cada `Inspect.probes`. */
  probes: QueryOutcome[];
  /** Lo que da la última consulta con los datos de `Inspect.again`; null si no hay consulta o falla. */
  again: QueryResult | null;
}

/** Lo que contesta el revisor de tipos: los errores del programa, ya explicados, y qué fragmentos no dan error. */
export interface TypeCheck {
  errors: string[];
  snippets: boolean[];
}

/** Lo que hizo el programa del jugador: lo que imprimió, el error que lo cortó, sus variables y sus llamadas. */
export interface StepRun {
  output: OutLine[];
  /** El error que cortó el programa, ya explicado («Línea 3: ReferenceError: …»), o null. */
  error: string | null;
  vars: Record<string, Seen>;
  calls: CallResult[];
  /** Solo TypeScript: por cada fragmento de `Inspect.types`, si calza con los tipos del programa. */
  types?: boolean[];
  /** Solo SQL. */
  sql?: SqlRun;
  /** Solo HTML: la página leída y las reglas de sus `<style>`. */
  page?: PageRun;
  /** Solo React: lo que dibujó cada componente de `Inspect.renders`. */
  react?: { renders: ReactRender[] };
}

export interface WorkshopTest {
  /** Lo que se pide, como una oración que se puede cumplir o no: «Imprimes `Bitácora abierta`». Mini-markdown. */
  text: string;
  /** Lo que se dice si no se cumple: una pista, no la respuesta. Mini-markdown. */
  hint: string;
  /** Si el programa la cumple. Recibe lo que hizo y el código tal cual (para las pruebas de sintaxis). */
  check: (run: StepRun, code: string) => boolean;
}

export interface WorkshopStep {
  /** Qué hacer en este paso, en mini-markdown (ui/Markdown.tsx), con un ejemplo si hace falta. */
  instructions: string;
  tests: WorkshopTest[];
  /**
   * El código después de este paso, de referencia. Es el de partida del paso siguiente; las pruebas del contenido
   * (content.test.ts) exigen que pase todas las pruebas del paso y que el de partida falle al menos una.
   */
  solution: string;
  inspect?: Inspect;
}

export type WorkshopKind = 'taller' | 'lab';

export interface WorkshopDef {
  /** Único entre todos los talleres, en kebab-case. Es parte de la clave del progreso guardado: no se renombra. */
  id: string;
  kind: WorkshopKind;
  lang: WorkshopLang;
  /** La pista de su lenguaje: los talleres y labs de una pista son los proyectos de su certificación. */
  trackId: string;
  title: string;
  /** Una frase: qué se arma. */
  tagline: string;
  /** Los temas que practica, en minúscula: «variables», «plantillas»… */
  topics: string[];
  /** Lo que se cuenta al abrirlo, en mini-markdown: para qué sirve en la nave lo que se arma. */
  intro: string;
  /** El código del primer paso. */
  start: string;
  steps: WorkshopStep[];
}

/** Lo que el índice, las reglas del juego y la certificación necesitan de un taller, sin sus pasos ni sus pruebas. */
export interface WorkshopSummary {
  id: string;
  kind: WorkshopKind;
  lang: WorkshopLang;
  trackId: string;
  title: string;
  tagline: string;
  topics: string[];
  steps: number;
  /**
   * Desde cuándo (fecha y hora ISO) lo pide la certificación, si llegó después de ella: quien aprobó el examen antes no
   * lo necesita (`workshopsRequired`). `null` mientras no se publica: no se le pide a nadie hasta que `loop.py fechar`
   * le pone la fecha de la promoción. Es `WORKSHOP_SINCE` en el servidor (progress/certification.py).
   */
  since?: string | null;
}

// Cómo es una kata del Banco de pruebas: el enunciado, la firma de la función en cada lenguaje, las pruebas (las
// visibles, las ocultas y una grande que pide un algoritmo rápido), la solución de referencia que calcula lo esperado
// y las soluciones que se muestran al resolverla.

import type { PuzzleDef } from '../types';

/** Lo que puede entrar o salir de una función del banco: lo que viaja igual por JSON entre JavaScript y Python. */
export type Value = number | string | boolean | null | Value[];

export interface Param {
  /** El nombre en JavaScript y TypeScript (camelCase). En Python va en snake_case: `pyName`. */
  name: string;
  pyName: string;
  /** El tipo en TypeScript («number[]») y en Python («list[int]»), para los iniciadores. */
  ts: string;
  py: string;
}

export interface Solution {
  /**
   * La etiqueta, como los votos de los sitios de práctica: «Clara» es la que se escribiría en un proyecto (buenas
   * prácticas), «Ingeniosa» la que sorprende, «Eficiente» la que gana en tiempo o memoria.
   */
  label: 'Clara' | 'Ingeniosa' | 'Eficiente';
  /** La idea, en una o dos oraciones de mini-markdown, con su complejidad («O(n) en tiempo y O(1) en memoria»). */
  idea: string;
  javascript: string;
  python: string;
}

export interface KataDef extends PuzzleDef {
  /** El nombre de la función en JavaScript y TypeScript (camelCase) y en Python (snake_case). */
  fn: string;
  pyFn: string;
  params: Param[];
  /** El tipo de lo que devuelve, en TypeScript y en Python. */
  returns: { ts: string; py: string };
  /** El enunciado, en mini-markdown (ui/Markdown.tsx): qué recibe, qué devuelve y para qué sirve en la nave. */
  story: string;
  /** Los temas, en minúscula: «arreglos», «mapas», «pila», «ventana deslizante»… */
  tags: string[];
  /** Las restricciones, una por línea, en mini-markdown: «`1 ≤ n ≤ 200 000`». */
  constraints: string[];
  /** Los ejemplos del enunciado: sus argumentos (lo esperado lo calcula `reference`). Se ven y se prueban con «Probar». */
  examples: Value[][];
  /** Las pruebas ocultas: casos de borde y comunes. Solo corren con «Enviar». */
  hidden: Value[][];
  /**
   * La prueba grande, si la kata pide un algoritmo rápido: arma los argumentos con una semilla fija. Corre aparte, con
   * su propio tope de tiempo, y una solución cuadrática no llega.
   */
  big?: { label: string; make: () => Value[] };
  /** La solución de referencia: calcula lo esperado de cada prueba. */
  reference: (...args: never[]) => Value;
  /** Una pista corta, en mini-markdown, que se puede abrir antes de resolver. */
  hint: string;
  /** Las soluciones que se muestran al resolverla (o al rendirse). La primera es siempre «Clara». */
  solutions: Solution[];
}

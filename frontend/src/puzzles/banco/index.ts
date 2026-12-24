// El tipo `banco` de la sección Puzzles: escribir una función y pasarla por el banco de pruebas, en JavaScript,
// TypeScript o Python.

import type { PuzzleKind } from '../types';
import { Banco } from './Banco';
import { BIG_LIMIT_MS } from './judging';
import { KATAS } from './katas';
import type { KataDef } from './types';

export type { KataDef } from './types';

export const HOW_TO = [
  'Antes de instalar un módulo en la nave, su función pasa por el **banco de pruebas**. Escribe la función que pide el ' +
    'enunciado, con el nombre exacto, en JavaScript, TypeScript o Python.',
  '',
  '- **Probar** corre solo los ejemplos y no cuenta: úsalo cuantas veces quieras.',
  '- **Enviar** corre también las pruebas ocultas (casos de borde). Si una falla, ves cuál: con qué se llamó, qué se ' +
    'esperaba y qué devolvió.',
  `- Algunas katas tienen una **prueba grande**, con datos enormes y ${BIG_LIMIT_MS / 1000} segundos de tope: una solución correcta pero lenta no llega.`,
  '- Estrellas: 3 si ningún envío falló, 2 con uno o dos, 1 con más. Ver las soluciones antes de resolverla deja una.',
  '',
  'Al resolverla se abren **otras formas de resolverla**, con su idea y su complejidad, y los **comentarios del banco** ' +
    'sobre el estilo de tu código. Después, prueba en otro lenguaje: cada uno lo hace a su manera.',
].join('\n');

export const banco: PuzzleKind<KataDef> = {
  id: 'banco',
  name: 'Banco de pruebas',
  tagline: 'Escribe una función y pásala por las pruebas: los ejemplos, las ocultas y una grande que pide un algoritmo rápido.',
  howTo: HOW_TO,
  puzzles: KATAS,
  Component: Banco,
};

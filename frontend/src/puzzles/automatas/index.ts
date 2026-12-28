// Autómatas, el tipo de puzzle de teoría de la computación (ver ../types.ts): armar un autómata finito determinista que
// acepte un lenguaje dicho en palabras.

import type { PuzzleKind } from '../types';
import { Automatas } from './Automatas';
import { AUTOMATAS, type AutomataDef } from './puzzles';

export type { AutomataDef } from './puzzles';

export const automatas: PuzzleKind<AutomataDef> = {
  id: 'automatas',
  name: 'Autómatas',
  tagline: 'Arma un autómata finito determinista que acepte justo un lenguaje: estados, transiciones y el mínimo que alcanza.',
  howTo: [
    'Cada puzzle pide un lenguaje: un conjunto de cadenas de `a` y `b` (o de `0` y `1`) dicho en palabras, como «terminan en `ab`». Arma un **autómata finito determinista** que acepte esas cadenas y ninguna otra.',
    '',
    '- Cada **tarjeta** es un estado (`q0`, `q1`…): marca cuál es el **inicial** y cuáles **aceptan**, y elige a qué estado lleva cada símbolo. «— rechaza» es no tener transición: es ir a un **estado trampa** que no se dibuja, y la cadena se rechaza ahí.',
    '- **Agregar un estado** suma una tarjeta; **Quitar** saca la última. El diagrama de arriba muestra lo mismo que las tarjetas, con un círculo doble en los que aceptan.',
    '- **Probar** corre los ejemplos, o una cadena tuya paso a paso, y no cuesta nada.',
    '- **Enviar** lo compara con todas las cadenas posibles. Si no calza, dice la cadena más corta en que difiere.',
    '',
    'Tres estrellas si aciertas al primer envío y usas el **par**: el mínimo de estados, sin contar un estado trampa (uno que ya no lleva a aceptar). Cada cosa que falta quita una.',
    '',
    '> Antes de dibujar, pregúntate qué basta saber de lo leído hasta ahora para decidir: cada estado es una de esas respuestas.',
  ].join('\n'),
  puzzles: AUTOMATAS,
  Component: Automatas,
};

export default automatas;

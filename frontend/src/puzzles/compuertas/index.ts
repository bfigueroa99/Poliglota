// Compuertas, el tipo de puzzle de lógica digital (ver ../types.ts): armar con NAND, y con lo ya armado, compuertas,
// un multiplexor y sumadores, y comprobarlos con su tabla de verdad entera.

import type { PuzzleKind } from '../types';
import { Compuertas } from './Compuertas';
import { COMPUERTAS, type CompuertaDef } from './puzzles';

export type { CompuertaDef } from './puzzles';

export const compuertas: PuzzleKind<CompuertaDef> = {
  id: 'compuertas',
  name: 'Compuertas',
  tagline: 'Arma circuitos desde una sola compuerta NAND hasta un sumador de 2 bits, y pruébalos con su tabla de verdad.',
  howTo: [
    'Cada puzzle pide un circuito: una tabla de verdad que dice qué deben dar sus **salidas** con cada combinación de **entradas**. Al comienzo solo hay **NAND**; lo que armas en cada puzzle queda como **pieza** en los siguientes.',
    '',
    '- Elige una **pieza** y agrégala: aparece una tarjeta con su nombre, `P1`, `P2`… En cada entrada de la pieza elige de dónde viene: una entrada del circuito o la salida de otra pieza.',
    '- En **Salidas del circuito**, elige de dónde sale cada una. Una entrada o una salida puede alimentar a varias piezas a la vez.',
    '- Cada pieza solo puede depender de otras que no dependan de ella: un **ciclo** no se puede calcular y Probar lo rechaza.',
    '- **Probar** corre la tabla de verdad entera, marca cada fila que falla y dice la primera. No cuesta nada.',
    '',
    'Tres estrellas si usas el **par** o menos: el mínimo de piezas. Dos con una o dos de más, una con más. Las piezas sueltas, que no llegan a una salida, no cuentan.',
    '',
    '> Antes de cablear, mira la tabla: ¿en qué filas da 1? A veces es una pieza que ya tienes, con algo invertido.',
  ].join('\n'),
  puzzles: COMPUERTAS,
  Component: Compuertas,
};

export default compuertas;

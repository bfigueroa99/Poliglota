// Maquetar, el tipo de puzzle de CSS (ver ../types.ts): acomodar las cajas de la bodega en sus marcas escribiendo
// flexbox y grid, con un modelo de la disposición que calcula lo mismo que el navegador (./layout.ts).

import type { PuzzleKind } from '../types';
import { Maquetar } from './Maquetar';
import { MAQUETAR, type MaquetarDef } from './puzzles';

export type { MaquetarDef } from './puzzles';

export const maquetar: PuzzleKind<MaquetarDef> = {
  id: 'maquetar',
  name: 'Maquetar',
  tagline: 'Acomoda las cajas de la bodega en sus marcas escribiendo CSS: primero flexbox, después grid.',
  howTo: [
    'Cada puzzle muestra la **bodega**, sus **cajas** (A, B, C…) y una **marca** para cada una. Escribe las declaraciones de CSS que las dejan en sus marcas: las de la bodega, como `justify-content: center;`, y en algunos puzzles las de cada caja.',
    '',
    '- La bodega y la tabla de abajo cambian mientras escribes: la tabla dice dónde queda cada caja y dónde está su marca, en px desde la esquina de arriba a la izquierda.',
    '- Cada puzzle dice qué propiedades entiende y qué valores acepta. Lo demás no se salta en silencio, como haría el navegador: **Probar** dice qué corregir.',
    '- **Probar** da el puzzle por resuelto si cada caja está en su marca. No cuesta nada.',
    '',
    'Tres estrellas si usas el **par** o menos: las declaraciones de la solución más corta que se conoce. Dos con una o dos de más, una con más.',
    '',
    '> Si una caja no va donde esperabas, mira en qué eje se movió: en fila, `justify-content` va a lo largo y `align-items` a lo alto.',
  ].join('\n'),
  puzzles: MAQUETAR,
  Component: Maquetar,
};

export default maquetar;

// Selectores, el tipo de puzzle de CSS (ver ../types.ts): escribir el selector que toma justo lo marcado en un árbol de
// HTML. Nada se aplica a la página: un motor en TypeScript (selector.ts), comparado con Chromium, dice qué toma.

import type { PuzzleKind } from '../types';
import { Selectores } from './Selectores';
import { SELECTORES, type SelectoresDef } from './puzzles';

export type { SelectoresDef } from './puzzles';

export const selectores: PuzzleKind<SelectoresDef> = {
  id: 'selectores',
  name: 'Selectores',
  tagline: 'Escribe el selector de CSS que toma justo lo marcado en la bodega, ni más ni menos.',
  howTo: [
    'Cada puzzle muestra la **bodega** de la nave como HTML, dibujada y escrita, con algunos elementos **marcados**. Escribe un selector de CSS que tome justo esos: ni uno más, ni uno menos.',
    '',
    '- Mientras escribes, el dibujo y el HTML dicen qué toma tu selector: lo marcado que ya tomas, lo que falta y lo que sobra.',
    '- Cada puzzle dice también qué **no** debe tomar: lo que se parece a lo marcado y no lo es.',
    '- Valen etiquetas, `*`, `.clase`, `#id`, atributos como `[data-destino=marte]`, los combinadores (un espacio, `>`, `+` y `~`), la coma, `:first-child`, `:last-child`, `:nth-child(…)` y `:not(…)`. Lo demás se rechaza con un mensaje que dice qué vale.',
    '- **Probar** da el puzzle por resuelto si toma justo lo marcado. No cuesta nada.',
    '',
    'Tres estrellas si tu selector no pasa del **par**, el largo del más corto que se conoce, en caracteres. Los espacios no cuentan, salvo el que dice «dentro de». Dos con unos pocos de más, una con más.',
    '',
    '> Aquí el selector no se aplica a la página: nada cambia de color. Solo se mira a quién toma.',
  ].join('\n'),
  puzzles: SELECTORES,
  Component: Selectores,
};

export default selectores;

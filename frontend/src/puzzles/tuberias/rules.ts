// Las reglas de las Tuberías: cuánto le falta a la salida para calzar con el objetivo (lo que se anuncia mientras se
// arma) y las estrellas según el par.

import type { PuzzleResult } from '../types';
import { plural } from '../../ui/plural';
import { splitLines } from './sim';

export interface Comparison {
  match: boolean;
  /** Una frase para el jugador: «¡La salida calza!», «Le faltan 2 líneas; las 3 que tiene calzan.» */
  message: string;
}

/** «la 3», «las 2 primeras». */
const firstOnes = (n: number) => (n === 1 ? 'la primera' : `las ${n} primeras`);

/** Compara la salida de la tubería con el objetivo, línea a línea, y dice qué tan cerca está. */
export function compareOutput(actual: string, target: string): Comparison {
  if (actual === target) return { match: true, message: '¡La salida calza!' };
  const a = splitLines(actual);
  const t = splitLines(target);
  if (a.length === 0) return { match: false, message: `La salida está vacía; el objetivo tiene ${plural(t.length, 'línea')}.` };
  const sameAt = (k: number) => a[k] === t[k];
  let prefix = 0;
  while (prefix < Math.min(a.length, t.length) && sameAt(prefix)) prefix++;
  const firstDiff = `la primera distinta es la línea ${prefix + 1}`;

  if (a.length < t.length) {
    const missing = t.length - a.length;
    const head = missing === 1 ? 'Le falta 1 línea' : `Le faltan ${missing} líneas`;
    const tail = prefix === a.length ? (a.length === 1 ? 'la que tiene calza' : `las ${a.length} que tiene calzan`) : firstDiff;
    return { match: false, message: `${head}; ${tail}.` };
  }
  if (a.length > t.length) {
    const extra = a.length - t.length;
    const head = extra === 1 ? 'Le sobra 1 línea' : `Le sobran ${extra} líneas`;
    const tail = prefix === t.length ? `${firstOnes(t.length)} ${t.length === 1 ? 'calza' : 'calzan'}` : firstDiff;
    return { match: false, message: `${head}; ${tail}.` };
  }
  const wrong = a.filter((line, k) => line !== t[k]).length;
  if (wrong === 0) return { match: false, message: 'Las líneas calzan, pero cambia el salto de línea del final.' };
  if ([...a].sort().join('\n') === [...t].sort().join('\n')) {
    return { match: false, message: 'Tiene las mismas líneas que el objetivo, pero en otro orden.' };
  }
  const all = `Tiene ${plural(a.length, 'línea')}, como el objetivo`;
  return {
    match: false,
    message: wrong === 1 ? `${all}, pero no calza la ${prefix + 1}.` : `${all}, pero no calzan ${wrong}; ${firstDiff}.`,
  };
}

/** Tres estrellas en el par o bajo él; dos con uno o dos comandos de más; una con más. */
export function starsFor(used: number, par: number): 1 | 2 | 3 {
  if (used <= par) return 3;
  return used <= par + 2 ? 2 : 1;
}

/** El resultado de una tubería que calzó: estrellas y una línea que lo dice contra el par. */
export function rate(used: number, par: number): PuzzleResult {
  const count = plural(used, 'comando');
  const detail = used < par ? `¡Bajo par! ${count} (par ${par})` : used === par ? `En el par: ${count}` : `${count} (par ${par})`;
  return { stars: starsFor(used, par), detail };
}

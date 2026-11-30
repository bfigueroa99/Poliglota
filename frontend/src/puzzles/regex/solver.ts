// Un buscador de soluciones por fuerza bruta, con poda: lo usan las pruebas para comprobar que cada crucigrama tiene
// una sola solución sobre el alfabeto de las casillas. No lo usa la app.
//
// Primero arma, para cada línea, todas las cadenas del alfabeto que cumplen sus pistas (26⁴ = 456 976 como mucho,
// en un tablero de 4×4). Después elige las filas de arriba abajo, y poda en cuanto una columna empieza con algo
// que ninguna de sus candidatas empieza.

import { ALPHABET, compile, type RegexPuzzle } from './logic';

/** Todas las cadenas de `length` letras del alfabeto que cumplen todas las pistas. */
export function lineCandidates(patterns: string[], length: number, alphabet = ALPHABET): string[] {
  const res = patterns.map(compile);
  const out: string[] = [];
  const buf: string[] = new Array(length);
  const walk = (i: number) => {
    if (i === length) {
      const text = buf.join('');
      if (res.every((re) => re.test(text))) out.push(text);
      return;
    }
    for (const ch of alphabet) {
      buf[i] = ch;
      walk(i + 1);
    }
  };
  walk(0);
  return out;
}

/** Las soluciones del crucigrama (una cadena por fila), hasta `limit`. */
export function solutions(puzzle: RegexPuzzle, { alphabet = ALPHABET, limit = 2 } = {}): string[][] {
  const height = puzzle.rows.length;
  const width = puzzle.cols.length;
  const rowCands = puzzle.rows.map((clues) => lineCandidates(clues.map((c) => c.pattern), width, alphabet));
  const colPrefixes = puzzle.cols.map((clues) => {
    const set = new Set<string>();
    for (const word of lineCandidates(clues.map((c) => c.pattern), height, alphabet)) {
      for (let k = 1; k <= height; k++) set.add(word.slice(0, k));
    }
    return set;
  });

  const found: string[][] = [];
  const chosen: string[] = [];
  const cols: string[] = new Array(width).fill('');
  const walk = (r: number) => {
    if (found.length >= limit) return;
    if (r === height) {
      found.push([...chosen]);
      return;
    }
    for (const word of rowCands[r]) {
      let fits = true;
      for (let c = 0; c < width && fits; c++) fits = colPrefixes[c].has(cols[c] + word[c]);
      if (!fits) continue;
      for (let c = 0; c < width; c++) cols[c] += word[c];
      chosen.push(word);
      walk(r + 1);
      chosen.pop();
      for (let c = 0; c < width; c++) cols[c] = cols[c].slice(0, -1);
    }
  };
  walk(0);
  return found;
}

// Corrección de respuestas escritas y utilidades para barajar.

import { fnv1a } from './review';
import type { FixExercise, InputExercise, SyntaxId } from './types';

/**
 * Normaliza una respuesta escrita: sin espacios a los lados, uno solo entre palabras y ninguno junto a los
 * símbolos. Así `let mut x = 5;` y `let mut x=5;` valen lo mismo, pero `letmut` no vale por `let mut`.
 */
export function normalizeAnswer(s: string, caseSensitive = false): string {
  const t = s
    .normalize('NFC')
    .trim()
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\s+/g, ' ')
    .replace(/\s*([^\p{L}\p{N}_\s])\s*/gu, '$1');
  return caseSensitive ? t : t.toLowerCase();
}

/**
 * Las opciones de una letra de un comando (`-la`, `+x`, `u=rwx`), como se escribieron: en la terminal, con otra caja son
 * otra opción. `chmod +X` no deja ejecutar, `grep -V` dice la versión y `kubectl get pods -L` no filtra.
 */
function shellOptions(s: string): string {
  return (s.match(/(?<!\S)(?:-|[ugoa]*[+=])[a-z]+/gi) ?? []).join(' ');
}

/**
 * Corrige una respuesta escrita. `syntax` es la de la pista: solo en las de prosa (`plain`) el punto final que pone el
 * teclado del teléfono no cuenta; en las demás, una respuesta sin símbolos puede ser una orden (`git merge buscar`)
 * o un número de código (`255`, y `255.` es un float en Rust), y ahí el punto cambia lo que se escribió.
 */
export function checkInput(ex: InputExercise, value: string, syntax?: SyntaxId): boolean {
  const v = normalizeAnswer(value, ex.caseSensitive);
  if (v === '') return false;
  const options = syntax === 'bash' ? shellOptions(value) : null;
  const answers = ex.answers.filter((a) => options === null || shellOptions(a) === options).map((a) => normalizeAnswer(a, ex.caseSensitive));
  if (answers.includes(v)) return true;
  // El doble espacio del teclado del teléfono (iOS, Gboard) escribe «. »: «negarte» llega como «negarte.». Ese
  // punto final no cuenta en una pista de prosa, en una respuesta hecha solo de palabras. Sí cuenta en las demás
  // pistas, en un hueco de código (`5.` es otro valor que `5`), en una orden con símbolos (`:w.`), con `caseSensitive`
  // (teclas de Vim: `dd.` borra dos líneas) y cuando alguna respuesta lleva punto: ahí es parte de lo que se pregunta.
  if (syntax !== 'plain' || ex.code || ex.caseSensitive || answers.some((a) => a.includes('.')) || !v.endsWith('.')) return false;
  const bare = v.slice(0, -1);
  return /^[\p{L}\p{N}]+( [\p{L}\p{N}]+)*$/u.test(bare) && answers.includes(bare);
}

/**
 * La línea corregida de un `fix`: como una respuesta escrita, pero en código las mayúsculas importan. En SQL solo importan
 * dentro de un texto: `order by edad desc` es lo mismo que `ORDER BY edad DESC`, y `'ana'` no es `'Ana'`.
 */
export function checkFix(ex: FixExercise, value: string, syntax?: SyntaxId): boolean {
  const normal = (s: string) => {
    const line = normalizeAnswer(s, true);
    return syntax === 'sql' ? line.replace(/'[^']*'|[^']+/g, (part) => (part.startsWith("'") ? part : part.toLowerCase())) : line;
  };
  const v = normal(value);
  return ex.answers.some((a) => normal(a) === v);
}

/** Un generador pseudoaleatorio con semilla, para que el orden barajado no cambie entre renders. */
export function seededRandom(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 2 ** 32;
  };
}

/** Baraja los índices 0..n-1 sin dejarlos en su orden original (si n > 1). */
export function shuffledIndices(n: number, seed: number): number[] {
  const rand = seededRandom(seed);
  const idx = Array.from({ length: n }, (_, i) => i);
  for (let attempt = 0; attempt < 10; attempt++) {
    shuffle(idx, rand);
    if (n < 2 || idx.some((v, i) => v !== i)) return idx;
  }
  // Diez intentos sin suerte: basta con rotar uno.
  return [...idx.slice(1), idx[0]];
}

/** Fisher-Yates en el lugar: cada orden con la misma probabilidad, si `rand` es uniforme. */
function shuffle(idx: number[], rand: () => number): number[] {
  for (let i = idx.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [idx[i], idx[j]] = [idx[j], idx[i]];
  }
  return idx;
}

/**
 * La semilla de un turno de la partida: su lugar en la partida (`index`), el número de turno (`attempt`, que sube en
 * cada «Continuar» y en cada reintento) y la clave del ejercicio (`key`, la de `SessionItem`). Sin la clave, una
 * partida sin errores usaba las mismas semillas en cualquier nivel, y la primera pregunta tenía la correcta siempre
 * abajo (#447). Las tres se guardan al dejar una partida a medias (`core/resume.ts`): retomada, se ve el mismo orden.
 */
export function turnSeed(index: number, attempt: number, key: string): number {
  return mixSeed(index * 7919 + attempt * 104729 + 1, fnv1a(key));
}

/** Una semilla nueva a partir de otra y de una sal (el final de splitmix32): dos sales dan dos secuencias sin relación. */
export function mixSeed(seed: number, salt: number): number {
  let z = (seed + Math.imul(salt, 0x9e3779b9)) | 0;
  z = Math.imul(z ^ (z >>> 16), 0x85ebca6b);
  z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35);
  return (z ^ (z >>> 16)) >>> 0;
}

/**
 * El orden en que se muestran las opciones de un `choice` o de una `trap`: cualquiera, con la misma probabilidad.
 * No sale de `shuffledIndices`, que nunca deja el orden original: como 9 de cada 10 semillas ponen la correcta en el
 * índice 0, eso la alejaba de arriba (con tres opciones, arriba 1 de cada 5 veces; con dos, nunca). Y la semilla
 * se mezcla: la del reproductor es chica y seguida, y con el xorshift sin mezclar la correcta quedaba abajo dos turnos
 * seguidos un tercio de las veces que tocaba (#447). Baraja solo la vista: la respuesta se guarda por su índice, no por su lugar.
 */
export function optionOrder(n: number, seed: number): number[] {
  return shuffle(Array.from({ length: n }, (_, i) => i), seededRandom(mixSeed(seed, 0)));
}

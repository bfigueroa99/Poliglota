// Corrección de respuestas escritas y utilidades para barajar.

import type { InputExercise } from './types';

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

export function checkInput(ex: InputExercise, value: string): boolean {
  const v = normalizeAnswer(value, ex.caseSensitive);
  if (v === '') return false;
  return ex.answers.some((a) => normalizeAnswer(a, ex.caseSensitive) === v);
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
    for (let i = n - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [idx[i], idx[j]] = [idx[j], idx[i]];
    }
    if (n < 2 || idx.some((v, i) => v !== i)) return idx;
  }
  // Diez intentos sin suerte: basta con rotar uno.
  return [...idx.slice(1), idx[0]];
}

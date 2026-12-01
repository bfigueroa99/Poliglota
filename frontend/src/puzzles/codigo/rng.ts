// Un generador pseudoaleatorio con semilla y sus ayudas, para lo que se arma con datos inventados: las pruebas grandes
// del Banco de pruebas y las entradas de las Transmisiones. Con la misma semilla sale siempre lo mismo, en cualquier
// navegador y en las pruebas.

import { seededRandom } from '../../core/answers';

export class Rng {
  private readonly next: () => number;

  constructor(seed: number) {
    this.next = seededRandom(seed);
  }

  /** Un número en [0, 1). */
  float(): number {
    return this.next();
  }

  /** Un entero entre `lo` y `hi`, los dos incluidos. */
  int(lo: number, hi: number): number {
    return lo + Math.floor(this.next() * (hi - lo + 1));
  }

  /** Verdadero con probabilidad `p`. */
  chance(p: number): boolean {
    return this.next() < p;
  }

  pick<T>(items: readonly T[]): T {
    return items[Math.floor(this.next() * items.length)];
  }

  /** Una copia barajada (Fisher-Yates). */
  shuffle<T>(items: readonly T[]): T[] {
    const out = [...items];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }
}

/** Mezcla un texto en una semilla de 32 bits (FNV-1a con la mezcla final de MurmurHash3, como core/daily.ts). */
export function seedOf(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0 || 1;
}

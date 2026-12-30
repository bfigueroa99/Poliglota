// El camino andado, para las pruebas que juegan puzzles o talleres sin mirar cómo se abren: los niveles que los abren,
// saltados con la prueba del mundo (no cuentan para los logros ni las monedas de haberlos jugado).

import type { LevelRecord } from '../core/game';
import { PUZZLE_GATES, WORKSHOP_GATES } from '../puzzles/gates';

const at = '2026-01-01T10:00:00.000Z';

/** Un registro por cada nivel que abre algo: con ellos, todos los puzzles y talleres están abiertos. */
export function pathWalked(): Record<string, LevelRecord> {
  const gates = [...Object.values(PUZZLE_GATES).flatMap((kind) => Object.values(kind)), ...Object.values(WORKSHOP_GATES)];
  return Object.fromEntries(gates.map((gate) => [gate[0], { stars: 1, completions: 1, firstAt: at, lastAt: at, skipped: true }]));
}

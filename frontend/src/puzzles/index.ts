// Los dieciocho tipos de puzzle con su componente, en el orden de la sección (el de ./catalog.ts). Las pantallas de la
// sección (screens/Puzzles.tsx y screens/PuzzlePlay.tsx) los muestran todos igual, a través del contrato de ./types.ts.

import { automatas } from './automatas';
import { banco } from './banco';
import { compuertas } from './compuertas';
import { isPuzzleOpen, PUZZLE_KIND_IDS } from './catalog';
import { fabrica } from './fabrica';
import { fantasma } from './fantasma';
import { invernadero } from './invernadero';
import { laberinto } from './laberinto';
import { maquetar } from './maquetar';
import { misterio } from './misterio';
import { permisos } from './permisos';
import { planificador } from './planificador';
import { ramas } from './ramas';
import { registros } from './registros';
import { regex } from './regex';
import { selectores } from './selectores';
import { subredes } from './subredes';
import { transmisiones } from './transmisiones';
import { tuberias } from './tuberias';
import type { PuzzleDef, PuzzleKind, PuzzleKindId } from './types';

const BY_ID: Record<PuzzleKindId, PuzzleKind> = { laberinto, regex, tuberias, ramas, fantasma, invernadero, fabrica, banco, transmisiones, misterio, automatas, compuertas, maquetar, permisos, selectores, subredes, planificador, registros };

export const PUZZLE_KINDS: readonly PuzzleKind[] = PUZZLE_KIND_IDS.map((id) => BY_ID[id]);

/** Un puzzle de la sección, con su tipo y dónde está. */
export interface PuzzleRef {
  kind: PuzzleKind;
  puzzle: PuzzleDef;
}

/** El puzzle de una ruta (`#puzzle-tipo--id`), o null si no existe. */
export function findPuzzle(kindId: string, puzzleId: string): PuzzleRef | null {
  const kind = PUZZLE_KINDS.find((k) => k.id === kindId);
  const puzzle = kind?.puzzles.find((p) => p.id === puzzleId);
  return kind && puzzle ? { kind, puzzle } : null;
}

/** Todos los puzzles en el orden de la sección: cada tipo, de fácil a difícil. */
export const ALL_PUZZLES: readonly PuzzleRef[] = PUZZLE_KINDS.flatMap((kind) => kind.puzzles.map((puzzle) => ({ kind, puzzle })));

/**
 * El que sigue en el orden de la sección (al terminar un tipo, el primero del siguiente), o null después del último.
 * Se salta los que todavía no se abren, por su día (`today`, `AAAA-MM-DD`) o por el camino (`unlocked`): «Siguiente
 * puzzle» no lleva a uno cerrado.
 */
export function puzzleAfter(kindId: string, puzzleId: string, today: string, unlocked: (r: PuzzleRef) => boolean = () => true): PuzzleRef | null {
  const i = ALL_PUZZLES.findIndex((r) => r.kind.id === kindId && r.puzzle.id === puzzleId);
  if (i < 0) return null;
  return ALL_PUZZLES.slice(i + 1).find((r) => isPuzzleOpen(r.puzzle, today) && unlocked(r)) ?? null;
}

// Los juegos de programar y cómo se corre un programa en cada uno. Lo usan el worker (programs.worker.ts) y, donde no
// hay workers (las pruebas de pantalla), runner-client.ts en el mismo hilo. Cada juego devuelve lo que su pantalla
// necesita para reproducir la corrida.

import { FABRICA } from '../fabrica/puzzles';
import { runFactoryProgram, type FactoryOutcome } from '../fabrica/run';
import { INVERNADERO } from '../invernadero/puzzles';
import { runProgram as runInvernadero, type RunOutcome } from '../invernadero/run';
import type { Lang, RunOptions } from './run';

export interface Outcomes {
  invernadero: RunOutcome;
  fabrica: FactoryOutcome;
}

export type GameId = keyof Outcomes;

type Runner<G extends GameId> = (puzzleId: string, lang: Lang, code: string, options: RunOptions) => Promise<Outcomes[G]> | null;

export const GAMES: { [G in GameId]: Runner<G> } = {
  invernadero: (puzzleId, lang, code, options) => {
    const puzzle = INVERNADERO.find((p) => p.id === puzzleId);
    return puzzle ? runInvernadero(puzzle, lang, code, options) : null;
  },
  fabrica: (puzzleId, lang, code, options) => {
    const puzzle = FABRICA.find((p) => p.id === puzzleId);
    return puzzle ? runFactoryProgram(puzzle, lang, code, options) : null;
  },
};

/** Corre un programa en un juego, o null si ese puzzle no existe. */
export function runGame<G extends GameId>(game: G, puzzleId: string, lang: Lang, code: string, options: RunOptions): Promise<Outcomes[G]> | null {
  return (GAMES[game] as Runner<G>)(puzzleId, lang, code, options);
}

// Los juegos de programar y cómo se corre un programa en cada uno. Lo usan el worker (programs.worker.ts) y, donde no
// hay workers (las pruebas de pantalla), runner-client.ts en el mismo hilo. Cada juego devuelve lo que su pantalla
// necesita: la reproducción de la corrida (el Invernadero, la Fábrica), el resultado de cada prueba (el Banco de
// pruebas), lo que imprimió el programa (las Transmisiones) o lo que hizo un paso de un taller (sus variables y sus
// llamadas). `data` es lo que el juego necesita además del código: la tanda de pruebas del Banco, la entrada de una
// Transmisión, lo que el paso de un taller pide mirar.

import { BATCHES, judge, type Batch, type JudgeOutcome } from '../banco/judge';
import { KATAS } from '../banco/katas';
import { FABRICA } from '../fabrica/puzzles';
import { runFactoryProgram, type FactoryOutcome } from '../fabrica/run';
import { INVERNADERO } from '../invernadero/puzzles';
import { runProgram as runInvernadero, type RunOutcome } from '../invernadero/run';
import { runStep } from '../../workshops/run';
import type { Inspect, StepRun } from '../../workshops/types';
import type { CodeOutcome, Lang, RunOptions } from './run';
import { runScript } from './script';

export interface Outcomes {
  invernadero: RunOutcome;
  fabrica: FactoryOutcome;
  banco: JudgeOutcome;
  transmisiones: CodeOutcome;
  /** Un paso de un taller (workshops/): lo que hizo el programa, para que la página corra las pruebas del paso. */
  taller: StepRun;
  /** Un paso de un taller de React: el componente leído, no corrido (workshops/jsx-reader.ts). */
  react: StepRun;
}

export type GameId = keyof Outcomes;

type Runner<G extends GameId> = (puzzleId: string, lang: Lang, code: string, options: RunOptions, data: string) => Promise<Outcomes[G]> | null;

const isBatch = (data: string): data is Batch => (BATCHES as readonly string[]).includes(data);

export const GAMES: { [G in GameId]: Runner<G> } = {
  invernadero: (puzzleId, lang, code, options) => {
    const puzzle = INVERNADERO.find((p) => p.id === puzzleId);
    return puzzle ? runInvernadero(puzzle, lang, code, options) : null;
  },
  fabrica: (puzzleId, lang, code, options) => {
    const puzzle = FABRICA.find((p) => p.id === puzzleId);
    return puzzle ? runFactoryProgram(puzzle, lang, code, options) : null;
  },
  banco: (puzzleId, lang, code, options, data) => {
    const kata = KATAS.find((k) => k.id === puzzleId);
    return kata && isBatch(data) ? judge(kata, lang, code, data, options) : null;
  },
  // La entrada viene armada desde la página: el worker no sabe la semilla del dispositivo.
  transmisiones: (_puzzleId, lang, code, options, data) => runScript(lang, code, data, options),
  // Qué mirar después de correr (los nombres y las llamadas del paso) viene de la página, como JSON: así el worker no
  // carga el contenido de los talleres.
  taller: (_workshopId, lang, code, options, data) => runStep(lang, code, JSON.parse(data || '{}') as Inspect, options),
  // El lenguaje no cuenta: el componente no corre como JavaScript, lo lee jsx-reader.ts.
  react: async (_workshopId, _lang, code, options, data) => {
    if (!options.loadReact) throw new Error('El lector de React no está disponible aquí');
    return (await options.loadReact()).runReactStep(code, JSON.parse(data || '{}') as Inspect);
  },
};

/** Corre un programa en un juego, o null si ese puzzle (o esa tanda) no existe. */
export function runGame<G extends GameId>(game: G, puzzleId: string, lang: Lang, code: string, options: RunOptions, data = ''): Promise<Outcomes[G]> | null {
  return (GAMES[game] as Runner<G>)(puzzleId, lang, code, options, data);
}

// Corre el programa del jugador contra la bahía y devuelve lo que pasó: la lista de acciones (que la pantalla
// reproduce), lo que imprimió y el error, si hubo. Lo de correr código en cada lenguaje es común con la Fábrica y
// vive en codigo/run.ts; aquí va solo lo del Invernadero: su simulador y su biblioteca.

import { runCode, type Lang, type OutLine, type Program, type RunOptions } from '../codigo/run';
import { makeApi } from './api';
import { PYTHON_LIB, PYTHON_NAMES } from './python';
import { Bay, type Action, type BayDef, type Status } from './sim';

export { MAX_OUTPUT_LINES } from '../codigo/run';
export type { Lang, OutLine, PythonRuntime, RunOptions } from '../codigo/run';

export interface RunOutcome {
  actions: Action[];
  /** `running` si el programa terminó antes de cumplir la meta y con batería. */
  status: Status;
  output: OutLine[];
  /** El error que cortó el programa, ya explicado. */
  error: string | null;
}

/** La bahía vista como un programa: sus líneas y su biblioteca. */
export function bayProgram(bay: Bay): Program {
  return {
    send: (line) => bay.handle(line),
    jsApi: makeApi,
    python: { lib: PYTHON_LIB, names: PYTHON_NAMES },
  };
}

export async function runProgram(def: BayDef, lang: Lang, code: string, options: RunOptions = {}): Promise<RunOutcome> {
  const bay = new Bay(def);
  const { output, error } = await runCode(bayProgram(bay), lang, code, options);
  return { actions: [...bay.actions], status: bay.status, output, error };
}

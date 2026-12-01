// Corre el programa que arma la fábrica y devuelve lo que armó (su lista de edificios), lo que imprimió, los
// edificios que no se pudieron poner y el error, si hubo. La fábrica corre después, en la pantalla (o en el puente):
// aquí solo se construye.

import { runCode, type Lang, type OutLine, type Program, type RunOptions } from '../codigo/run';
import { makeApi } from './api';
import { PYTHON_LIB, PYTHON_NAMES } from './python';
import { Factory, type FactoryDef, type Placement } from './sim';

export interface FactoryOutcome {
  layout: Placement[];
  output: OutLine[];
  error: string | null;
  /** Las órdenes de construir que no se pudieron cumplir, con su respuesta, para contarlas en la consola. */
  refused: { line: string; reply: string }[];
}

/** Los rechazos que se cuentan: más ya no ayudan a entender qué pasó. */
const MAX_REFUSED = 40;

/** La fábrica vista como un programa: sus líneas, su biblioteca y lo que se rechazó. */
export function factoryProgram(factory: Factory, refused: FactoryOutcome['refused']): Program {
  return {
    send: (line) => {
      const reply = factory.handle(line);
      if (/^(place|remove)\b/.test(line.trim()) && reply !== 'ok' && refused.length < MAX_REFUSED) refused.push({ line: line.trim(), reply });
      return reply;
    },
    jsApi: makeApi,
    python: { lib: PYTHON_LIB, names: PYTHON_NAMES },
  };
}

export async function runFactoryProgram(def: FactoryDef, lang: Lang, code: string, options: RunOptions = {}): Promise<FactoryOutcome> {
  const factory = new Factory(def);
  const refused: FactoryOutcome['refused'] = [];
  const { output, error } = await runCode(factoryProgram(factory, refused), lang, code, options);
  return { layout: factory.layout(), output, error, refused };
}

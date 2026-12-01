// Corre el programa del jugador contra el simulador y devuelve lo que pasó: la lista de acciones (que la pantalla
// reproduce), lo que imprimió y el error, si hubo. Lo usa el worker (bot.worker.ts) en el navegador y las pruebas
// directamente: aquí no hay nada del DOM ni de los workers.
//
// El programa corre de un tirón, sin esperas: el simulador está en el mismo hilo y cada orden se contesta al
// instante. La animación viene después, cuando la página reproduce las acciones.

import { API_NAMES, BotError, makeApi, RUN_ENDED, show } from './api';
import { PYTHON_BROWSER_RUN, PYTHON_LIB } from './python';
import { Bay, type Action, type BayDef, type Status } from './sim';

export type Lang = 'javascript' | 'typescript' | 'python';

export interface OutLine {
  kind: 'out' | 'err';
  text: string;
}

export interface RunOutcome {
  actions: Action[];
  /** `running` si el programa terminó antes de cumplir la meta y con batería. */
  status: Status;
  output: OutLine[];
  /** El error que cortó el programa, ya explicado. */
  error: string | null;
}

/** Lo que se usa de Pyodide: así las pruebas le pasan el de Node y el worker el del navegador. */
export interface PythonRuntime {
  globals: { set(name: string, value: unknown): void; get(name: string): unknown };
  runPython(code: string): unknown;
  setStdout(options: { batched: (text: string) => void }): void;
  setStderr(options: { batched: (text: string) => void }): void;
}

export interface RunOptions {
  /** Carga Python la primera vez (tarda): solo se llama si el programa es de Python. */
  loadPython?: () => Promise<PythonRuntime>;
  /** Quita los tipos de TypeScript: solo se llama si el programa es de TypeScript. */
  stripTypes?: (code: string) => Promise<string>;
}

/** Un programa que imprime en un bucle no debería llenar la memoria de la página. */
export const MAX_OUTPUT_LINES = 2000;

export async function runProgram(def: BayDef, lang: Lang, code: string, options: RunOptions = {}): Promise<RunOutcome> {
  const bay = new Bay(def);
  const output: OutLine[] = [];
  const write = (kind: OutLine['kind'], text: string) => {
    if (output.length < MAX_OUTPUT_LINES) output.push({ kind, text });
    else if (output.length === MAX_OUTPUT_LINES) output.push({ kind: 'err', text: `(se cortó la salida: más de ${MAX_OUTPUT_LINES} líneas)` });
  };
  const send = (line: string) => bay.handle(line);
  let error: string | null = null;

  try {
    if (lang === 'python') {
      error = await runPython(code, send, write, options);
    } else {
      const source = lang === 'typescript' ? await strip(code, options) : code;
      error = runJavaScript(source, send, write);
    }
  } catch (e) {
    error = e instanceof Error ? e.message : show(e);
  }
  return { actions: [...bay.actions], status: bay.status, output, error };
}

async function strip(code: string, options: RunOptions): Promise<string> {
  if (!options.stripTypes) throw new Error('TypeScript no está disponible aquí');
  try {
    return await options.stripTypes(code);
  } catch (e) {
    // Sucrase dice dónde: «Unexpected token (3:5)».
    throw new Error(`Error de sintaxis: ${e instanceof Error ? e.message : show(e)}`);
  }
}

/** Las líneas que agrega `new Function` antes del cuerpo: «function anonymous(…\n) {\n». */
const FUNCTION_HEADER_LINES = 2;

function runJavaScript(code: string, send: (line: string) => string, write: (kind: OutLine['kind'], text: string) => void): string | null {
  const api = makeApi(send, (text) => write('out', text));
  const console = {
    log: (...a: unknown[]) => write('out', a.map(show).join(' ')),
    info: (...a: unknown[]) => write('out', a.map(show).join(' ')),
    warn: (...a: unknown[]) => write('err', a.map(show).join(' ')),
    error: (...a: unknown[]) => write('err', a.map(show).join(' ')),
  };
  let program: (...args: unknown[]) => unknown;
  try {
    program = new Function(...API_NAMES, 'console', `"use strict";\n${code}`) as typeof program;
  } catch (e) {
    return `Error de sintaxis: ${e instanceof Error ? e.message : show(e)}`;
  }
  try {
    program(...API_NAMES.map((n) => api[n]), console);
    return null;
  } catch (e) {
    if (e === RUN_ENDED) return null;
    return describeJsError(e);
  }
}

function describeJsError(e: unknown): string {
  if (!(e instanceof Error)) return `Tu programa lanzó ${show(e)}`;
  // La línea, si el motor la da: «<anonymous>:7:5». Se descuentan las del encabezado y la del "use strict".
  const m = /<anonymous>:(\d+):\d+/.exec(e.stack ?? '');
  const line = m ? Number(m[1]) - FUNCTION_HEADER_LINES - 1 : null;
  const where = line && line > 0 ? `Línea ${line}: ` : '';
  return e instanceof BotError ? `${where}${e.message}` : `${where}${e.name}: ${e.message}`;
}

async function runPython(code: string, send: (line: string) => string, write: (kind: OutLine['kind'], text: string) => void, options: RunOptions): Promise<string | null> {
  if (!options.loadPython) throw new Error('Python no está disponible aquí');
  const py = await options.loadPython();
  py.setStdout({ batched: (text) => write('out', text) });
  py.setStderr({ batched: (text) => write('err', text) });
  py.globals.set('_send', send);
  // La biblioteca se vuelve a definir en cada corrida: un programa anterior pudo haber pisado un nombre.
  py.runPython(PYTHON_LIB);
  py.runPython(PYTHON_BROWSER_RUN);
  const run = py.globals.get('__bot_run') as ((source: string) => string | null | undefined) & { destroy?: () => void };
  try {
    const error = run(code);
    return error ?? null;
  } finally {
    run.destroy?.();
  }
}

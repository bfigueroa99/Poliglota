// Corre el programa del jugador contra un juego que habla por líneas (el Invernadero, la Fábrica) y devuelve lo que
// imprimió y el error, si hubo. Cada juego pone su biblioteca: las funciones de JavaScript y TypeScript, y el código
// de Python. Lo usan el worker (programs.worker.ts) y las pruebas directamente: aquí no hay DOM ni workers.
//
// El programa corre de un tirón: el juego está en el mismo hilo y cada orden se contesta al instante. La animación
// viene después, cuando la página reproduce lo que pasó.

import type { TypeCheck } from '../../workshops/types';
import { RUN_ENDED, show } from './errors';
import { PYTHON_BASE, pythonBrowserRun } from './python';

export type Lang = 'javascript' | 'typescript' | 'python';

export interface OutLine {
  kind: 'out' | 'err';
  text: string;
}

export interface CodeOutcome {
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
  /** La entrada estándar: `read` llena el búfer que le dan con los bytes que siguen y dice cuántos (0 al final). */
  setStdin(options: { read: (buffer: Uint8Array) => number }): void;
}

export interface RunOptions {
  /** Carga Python la primera vez (tarda): solo se llama si el programa es de Python. */
  loadPython?: () => Promise<PythonRuntime>;
  /** Quita los tipos de TypeScript: solo se llama si el programa es de TypeScript. */
  stripTypes?: (code: string) => Promise<string>;
  /** Revisa los tipos con el compilador de verdad (workshops/type-checker.ts): solo lo usan los talleres de TypeScript. */
  checkTypes?: (code: string, snippets?: readonly string[]) => Promise<TypeCheck>;
  /** Carga el lector de los talleres de React (workshops/jsx-reader.ts), que lleva el compilador: solo lo usan ellos. */
  loadReact?: () => Promise<typeof import('../../workshops/jsx-reader')>;
}

/** Un juego, visto desde el programa: una puerta para las líneas y su biblioteca en cada lenguaje. */
export interface Program {
  send(line: string): string;
  /** Las funciones que ve un programa de JavaScript o TypeScript, en el orden de sus nombres. */
  jsApi(send: (line: string) => string, print: (text: string) => void): Record<string, (...args: never[]) => unknown>;
  /** La biblioteca de Python (se define sobre `_ask` de PYTHON_BASE) y los nombres que ve el programa. */
  python: { lib: string; names: readonly string[] };
}

/** Un programa que imprime en un bucle no debería llenar la memoria de la página. */
export const MAX_OUTPUT_LINES = 2000;

/** Una salida con tope: después de MAX_OUTPUT_LINES líneas, una sola que dice que se cortó. */
export function outputCollector(): { output: OutLine[]; write: (kind: OutLine['kind'], text: string) => void } {
  const output: OutLine[] = [];
  const write = (kind: OutLine['kind'], text: string) => {
    if (output.length < MAX_OUTPUT_LINES) output.push({ kind, text });
    else if (output.length === MAX_OUTPUT_LINES) output.push({ kind: 'err', text: `(se cortó la salida: más de ${MAX_OUTPUT_LINES} líneas)` });
  };
  return { output, write };
}

/** Lo que ve el programa como `console`: lo que imprime va a la salida. */
export function fakeConsole(write: (kind: OutLine['kind'], text: string) => void) {
  return {
    log: (...a: unknown[]) => write('out', a.map(show).join(' ')),
    info: (...a: unknown[]) => write('out', a.map(show).join(' ')),
    warn: (...a: unknown[]) => write('err', a.map(show).join(' ')),
    error: (...a: unknown[]) => write('err', a.map(show).join(' ')),
  };
}

export async function runCode(program: Program, lang: Lang, code: string, options: RunOptions = {}): Promise<CodeOutcome> {
  const { output, write } = outputCollector();
  let error: string | null = null;
  try {
    if (lang === 'python') {
      error = await runPython(program, code, write, options);
    } else {
      const source = lang === 'typescript' ? await strip(code, options) : code;
      error = runJavaScript(program, source, write);
    }
  } catch (e) {
    error = e instanceof Error ? e.message : show(e);
  }
  return { output, error };
}

/** Quita los tipos de un programa de TypeScript; si no se puede, el error dice dónde. */
export async function strip(code: string, options: RunOptions): Promise<string> {
  if (!options.stripTypes) throw new Error('TypeScript no está disponible aquí');
  try {
    return await options.stripTypes(code);
  } catch (e) {
    // Sucrase dice dónde: «Unexpected token (3:5)».
    throw new Error(`Error de sintaxis: ${e instanceof Error ? e.message : show(e)}`);
  }
}

/** Las líneas que agrega `new Function` antes del cuerpo: «function anonymous(…\n) {\n». */
export const FUNCTION_HEADER_LINES = 2;

function runJavaScript(program: Program, code: string, write: (kind: OutLine['kind'], text: string) => void): string | null {
  const api = program.jsApi((line) => program.send(line), (text) => write('out', text));
  const names = Object.keys(api);
  const console = fakeConsole(write);
  let run: (...args: unknown[]) => unknown;
  try {
    // El programa es del jugador y corre en su navegador, dentro de un worker que no ve la página ni el progreso.
    run = new Function(...names, 'console', `"use strict";\n${code}`) as typeof run;
  } catch (e) {
    return `Error de sintaxis: ${e instanceof Error ? e.message : show(e)}`;
  }
  try {
    run(...names.map((n) => api[n]), console);
    return null;
  } catch (e) {
    if (e === RUN_ENDED) return null;
    return describeJsError(e);
  }
}

/**
 * Explica un error de un programa armado con `new Function` y un "use strict" en la primera línea del cuerpo, con la
 * línea del programa del jugador si el motor la da.
 */
export function describeJsError(e: unknown): string {
  if (!(e instanceof Error)) return `Tu programa lanzó ${show(e)}`;
  // La línea, si el motor la da: «<anonymous>:7:5». Se descuentan las del encabezado y la del "use strict".
  const m = /<anonymous>:(\d+):\d+/.exec(e.stack ?? '');
  const line = m ? Number(m[1]) - FUNCTION_HEADER_LINES - 1 : null;
  const where = line && line > 0 ? `Línea ${line}: ` : '';
  return e.name === 'BotError' ? `${where}${e.message}` : `${where}${e.name}: ${e.message}`;
}

async function runPython(program: Program, code: string, write: (kind: OutLine['kind'], text: string) => void, options: RunOptions): Promise<string | null> {
  if (!options.loadPython) throw new Error('Python no está disponible aquí');
  const py = await options.loadPython();
  py.setStdout({ batched: (text) => write('out', text) });
  py.setStderr({ batched: (text) => write('err', text) });
  py.globals.set('_send', (line: string) => program.send(line));
  // La biblioteca se vuelve a definir en cada corrida: un programa anterior pudo haber pisado un nombre, y otro juego
  // pudo haber dejado la suya.
  py.runPython(PYTHON_BASE);
  py.runPython(program.python.lib);
  py.runPython(pythonBrowserRun(program.python.names));
  const run = py.globals.get('__bot_run') as ((source: string) => string | null | undefined) & { destroy?: () => void };
  try {
    return run(code) ?? null;
  } finally {
    run.destroy?.();
  }
}

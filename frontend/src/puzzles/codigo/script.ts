// Corre un programa que lee una entrada y escribe una respuesta: el de las Transmisiones. En JavaScript y TypeScript
// la entrada está en `INPUT`, un texto; en Python también en `INPUT`, y además en la entrada estándar (`input()` y
// `sys.stdin`), como la leería el mismo programa en un computador. Lo usan el worker (programs.worker.ts) y las
// pruebas directamente: aquí no hay DOM ni workers.

import { show } from './errors';
import { PYTHON_BASE, pythonBrowserRun } from './python';
import { describeJsError, fakeConsole, outputCollector, strip, type CodeOutcome, type Lang, type OutLine, type RunOptions } from './run';

export async function runScript(lang: Lang, code: string, input: string, options: RunOptions = {}): Promise<CodeOutcome> {
  const { output, write } = outputCollector();
  let error: string | null = null;
  try {
    if (lang === 'python') error = await runPythonScript(code, input, write, options);
    else error = runJsScript(lang === 'typescript' ? await strip(code, options) : code, input, write);
  } catch (e) {
    error = e instanceof Error ? e.message : show(e);
  }
  return { output, error };
}

function runJsScript(code: string, input: string, write: (kind: OutLine['kind'], text: string) => void): string | null {
  let run: (input: string, console: unknown) => unknown;
  try {
    // El programa es del jugador y corre en su navegador, dentro de un worker que no ve la página ni el progreso.
    run = new Function('INPUT', 'console', `"use strict";\n${code}`) as typeof run;
  } catch (e) {
    return `Error de sintaxis: ${e instanceof Error ? e.message : show(e)}`;
  }
  try {
    run(input, fakeConsole(write));
    return null;
  } catch (e) {
    return describeJsError(e);
  }
}

async function runPythonScript(code: string, input: string, write: (kind: OutLine['kind'], text: string) => void, options: RunOptions): Promise<string | null> {
  if (!options.loadPython) throw new Error('Python no está disponible aquí');
  const py = await options.loadPython();
  py.setStdout({ batched: (text) => write('out', text) });
  py.setStderr({ batched: (text) => write('err', text) });
  // La entrada como bytes, de a un búfer por lectura y 0 al final: `input()` lee una línea y `sys.stdin.read()` todo.
  // Se entrega con `read` y no con `stdin` (un texto por llamada) porque Pyodide corta ese texto en 8 KB: con una
  // entrada de 347 líneas, `sys.stdin.read()` veía 329.
  const bytes = new TextEncoder().encode(input.endsWith('\n') ? input : `${input}\n`);
  let offset = 0;
  py.setStdin({
    read: (buffer) => {
      const n = Math.min(buffer.length, bytes.length - offset);
      buffer.set(bytes.subarray(offset, offset + n));
      offset += n;
      return n;
    },
  });
  py.globals.set('INPUT', input);
  py.runPython(PYTHON_BASE);
  py.runPython(pythonBrowserRun(['INPUT']));
  const run = py.globals.get('__bot_run') as ((source: string) => string | null | undefined) & { destroy?: () => void };
  try {
    return run(code) ?? null;
  } finally {
    run.destroy?.();
  }
}

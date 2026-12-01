// Los programas que arman la fábrica, en los tres lenguajes del navegador: JavaScript, TypeScript (con Sucrase, como
// en el worker) y Python (con el mismo Pyodide que sirve la app, cargado desde node_modules: sin red).

import { join } from 'node:path';
import { transform } from 'sucrase';
import { describe, expect, it } from 'vitest';
import type { PythonRuntime, RunOptions } from '../codigo/run';
import { buildFactory } from './layout';
import { FABRICA } from './puzzles';
import { runFactoryProgram } from './run';

const first = FABRICA[0];
const stripTypes = async (code: string) => transform(code, { transforms: ['typescript'], disableESTransforms: true }).code;

let python: Promise<PythonRuntime> | null = null;
const loadPython = () => {
  python ??= (async () => {
    const dir = join(process.cwd(), 'node_modules', 'pyodide');
    const { loadPyodide } = (await import(/* @vite-ignore */ join(dir, 'pyodide.mjs'))) as { loadPyodide: (o: object) => Promise<PythonRuntime> };
    return loadPyodide({ indexURL: `${dir}/` });
  })();
  return python;
};
const options: RunOptions = { stripTypes, loadPython };

describe('JavaScript', () => {
  it('arma la fábrica, guarda lo que imprime y cuenta lo que no se pudo poner', async () => {
    const run = await runFactoryProgram(first, 'javascript', `for (let x = 0; x <= 8; x++) place('belt', x, 0, 'east');\nprint('costo', cost());`);
    expect(run.error).toBeNull();
    expect(run.output).toEqual([{ kind: 'out', text: 'costo 7' }]);
    expect(run.refused).toEqual([
      { line: 'place belt 0 0 east', reply: 'err occupied' },
      { line: 'place belt 8 0 east', reply: 'err occupied' },
    ]);
    expect(buildFactory(first, run.layout).run()).toBe('won');
  });

  it('explica un edificio, una dirección o una receta mal escritos, con su línea', async () => {
    expect((await runFactoryProgram(first, 'javascript', `place('belt', 1, 0, 'east');\nplace('cinta', 2, 0, 'east');`)).error).toBe(
      'Línea 2: place: no conozco el edificio "cinta". Usa "belt", "smelter", "press" o "mixer".',
    );
    expect((await runFactoryProgram(first, 'javascript', `place('belt', 1, 0, 'arriba')`)).error).toMatch(/no conozco la dirección "arriba"/);
    expect((await runFactoryProgram(first, 'javascript', `place('mixer', 1, 0, 'east')`)).error).toMatch(/la mezcladora necesita su receta/);
    expect((await runFactoryProgram(first, 'javascript', `place('belt', 1.5, 0, 'east')`)).error).toMatch(/x tiene que ser un número entero/);
  });

  it('las lecturas devuelven objetos', async () => {
    const run = await runFactoryProgram(first, 'javascript', `print(tile(0, 0), tile(1, 0), tile(8, 0), tile(20, 0), size(), goal())`);
    expect(run.output[0].text).toBe(
      '{"kind":"source","item":"ore","dir":"east","every":2,"recipe":null} {"kind":"floor","dir":null,"recipe":null,"item":null,"every":null} {"kind":"receiver","dir":null,"recipe":null,"item":null,"every":null} null {"width":9,"height":1} {"item":"ore","count":5,"ticks":25}',
    );
  });
});

describe('TypeScript', () => {
  it('quita los tipos y arma la fábrica', async () => {
    const code = `const xs: number[] = [1, 2, 3, 4, 5, 6, 7];\nfor (const x of xs) place('belt', x, 0, 'east' as string);`;
    const run = await runFactoryProgram(first, 'typescript', code, options);
    expect(run.error).toBeNull();
    expect(run.layout).toHaveLength(7);
  });
});

describe('Python', { timeout: 60_000 }, () => {
  it('arma la fábrica con la biblioteca y la consola recibe print', async () => {
    const run = await runFactoryProgram(first, 'python', `for x in range(1, 8):\n    place("belt", x, 0, "east")\nprint("costo", cost(), tile(0, 0).item, size())`, options);
    expect(run.error).toBeNull();
    expect(run.output.map((l) => l.text)).toEqual(['costo 7 ore (9, 1)']);
    expect(buildFactory(first, run.layout).run()).toBe('won');
  });

  it('explica los errores con la línea del programa', async () => {
    expect((await runFactoryProgram(first, 'python', `place("belt", 1, 0, "east")\nplace("mixer", 2, 0, "east")`, options)).error).toBe(
      `Línea 2: BotError: place: la mezcladora necesita su receta: "alloy" o "module".`,
    );
  });

  it('el Invernadero y la Fábrica comparten Python sin pisarse', async () => {
    const { runProgram } = await import('../invernadero/run');
    const { INVERNADERO } = await import('../invernadero/puzzles');
    const bay = await runProgram(INVERNADERO[0], 'python', `for _ in range(5):\n    move("east")\n    harvest()`, options);
    expect(bay.status).toBe('won');
    const run = await runFactoryProgram(first, 'python', `print(callable(globals().get("move")))\nplace("belt", 1, 0, "east")`, options);
    expect(run.error).toBeNull();
    expect(run.layout).toHaveLength(1);
  });
});

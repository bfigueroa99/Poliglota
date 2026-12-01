// Los programas del jugador en los tres lenguajes del navegador: JavaScript, TypeScript (con Sucrase, como en el
// worker) y Python (con el mismo Pyodide que sirve la app, cargado desde node_modules: sin red).

import { join } from 'node:path';
import { transform } from 'sucrase';
import { describe, expect, it } from 'vitest';
import { INVERNADERO } from './puzzles';
import { runProgram, type PythonRuntime, type RunOptions } from './run';

const row = INVERNADERO.find((p) => p.id === 'primera-fila')!;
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
  it('cumple la meta y guarda lo que imprime', async () => {
    const run = await runProgram(row, 'javascript', `for (let i = 0; i < 5; i++) { move('east'); print('cosecho', harvest()); }`);
    expect(run.status).toBe('won');
    expect(run.error).toBeNull();
    expect(run.output[0]).toEqual({ kind: 'out', text: 'cosecho lettuce' });
    expect(run.actions).toHaveLength(10);
  });

  it('un bucle que sigue después de ganar termina solo, sin error', async () => {
    const run = await runProgram(row, 'javascript', `while (true) { move('east'); harvest(); }`);
    expect(run.status).toBe('won');
    expect(run.error).toBeNull();
  });

  it('explica una dirección mal escrita, con su línea', async () => {
    const run = await runProgram(row, 'javascript', `move('east');\nharvest();\nmove('up');`);
    expect(run.error).toBe('Línea 3: move: no conozco la dirección "up". Usa "north", "south", "east" o "west".');
    expect(run.actions).toHaveLength(2);
  });

  it('explica un cultivo que no existe y una función mal escrita', async () => {
    expect((await runProgram(row, 'javascript', `plant('papa')`)).error).toMatch(/no conozco el cultivo "papa"/);
    expect((await runProgram(row, 'javascript', `harvets()`)).error).toMatch(/^Línea 1: ReferenceError: harvets is not defined/);
    expect((await runProgram(row, 'javascript', `move(east)`)).error).toMatch(/ReferenceError: east is not defined/);
  });

  it('avisa un error de sintaxis', async () => {
    expect((await runProgram(row, 'javascript', `for (;;`)).error).toMatch(/^Error de sintaxis/);
  });

  it('las lecturas devuelven objetos y números', async () => {
    const run = await runProgram(row, 'javascript', `print(look(), cell(1, 0), cell(9, 9), pos(), size(), battery(), need('lettuce'))`);
    expect(run.output[0].text).toBe(
      '{"floor":"tray","crop":null,"state":"none","water":0,"left":0} {"floor":"tray","crop":"lettuce","state":"ripe","water":0,"left":0} null {"x":0,"y":0} {"width":6,"height":1} 30 5',
    );
  });

  it('console.log también escribe en la consola del puzzle', async () => {
    const run = await runProgram(row, 'javascript', `console.log('hola', 1); console.error('ojo')`);
    expect(run.output).toEqual([
      { kind: 'out', text: 'hola 1' },
      { kind: 'err', text: 'ojo' },
    ]);
  });
});

describe('TypeScript', () => {
  it('quita los tipos y corre', async () => {
    const code = `type Dir = 'east' | 'west';\nconst go = (d: Dir): boolean => move(d) as boolean;\nfor (let i: number = 0; i < 5; i++) { go('east'); harvest(); }`;
    const run = await runProgram(row, 'typescript', code, options);
    expect(run.error).toBeNull();
    expect(run.status).toBe('won');
  });

  it('avisa un error de sintaxis con su posición', async () => {
    const run = await runProgram(row, 'typescript', `const x: = 3;`, options);
    expect(run.error).toMatch(/^Error de sintaxis: .*\(1:\d+\)/);
  });
});

describe('Python', { timeout: 60_000 }, () => {
  it('cumple la meta con la biblioteca del bot', async () => {
    const code = `for _ in range(5):\n    move("east")\n    print("cosecho", harvest())\nmove("east")  # la corrida ya terminó: aquí se cierra\nprint("nunca llega")`;
    const run = await runProgram(row, 'python', code, options);
    expect(run.error).toBeNull();
    expect(run.status).toBe('won');
    expect(run.output.map((l) => l.text)).toEqual(['cosecho lettuce', 'cosecho lettuce', 'cosecho lettuce', 'cosecho lettuce', 'cosecho lettuce']);
  });

  it('las lecturas son tuplas con nombre', async () => {
    const run = await runProgram(row, 'python', `c = cell(1, 0)\nprint(c.crop, c.state, look().crop, pos(), size(), cell(7, 0))`, options);
    expect(run.output.map((l) => l.text)).toEqual(['lettuce ripe None (0, 0) (6, 1) None']);
  });

  it('explica los errores con la línea del programa', async () => {
    expect((await runProgram(row, 'python', `move("east")\nmove("arriba")`, options)).error).toBe(
      `Línea 2: BotError: move: no conozco la dirección 'arriba'. Usa "north", "south", "east" o "west".`,
    );
    expect((await runProgram(row, 'python', `harvets()`, options)).error).toBe(`Línea 1: NameError: name 'harvets' is not defined`);
    expect((await runProgram(row, 'python', `for i in range(3)\n  move("east")`, options)).error).toMatch(/^Línea 1: .*SyntaxError/s);
  });

  it('cada corrida empieza de cero aunque la anterior haya pisado un nombre', async () => {
    await runProgram(row, 'python', `def move(d):\n    return False`, options);
    const run = await runProgram(row, 'python', `for _ in range(5):\n    move("east")\n    harvest()`, options);
    expect(run.status).toBe('won');
  });

  it.each(INVERNADERO.filter((p) => p.id === 'sembrar-y-esperar' || p.id === 'turno-de-riego').map((p) => [p.id, p] as const))(
    '%s: una solución en Python gana',
    async (_id, p) => {
      const code = [
        'width, height = size()',
        'path = [(x if y % 2 == 0 else width - 1 - x, y) for y in range(height) for x in range(width)]',
        'def step(a, b):',
        '    (x1, y1), (x2, y2) = a, b',
        '    move("east" if x2 > x1 else "west" if x2 < x1 else "south" if y2 > y1 else "north")',
        'def done():',
        '    return all(need(c) == 0 for c in ("lettuce", "tomato", "mushroom"))',
        'i, d = 0, 1',
        'while not done():',
        '    if i == 0 and tank() < 6:',
        '        refill()',
        '    here = look()',
        '    if here.state == "ripe":',
        '        harvest()',
        '    elif here.state == "growing" and here.water == 0 and tank() > 0:',
        '        water()',
        '    elif here.crop is None and here.floor == "tray" and need("lettuce") > 0:',
        '        plant("lettuce")',
        '    if not 0 <= i + d < len(path):',
        '        d = -d',
        '    step(path[i], path[i + d])',
        '    i += d',
      ].join('\n');
      const run = await runProgram(p, 'python', code, options);
      expect(run.error).toBeNull();
      expect(run.status).toBe('won');
    },
  );
});

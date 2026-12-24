// El corredor de los talleres: lo que ve una prueba de un programa de JavaScript, de TypeScript o de Python (su salida, su error, sus
// variables y sus llamadas), igual en los tres lenguajes.

import { describe, expect, it } from 'vitest';
import { nodeRunOptions as options } from '../test/python';
import { TYPESCRIPT_WORKSHOPS } from './content/typescript';
import { callPrinted, codeOnly, exactly, gradeStep, isFunction, logged, printed, rejected, returned, same, typed, valueOf } from './grade';
import { runStep } from './run';

describe('el corredor en JavaScript', () => {
  it('distingue un nombre que no existe de uno que vale undefined, y ve funciones, listas y objetos', async () => {
    const code = 'let empty;\nconst list = [1, "dos", true, null];\nconst ship = { name: "Aurora", crew: [1, 2] };\nfunction twice(n) { return n * 2; }\nconsole.log("hola", 2);';
    const run = await runStep('javascript', code, { vars: ['empty', 'list', 'ship', 'twice', 'nope'] });
    expect(run.error).toBeNull();
    expect(run.vars).toEqual({
      empty: { kind: 'other', type: 'undefined' },
      list: { kind: 'value', value: [1, 'dos', true, null] },
      ship: { kind: 'value', value: { name: 'Aurora', crew: [1, 2] } },
      twice: { kind: 'function', params: 1 },
      nope: { kind: 'missing' },
    });
    expect(printed(run)).toEqual(['hola 2']);
  });

  it('lo que no es JSON se nombra: NaN, un Map, una instancia de una clase', async () => {
    const run = await runStep('javascript', 'const a = 0 / 0;\nconst b = new Map();\nclass Box {}\nconst c = new Box();', { vars: ['a', 'b', 'c'] });
    expect(run.vars).toEqual({ a: { kind: 'other', type: 'NaN' }, b: { kind: 'other', type: 'Map' }, c: { kind: 'other', type: 'Box' } });
  });

  it('las llamadas reciben una copia, y lo que imprimen va aparte de la consola', async () => {
    const code = 'function grow(list) { list.push(9); console.log("creció"); return list.length; }';
    const run = await runStep('javascript', code, { calls: [{ fn: 'grow', args: [[1, 2]] }, { fn: 'grow', args: [[1, 2]] }, { fn: 'nada', args: [] }] });
    expect(returned(run, 0)).toBe(3);
    expect(returned(run, 1)).toBe(3);
    expect(callPrinted(run, 0)).toEqual(['creció']);
    expect(printed(run)).toEqual([]);
    expect(run.calls[2]).toEqual({ ok: false, error: 'no hay una función `nada`' });
  });

  it('un error dice su línea, y lo impreso antes queda', async () => {
    const run = await runStep('javascript', 'console.log("antes");\nconst x = 1;\nx = 2;', { vars: ['x'] });
    expect(run.error).toMatch(/^Línea 3: TypeError/);
    expect(logged(run, 'antes')).toBe(true);
    // Con el programa cortado, sus nombres no se pueden leer.
    expect(run.vars.x).toEqual({ kind: 'missing' });
    const syntax = await runStep('javascript', 'const = 3;');
    expect(syntax.error).toMatch(/^Error de sintaxis/);
  });

  it('una función de prueba que lanza se explica', async () => {
    const run = await runStep('javascript', 'function boom() {\n  throw new Error("pum");\n}', { calls: [{ fn: 'boom', args: [] }] });
    expect(run.calls[0]).toEqual({ ok: false, error: 'lanzó un error. Línea 2: Error: pum' });
  });

  it('solo acepta nombres de JavaScript en lo que se mira', async () => {
    const run = await runStep('javascript', '', { vars: ['a; alert(1)'] });
    expect(run.error).toMatch(/no es un nombre/);
  });
});

describe('el corredor en TypeScript', () => {
  it('con los tipos bien, corre y se ve lo mismo que en JavaScript', async () => {
    const code = 'interface Ship { name: string }\nconst ship: Ship = { name: "Aurora" };\nfunction twice(n: number): number { return n * 2; }\nconsole.log(`Nave ${ship.name}`);';
    const run = await runStep('typescript', code, { vars: ['ship', 'twice'], calls: [{ fn: 'twice', args: [4] }] }, options);
    expect(run.error).toBeNull();
    expect(valueOf(run, 'ship')).toEqual({ name: 'Aurora' });
    expect(isFunction(run, 'twice', 1)).toBe(true);
    expect(returned(run, 0)).toBe(8);
    expect(printed(run)).toEqual(['Nave Aurora']);
  });

  it('un error de tipos se explica en español, con su línea, y el programa no corre', async () => {
    const run = await runStep('typescript', 'console.log("antes");\nconst tons: number = "doce";', { vars: ['tons'] }, options);
    expect(run.error).toBe("Línea 2: error de tipos: El tipo 'string' no se puede asignar al tipo 'number'.");
    expect(printed(run)).toEqual([]);
    expect(run.vars).toEqual({});
  });

  it('muestra a lo más tres errores, y cada uno sin su detalle', async () => {
    const run = await runStep('typescript', Array.from({ length: 5 }, (_, i) => `const a${i}: { x: number } = { x: "${i}" };`).join('\n'), {}, options);
    expect(run.error!.split('\n')).toHaveLength(3);
    const nested = await runStep('typescript', 'const f = (v: string | number) => v.toUpperCase();', {}, options);
    expect(nested.error!.split('\n')).toHaveLength(1);
  });

  it('un error de sintaxis se dice como tal: una llave sin cerrar no culpa a los fragmentos de las pruebas', async () => {
    const run = await runStep('typescript', 'function f(n: number) {\n  return n;', { types: ['f(1);'] }, options);
    expect(run.error).toMatch(/^Línea 2: error de sintaxis: /);
    expect(run.types).toEqual([false]);
  });

  it('un fragmento calza o no con los tipos del jugador, aunque su última línea no lleve punto y coma', async () => {
    const code = 'type Dock = "norte" | "sur"\nconst docks: Dock[] = []\nconst wide = (d: any) => d';
    const types = ['const d: Dock = "norte";', 'const d: Dock = "este";', exactly('docks', 'Dock[]'), exactly('wide', '(d: string) => string')];
    const run = await runStep('typescript', code, { types }, options);
    expect(run.error).toBeNull();
    expect([0, 1, 2, 3].map((i) => typed(run, i))).toEqual([true, false, true, false]);
    expect(rejected(run, 1)).toBe(true);
    expect(rejected(run, 0)).toBe(false);
  });

  it('con un error propio, nada cuenta como rechazado: ahí todo falla', async () => {
    const run = await runStep('typescript', 'const n: number = "x";', { types: ['const s: string = 1;'] }, options);
    expect(run.types).toEqual([false]);
    expect(rejected(run, 0)).toBe(false);
  });

  it('apagar el revisor con `// @ts-nocheck` no hace pasar cualquier tipo: lo dice y nada calza', async () => {
    const run = await runStep('typescript', '// @ts-nocheck\nconst n: number = "x";', { vars: ['n'], types: [exactly('n', 'number')] }, options);
    expect(run.error).toContain('error de tipos: «// @ts-nocheck» apaga la revisión');
    expect(typed(run, 0)).toBe(false);
  });

  it('con un error propio en otra línea, un fragmento que calza tampoco cuenta', async () => {
    const run = await runStep('typescript', 'const ok: number = 1;\nconst n: number = "x";', { types: [exactly('ok', 'number')] }, options);
    expect(run.types).toEqual([true]);
    expect(typed(run, 0)).toBe(false);
  });

  it.each([
    ['manifiesto-de-carga', 2, 'item: string;\n  tons: number;', 'item: any;\n  tons: any;', '`item` solo admite'],
    ['manifiesto-de-carga', 8, '"acepta"; tons: number', '"acepta"; tons: any', '`tons` es un número'],
    ['control-de-acoplamiento', 0, 'name: string;\n  tons: number;', 'name: any;\n  tons: any;', '`name` y `captain`'],
  ])('un `any` en los campos no pasa: %s, paso %i', async (id, i, from, to, text) => {
    const step = TYPESCRIPT_WORKSHOPS.find((w) => w.id === id)!.steps[i];
    const code = step.solution.replace(from, to);
    expect(code).not.toBe(step.solution);
    const failed = gradeStep(step, await runStep('typescript', code, step.inspect, options), code).filter((r) => !r.passed);
    expect(failed).toHaveLength(1);
    expect(failed[0].text).toContain(text);
  });

  it('no conoce la página: `document` no existe, y un nombre como `name` es del programa', async () => {
    expect((await runStep('typescript', 'document.title;', {}, options)).error).toContain('No se encuentra el nombre "document"');
    expect((await runStep('typescript', 'const name = "Ada";\nconsole.log(name);', {}, options)).error).toBeNull();
  });
});

describe('el corredor en Python', () => {
  it('ve lo mismo que en JavaScript: valores, funciones con sus parámetros y lo que no existe', async () => {
    const code = 'empty = None\nlist_ = [1, "dos", True, (3, 4)]\nship = {"name": "Aurora"}\ndef twice(n):\n    return n * 2\nprint("hola", 2)';
    const run = await runStep('python', code, { vars: ['empty', 'list_', 'ship', 'twice', 'nope'] }, options);
    expect(run.error).toBeNull();
    expect(run.vars).toEqual({
      empty: { kind: 'value', value: null },
      list_: { kind: 'value', value: [1, 'dos', true, [3, 4]] },
      ship: { kind: 'value', value: { name: 'Aurora' } },
      twice: { kind: 'function', params: 1 },
      nope: { kind: 'missing' },
    });
    expect(printed(run)).toEqual(['hola 2']);
  });

  it('un conjunto, un infinito o un diccionario con claves que no son texto no son JSON', async () => {
    const run = await runStep('python', 'a = {1, 2}\nb = float("inf")\nc = {1: "uno"}', { vars: ['a', 'b', 'c'] }, options);
    expect(run.vars).toEqual({ a: { kind: 'other', type: 'set' }, b: { kind: 'other', type: 'inf' }, c: { kind: 'other', type: 'dict' } });
  });

  it('las llamadas y lo que imprimen, y los errores con su línea', async () => {
    const code = 'def hello(who):\n    print("llamada")\n    return f"Hola, {who}"\n\nprint("programa")\nx = 1 / 0';
    const run = await runStep('python', code, { calls: [{ fn: 'hello', args: ['Lin'] }] }, options);
    expect(run.error).toBe('Línea 6: ZeroDivisionError: division by zero');
    expect(printed(run)).toEqual(['programa']);
    expect(returned(run, 0)).toBe('Hola, Lin');
    expect(callPrinted(run, 0)).toEqual(['llamada']);
  });

  it('input() no se queda esperando', async () => {
    const run = await runStep('python', 'name = input()', {}, options);
    expect(run.error).toMatch(/EOFError/);
  });
});

describe('las ayudas de las pruebas', () => {
  it('comparan por contenido, sin importar el orden de las claves', () => {
    expect(same({ a: 1, b: [1, { c: 2 }] }, { b: [1, { c: 2 }], a: 1 })).toBe(true);
    expect(same([1, 2], [2, 1])).toBe(false);
    expect(same(undefined, null)).toBe(false);
    expect(same({ a: 1 }, { a: 1, b: 2 })).toBe(false);
  });

  it('el código sin comentarios ni textos, para las pruebas de sintaxis', () => {
    expect(codeOnly('const a = "const b"; // const c\nlet d = `${a}`;', 'javascript')).toBe('const a = ""; \nlet d = `${a}`;');
    expect(codeOnly('x = "# no"  # sí\ny = 1', 'python')).toBe('x = ""  \ny = 1');
  });

  it('una prueba que lanza cuenta como no cumplida', async () => {
    const run = await runStep('javascript', 'const a = 1;', { vars: ['a'] });
    const results = gradeStep(
      {
        instructions: '',
        solution: '',
        tests: [
          { text: 'a vale 1', hint: '', check: (r) => valueOf(r, 'a') === 1 },
          { text: 'lanza', hint: '', check: () => { throw new Error('mal escrita'); } },
          { text: 'no es función', hint: '', check: (r) => isFunction(r, 'a') },
        ],
      },
      run,
      'const a = 1;',
    );
    expect(results.map((r) => r.passed)).toEqual([true, false, false]);
  });
});

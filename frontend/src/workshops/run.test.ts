// El corredor de los talleres: lo que ve una prueba de un programa de JavaScript o de Python (su salida, su error, sus
// variables y sus llamadas), igual en los dos lenguajes.

import { describe, expect, it } from 'vitest';
import { nodeRunOptions as options } from '../test/python';
import { callPrinted, codeOnly, gradeStep, isFunction, logged, printed, returned, same, valueOf } from './grade';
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

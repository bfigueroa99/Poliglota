// El juez del Banco de pruebas en los tres lenguajes del navegador, con una kata hecha para probarlo (no una del
// juego): qué pasa con una solución correcta, una equivocada, una que lanza, una que no existe, una con un error de
// sintaxis, una que modifica su entrada y una que devuelve algo que no se puede comparar.

import { describe, expect, it } from 'vitest';
import { nodeRunOptions as options } from '../../test/python';
import { judge } from './judge';
import type { KataDef } from './types';

/** La suma de una lista, y la lista ordenada: lo justo para probar números, listas y copias. */
const kata: KataDef = {
  id: 'kata-de-prueba',
  title: 'Kata de prueba',
  difficulty: 1,
  fn: 'sumAll',
  pyFn: 'sum_all',
  params: [{ name: 'values', pyName: 'values', ts: 'number[]', py: 'list[int]' }],
  returns: { ts: 'number', py: 'int' },
  story: 'Suma todo.',
  tags: ['arreglos'],
  constraints: [],
  examples: [[[1, 2, 3]], [[5]]],
  hidden: [[[]], [[-1, 1]], [[10, 20, 30, 40]]],
  big: { label: 'una lista de 1000 números', make: () => [Array.from({ length: 1000 }, (_, i) => i)] },
  reference: (values: number[]) => values.reduce((a, b) => a + b, 0),
  hint: '',
  solutions: [],
};

describe('JavaScript', () => {
  it('una solución correcta pasa los ejemplos, las ocultas y la grande', async () => {
    const code = `function sumAll(values) {\n  let total = 0;\n  for (const v of values) total += v;\n  return total;\n}`;
    const examples = await judge(kata, 'javascript', code, 'examples');
    expect(examples.cases.map((c) => [c.group, c.ok])).toEqual([
      ['example', true],
      ['example', true],
    ]);
    expect(examples.cases[0]).toMatchObject({ call: 'sumAll([1, 2, 3])', expected: '6', got: '6' });
    const submit = await judge(kata, 'javascript', code, 'submit');
    expect(submit.cases).toHaveLength(5);
    expect(submit.cases.every((c) => c.ok)).toBe(true);
    const big = await judge(kata, 'javascript', code, 'big');
    expect(big.cases).toEqual([{ group: 'big', ok: true, call: 'una lista de 1000 números', expected: '499500', got: '499500' }]);
  });

  it('una equivocada dice con qué se llamó, qué se esperaba y qué devolvió', async () => {
    const out = await judge(kata, 'javascript', 'function sumAll(values) { return values.length ? values[0] : 0; }', 'submit');
    const failed = out.cases.filter((c) => !c.ok);
    expect(failed[0]).toMatchObject({ group: 'example', call: 'sumAll([1, 2, 3])', expected: '6', got: '1' });
    expect(failed.map((c) => c.group)).toContain('hidden');
  });

  it('una función que lanza falla esa prueba con la línea del error, y lo impreso queda en la salida', async () => {
    const out = await judge(kata, 'javascript', 'function sumAll(values) {\n  console.log("largo", values.length);\n  return values.reduce((a, b) => a + b);\n}', 'submit');
    expect(out.error).toBeNull();
    const empty = out.cases.find((c) => c.call === 'sumAll([])')!;
    expect(empty.ok).toBe(false);
    expect(empty.error).toMatch(/^lanzó un error\. Línea 3: TypeError/);
    expect(out.output[0]).toEqual({ kind: 'out', text: 'largo 3' });
  });

  it('explica lo que no se puede comparar: undefined (sin return), NaN, un objeto', async () => {
    const noReturn = await judge(kata, 'javascript', 'function sumAll(values) { values.reduce((a, b) => a + b, 0); }', 'examples');
    expect(noReturn.cases[0].error).toBe('undefined (¿falta el `return`?)');
    const nan = await judge(kata, 'javascript', 'function sumAll(values) { return values[10] + 1; }', 'examples');
    expect(nan.cases[0].error).toMatch(/^NaN/);
    const obj = await judge(kata, 'javascript', 'function sumAll(values) { return { total: 6 }; }', 'examples');
    expect(obj.cases[0].error).toBe('un objeto');
  });

  it('una función con otro nombre o que no está se dice aparte, sin pruebas', async () => {
    const out = await judge(kata, 'javascript', 'function sumaTodo(values) { return 0; }', 'submit');
    expect(out).toMatchObject({ missing: true, error: null, cases: [] });
    // Una función flecha en una constante también vale.
    expect((await judge(kata, 'javascript', 'const sumAll = (v) => v.reduce((a, b) => a + b, 0);', 'submit')).cases.every((c) => c.ok)).toBe(true);
  });

  it('un error de sintaxis o al cargar el código corta antes de las pruebas', async () => {
    expect((await judge(kata, 'javascript', 'function sumAll(values) { return values.reduce((a, b) => a + b, 0)', 'examples')).error).toMatch(/^Error de sintaxis/);
    expect((await judge(kata, 'javascript', 'const x = noExiste + 1;\nfunction sumAll(v) { return 0; }', 'examples')).error).toBe('Línea 1: ReferenceError: noExiste is not defined');
  });

  it('cada prueba recibe una copia: modificar la entrada no cambia lo esperado ni la prueba siguiente', async () => {
    const out = await judge(kata, 'javascript', 'function sumAll(values) { const t = values.reduce((a, b) => a + b, 0); values.length = 0; return t; }', 'submit');
    expect(out.cases.every((c) => c.ok)).toBe(true);
  });

  it('un booleano no es un número, ni un texto es un número', async () => {
    expect((await judge(kata, 'javascript', 'function sumAll() { return "6"; }', 'examples')).cases[0]).toMatchObject({ ok: false, got: '"6"' });
  });
});

describe('TypeScript', () => {
  it('quita los tipos y corre igual', async () => {
    const out = await judge(kata, 'typescript', 'function sumAll(values: number[]): number {\n  return values.reduce((a: number, b: number) => a + b, 0);\n}', 'submit', options);
    expect(out.cases.every((c) => c.ok)).toBe(true);
  });

  it('un error de sintaxis dice dónde', async () => {
    expect((await judge(kata, 'typescript', 'function sumAll(values: number[] {', 'examples', options)).error).toMatch(/^Error de sintaxis: .*\(1:\d+\)/);
  });
});

describe('Python', { timeout: 60_000 }, () => {
  it('una solución correcta pasa todo, y lo que se muestra va en la sintaxis de Python', async () => {
    const out = await judge(kata, 'python', 'def sum_all(values):\n    return sum(values)\n', 'submit', options);
    expect(out.error).toBeNull();
    expect(out.cases.every((c) => c.ok)).toBe(true);
    expect(out.cases[0].call).toBe('sum_all([1, 2, 3])');
    expect((await judge(kata, 'python', 'def sum_all(values):\n    return sum(values)\n', 'big', options)).cases[0].ok).toBe(true);
  });

  it('una equivocada, una que lanza (con su línea) y lo que imprime', async () => {
    const out = await judge(kata, 'python', 'def sum_all(values):\n    print("largo", len(values))\n    return values[0]\n', 'submit', options);
    expect(out.output[0]).toEqual({ kind: 'out', text: 'largo 3' });
    expect(out.cases[0]).toMatchObject({ ok: false, expected: '6', got: '1' });
    const empty = out.cases.find((c) => c.call === 'sum_all([])')!;
    expect(empty.error).toBe('lanzó un error. Línea 3: IndexError: list index out of range');
  });

  it('una tupla vale como lista, pero un booleano no es un número y un conjunto no se puede comparar', async () => {
    const listKata: KataDef = { ...kata, reference: (values: number[]) => [...values].sort((a, b) => a - b), examples: [[[3, 1, 2]]] };
    expect((await judge(listKata, 'python', 'def sum_all(values):\n    return tuple(sorted(values))\n', 'examples', options)).cases[0]).toMatchObject({ ok: true, got: '[1, 2, 3]' });
    expect((await judge(listKata, 'python', 'def sum_all(values):\n    return set(values)\n', 'examples', options)).cases[0].error).toMatch(/^un valor de tipo set/);
    const boolKata: KataDef = { ...kata, reference: () => 1, examples: [[[1]]] };
    expect((await judge(boolKata, 'python', 'def sum_all(values):\n    return True\n', 'examples', options)).cases[0]).toMatchObject({ ok: false, expected: '1', got: 'True' });
  });

  it('sin la función, o con un error de sintaxis con su línea', async () => {
    expect((await judge(kata, 'python', 'def suma(values):\n    return 0\n', 'examples', options)).missing).toBe(true);
    expect((await judge(kata, 'python', 'def sum_all(values):\n    return (\n', 'examples', options)).error).toMatch(/^Línea \d+: .*SyntaxError/);
  });

  it('cada prueba recibe sus propios datos aunque la función los modifique', async () => {
    const out = await judge(kata, 'python', 'def sum_all(values):\n    t = sum(values)\n    values.clear()\n    return t\n', 'submit', options);
    expect(out.cases.every((c) => c.ok)).toBe(true);
  });
});

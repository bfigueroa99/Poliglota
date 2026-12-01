// Las katas del Banco de pruebas: que estén bien armadas, que sus pruebas solo usen valores que viajan igual por JSON
// a Python, que la referencia resuelva la prueba grande con holgura y que cada solución en JavaScript (las que se
// muestran al resolverla) devuelva lo mismo que la referencia en todas las pruebas. Las de Python no corren aquí: no
// hay Python en las pruebas del frontend.

import { describe, expect, it } from 'vitest';
import { KATAS } from './katas';
import type { KataDef, Value } from './types';

type Fn = (...args: Value[]) => Value;

/** Un valor del banco: sin `undefined`, sin huecos, sin NaN ni números con coma, solo enteros seguros. */
function isValue(v: unknown): boolean {
  if (v === null || typeof v === 'string' || typeof v === 'boolean') return true;
  if (typeof v === 'number') return Number.isSafeInteger(v);
  if (!Array.isArray(v)) return false;
  // Con un for y no con `every`: `every` se salta los huecos de un arreglo.
  for (let i = 0; i < v.length; i++) if (!isValue(v[i])) return false;
  return true;
}

const reference = (kata: KataDef) => kata.reference as unknown as Fn;

/** Llama con una copia de los argumentos: si la función modifica su entrada, la prueba siguiente no lo nota. */
const call = (fn: Fn, args: Value[]) => fn(...structuredClone(args));

/** La prueba grande se arma una vez por kata: la del laberinto tarda. */
const bigArgs = new Map<string, Value[]>();
function bigOf(kata: KataDef): Value[] | undefined {
  if (!kata.big) return undefined;
  if (!bigArgs.has(kata.id)) bigArgs.set(kata.id, kata.big.make());
  return bigArgs.get(kata.id);
}

function allCases(kata: KataDef): { name: string; args: Value[] }[] {
  const big = bigOf(kata);
  return [
    ...kata.examples.map((args, i) => ({ name: `ejemplo ${i + 1}`, args })),
    ...kata.hidden.map((args, i) => ({ name: `oculta ${i + 1}`, args })),
    ...(big ? [{ name: 'la grande', args: big }] : []),
  ];
}

const camel = /^[a-z][a-zA-Z0-9]*$/;
const snake = /^[a-z][a-z0-9]*(_[a-z0-9]+)*$/;

describe('las katas del Banco de pruebas', () => {
  it('son 8, con ids únicos en kebab-case, y van de fácil a difícil', () => {
    expect(KATAS).toHaveLength(8);
    const ids = KATAS.map((k) => k.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    const levels = KATAS.map((k) => k.difficulty);
    expect([...levels].sort()).toEqual(levels);
  });

  it.each(KATAS.map((k) => [k.id, k] as const))('%s: los nombres van en camelCase y en snake_case', (_id, kata) => {
    expect(kata.fn).toMatch(camel);
    expect(kata.pyFn).toMatch(snake);
    expect(kata.params.length).toBeGreaterThan(0);
    for (const p of kata.params) {
      expect(p.name).toMatch(camel);
      expect(p.pyName).toMatch(snake);
    }
  });

  it.each(KATAS.map((k) => [k.id, k] as const))('%s: trae enunciado, pista, pruebas y soluciones', (_id, kata) => {
    expect(kata.story.trim()).not.toBe('');
    // El enunciado va dentro de la pantalla de la kata: sin títulos propios.
    expect(kata.story).not.toMatch(/^#/m);
    expect(kata.hint.trim()).not.toBe('');
    expect(kata.tags.length).toBeGreaterThan(0);
    for (const tag of kata.tags) expect(tag).toBe(tag.toLowerCase());
    expect(kata.constraints.length).toBeGreaterThanOrEqual(2);
    expect(kata.constraints.length).toBeLessThanOrEqual(4);
    expect(kata.examples.length).toBeGreaterThanOrEqual(2);
    expect(kata.hidden.length).toBeGreaterThanOrEqual(6);
    expect(kata.solutions.length).toBeGreaterThanOrEqual(2);
    expect(kata.solutions[0].label).toBe('Clara');
    expect(new Set(kata.solutions.map((s) => s.label)).size).toBe(kata.solutions.length);
    for (const s of kata.solutions) {
      expect(s.idea).toMatch(/O\(/);
      // Una declaración con el nombre exacto, sin export; en Python, un def con el suyo.
      expect(s.javascript).toMatch(new RegExp(`^function ${kata.fn}\\(`, 'm'));
      expect(s.javascript).not.toMatch(/\bexport\b/);
      expect(s.python).toMatch(new RegExp(`^def ${kata.pyFn}\\(`, 'm'));
    }
  });

  it.each(KATAS.map((k) => [k.id, k] as const))('%s: las pruebas y lo esperado son valores del banco', (_id, kata) => {
    for (const { name, args } of allCases(kata)) {
      expect(args, name).toHaveLength(kata.params.length);
      expect(isValue(args), name).toBe(true);
      expect(isValue(call(reference(kata), args)), name).toBe(true);
    }
  });

  it.each(KATAS.filter((k) => k.big).map((k) => [k.id, k] as const))(
    '%s: la referencia resuelve la prueba grande en menos de 1 s',
    (_id, kata) => {
      const args = structuredClone(bigOf(kata)!);
      const start = performance.now();
      reference(kata)(...args);
      expect(performance.now() - start).toBeLessThan(1000);
    },
  );

  const solutions = KATAS.flatMap((kata) => kata.solutions.map((s) => [`${kata.id} (${s.label})`, kata, s] as const));

  it.each(solutions)(
    '%s: la solución en JavaScript devuelve lo mismo que la referencia',
    (_name, kata, solution) => {
      const fn = new Function(`"use strict";\n${solution.javascript}\nreturn ${kata.fn};`)() as Fn;
      expect(typeof fn).toBe('function');
      for (const { name, args } of allCases(kata)) {
        expect(JSON.stringify(call(fn, args)), name).toBe(JSON.stringify(call(reference(kata), args)));
      }
    },
    20_000,
  );
});

describe('Ruta de la sonda', () => {
  const kata = KATAS.find((k) => k.id === 'ruta-de-la-sonda')!;

  it('cada mapa es un rectángulo con una sola S y una sola E', () => {
    for (const { name, args } of allCases(kata)) {
      const grid = args[0] as string[];
      expect(grid.length, name).toBeGreaterThan(0);
      for (const row of grid) {
        expect(row.length, name).toBe(grid[0].length);
        expect(row, name).toMatch(/^[.#SE]+$/);
      }
      const all = grid.join('');
      expect(all.split('S').length - 1, name).toBe(1);
      expect(all.split('E').length - 1, name).toBe(1);
    }
  });

  it('la grande es de 400 × 400 y tiene un camino largo', () => {
    const grid = bigOf(kata)![0] as string[];
    expect(grid).toHaveLength(400);
    expect(grid[0]).toHaveLength(400);
    expect(call(reference(kata), [grid])).toBeGreaterThan(1000);
  });
});

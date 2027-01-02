// Los puzzles de Registros. Cada referencia resuelve con 3 estrellas y da lo pedido también en entradas al azar; los
// datos son los mismos que usa casos_registros.py, y sus salidas pedidas, las mismas. La referencia en Python recorre
// por fuerza bruta los programas cortos (hasta 4 instrucciones, con los registros de la referencia) y los que están a un
// cambio de cada referencia, y aquí se exige lo que encontró: que ninguno más corto resuelva, que ninguno del mismo
// largo dé menos pasos, y que ninguno de los que resuelven haga trampa (pase las entradas del juego sin hacer lo que se
// pide, en 300 entradas al azar). Después, que cada cosa que se mide pueda fallar: cada entrada de «Enviar» y cada par.

import { describe, expect, it } from 'vitest';
import casos from './registros.casos.json';
import dosCambios from './registros.dos-cambios.json';
import { assemble } from './machine';
import { casesOf, registrosResult, REGISTROS, runCase, submit, type RegistrosDef } from './puzzles';

interface Ref {
  id: string;
  example: number[];
  hidden: number[][];
  expected: number[][];
  solution: string;
  size: number;
  steps: number;
  search: { upTo: number; registers: number; bySize: { size: number; solving: number; bestSteps: number | null; examples: string[] }[] };
  shorterNeighbors: string[];
  sameSizeNeighbors: number;
  fewerStepsNeighbors: string[];
  traps: { source: string; input: number[] }[];
  random: number[][];
  randomExpected: number[][];
}
const REF = (casos as unknown as { puzzles: Ref[] }).puzzles;
const refOf = (p: RegistrosDef) => REF.find((r) => r.id === p.id)!;

/** Un programa que escribe de memoria una salida: pasa la entrada que la pide y nada más. */
const cheat = (out: readonly number[]) => out.map((v) => `li x5, ${v}\nout x5`).join('\n') || 'li x5, 0';

describe('los puzzles de Registros', () => {
  it('son ocho, con ids únicos, de fácil a difícil', () => {
    expect(REGISTROS.map((p) => p.id)).toEqual(['la-copia', 'de-a-pares', 'sin-ceros', 'el-mayor', 'cuenta-atras', 'multiplica', 'al-reves', 'el-maximo']);
    expect(REGISTROS.map((p) => p.difficulty)).toEqual([1, 1, 1, 2, 2, 3, 3, 3]);
  });

  for (const p of REGISTROS) {
    describe(p.title, () => {
      const ref = refOf(p);

      it('tiene los mismos datos y las mismas salidas pedidas que la referencia en Python', () => {
        expect({ example: p.example, hidden: p.hidden, solution: p.solution }).toEqual({ example: ref.example, hidden: ref.hidden, solution: ref.solution });
        expect(casesOf(p).map((e) => p.spec(e))).toEqual(ref.expected);
        expect(ref.random.map((e) => p.spec(e))).toEqual(ref.randomExpected);
      });

      it('la referencia resuelve con 3 estrellas, y sus números son los dos pares', () => {
        const s = submit(p, p.solution);
        expect(s.kind).toBe('solved');
        if (s.kind !== 'solved') return;
        expect([s.size, s.steps]).toEqual([p.parSize, p.parSteps]);
        expect([ref.size, ref.steps]).toEqual([p.parSize, p.parSteps]);
        expect(registrosResult(p, s.size, s.steps).stars).toBe(3);
      });

      it('la referencia da lo pedido también en entradas al azar', () => {
        const a = assemble(p.solution);
        if ('error' in a) throw new Error(a.error.code);
        for (const e of ref.random) expect(runCase(a.program, p, e).ok, JSON.stringify(e)).toBe(true);
      });

      it('la búsqueda no encontró nada más corto, nada del mismo largo con menos pasos, ni trampas', () => {
        for (const b of ref.search.bySize) {
          if (b.size < p.parSize) expect(b.solving, `${b.size} instrucciones`).toBe(0);
          if (b.size === p.parSize) expect(b.bestSteps, `${b.size} instrucciones`).toBe(p.parSteps);
        }
        expect(ref.shorterNeighbors).toEqual([]);
        expect(ref.fewerStepsNeighbors).toEqual([]);
        expect(ref.traps).toEqual([]);
        // Los vecinos del mismo largo existen (cambiar un registro por otro…): la búsqueda sí miró.
        expect(ref.sameSizeNeighbors).toBeGreaterThan(0);
      });

      it('cada entrada de «Enviar» puede fallar: escribir de memoria la salida de una no sirve para las demás', () => {
        const all = casesOf(p);
        const outs = all.map((e) => JSON.stringify(p.spec(e)));
        expect(new Set(outs).size, 'las salidas pedidas son todas distintas').toBe(all.length);
        for (const [k, e] of all.entries()) {
          const a = assemble(cheat(p.spec(e)));
          if ('error' in a) throw new Error(a.error.code);
          for (const [j, other] of all.entries()) expect(runCase(a.program, p, other).ok, `la de la entrada ${k} con la ${j}`).toBe(j === k);
        }
        // La que escribe de memoria el ejemplo pasa «Probar», pero «Enviar» la rechaza.
        const s = submit(p, cheat(p.spec(p.example)));
        expect(s.kind === 'fail' && s.index > 0).toBe(true);
      });

      it('cada par puede fallar: una instrucción de más al comienzo pasa los dos', () => {
        const s = submit(p, `addi x0, x0, 0\n${p.solution}`);
        expect(s.kind).toBe('solved');
        if (s.kind === 'solved') expect(registrosResult(p, s.size, s.steps)).toEqual({ stars: 1, detail: `${p.parSize + 1} instrucciones (par ${p.parSize}) y ${p.parSteps + 1} pasos (par ${p.parSteps})` });
      });
    });
  }

  it('un par sin el otro da 2 estrellas: la copia con el ciclo rotado da un paso menos con una instrucción más', () => {
    const p = REGISTROS[0];
    const s = submit(p, 'in x5\notra:\nout x5\nin x5\nj otra');
    expect(s.kind === 'solved' && [s.size, s.steps]).toEqual([4, 18]);
    if (s.kind === 'solved') expect(registrosResult(p, s.size, s.steps)).toEqual({ stars: 2, detail: '4 instrucciones (par 3) y 18 pasos (par 19)' });
    // Y al revés: dentro del tamaño, pero con más pasos.
    expect(registrosResult(p, 3, 20).stars).toBe(2);
  });

  it('la búsqueda exhaustiva llegó hasta 4 instrucciones en los cinco primeros, y resuelve justo desde el par', () => {
    expect(REF.map((r) => [r.id, r.search.upTo])).toEqual([
      ['la-copia', 4],
      ['de-a-pares', 4],
      ['sin-ceros', 4],
      ['el-mayor', 4],
      ['cuenta-atras', 4],
      ['multiplica', 0],
      ['al-reves', 0],
      ['el-maximo', 0],
    ]);
    const solving = (id: string, size: number) => REF.find((r) => r.id === id)!.search.bySize.find((b) => b.size === size)?.solving;
    expect(solving('la-copia', 3)).toBeGreaterThan(0);
    expect(solving('sin-ceros', 4)).toBeGreaterThan(0);
  });

  it('a dos cambios de la referencia (dos_cambios.mjs), en los cuatro más largos, tampoco hay nada más corto, con menos pasos ni trampas', () => {
    const D = (dosCambios as { puzzles: { id: string; evaluated: number; shorter: unknown[]; fewer: unknown[]; traps: unknown[] }[] }).puzzles;
    expect(D.map((d) => d.id)).toEqual(['el-mayor', 'multiplica', 'al-reves', 'el-maximo']);
    for (const d of D) {
      expect(d.evaluated, d.id).toBeGreaterThan(10_000_000);
      expect({ shorter: d.shorter, fewer: d.fewer, traps: d.traps }, d.id).toEqual({ shorter: [], fewer: [], traps: [] });
    }
  });

  it('las dos trampas que encontró la revisión (a dos cambios) ya no pasan: las atrapa la entrada que se sumó por ellas', () => {
    const traps: [string, string, number[]][] = [
      // Termina después del par (0, b): antes ese par iba solo y al final.
      ['multiplica', 'otra:\n  in x5\n  in x6\n  li x7, 0\nmira:\n  beq x6, x0, listo\n  add x7, x7, x5\n  addi x6, x6, -1\n  bne x5, x0, mira\nlisto:\n  out x7\n  beq x6, x0, otra', [0, 3, 2, 5]],
      // No guarda un valor igual a su dirección.
      ['al-reves', 'guarda:\n  beq x5, x10, lee\n  sw x5, 0(x10)\n  addi x10, x10, 4\nlee:\n  in x5\n  bne x5, x0, guarda\nescribe:\n  addi x10, x10, -4\n  lw x5, 0(x10)\n  out x5\n  bne x10, x0, escribe', [9, 4, 0]],
    ];
    for (const [id, source, input] of traps) {
      const p = REGISTROS.find((q) => q.id === id)!;
      const s = submit(p, source);
      expect(s.kind === 'fail' && s.failed.input, id).toEqual(input);
      // Sin esa entrada, pasaría las demás.
      const a = assemble(source);
      if ('error' in a) throw new Error(a.error.code);
      for (const e of casesOf(p)) if (JSON.stringify(e) !== JSON.stringify(input)) expect(runCase(a.program, p, e).ok, `${id} con ${JSON.stringify(e)}`).toBe(true);
    }
  });

  it('un programa con un problema no se envía: dice el problema, y un ciclo sin fin se detiene con su mensaje', () => {
    const p = REGISTROS[0];
    expect(submit(p, '')).toEqual({ kind: 'asm', error: { code: 'vacio', line: 0, token: '' } });
    const s = submit(p, 'otra:\nj otra');
    expect(s.kind === 'fail' && s.failed.error).toEqual({ code: 'pasos', line: 2 });
  });
});

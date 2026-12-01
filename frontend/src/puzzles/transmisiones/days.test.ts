// Las Transmisiones: que estén bien armadas, que las soluciones de referencia den las respuestas de los ejemplos que
// citan los enunciados y que cada generador arme entradas deterministas, distintas entre dispositivos, livianas y que
// las soluciones resuelven rápido.

import { describe, expect, it } from 'vitest';
import { parseBlocks } from '../../ui/Markdown';
import { Rng, seedOf } from '../codigo/rng';
import { HOW_TO, TRANSMISIONES } from './days';
import type { Answer, TransmisionDef } from './types';

/** Semillas como las de un dispositivo: mezcladas, no 1, 2, 3. */
const seeds = (count: number) => Array.from({ length: count }, (_, i) => seedOf(`transmisiones-prueba-${i}`));
const inputFor = (t: TransmisionDef, seed: number) => t.generate(new Rng(seed));
const byDay = TRANSMISIONES.map((t) => [`día ${t.day}: ${t.id}`, t] as const);

describe('las Transmisiones', () => {
  it('son doce, una por día del 1 al 12 de diciembre, con ids únicos en kebab-case', () => {
    expect(TRANSMISIONES).toHaveLength(12);
    const ids = TRANSMISIONES.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    TRANSMISIONES.forEach((t, i) => {
      expect(t.day).toBe(i + 1);
      expect(t.opensOn).toBe(`2026-12-${String(i + 1).padStart(2, '0')}`);
      expect(t.difficulty).toBe(t.day <= 4 ? 1 : t.day <= 8 ? 2 : 3);
      expect(t.title.trim()).not.toBe('');
    });
  });

  it('explican cómo se juega en pocas líneas', () => {
    const lines = HOW_TO.split('\n').filter((line) => line.trim() !== '');
    expect(lines.length).toBeGreaterThanOrEqual(4);
    expect(lines.length).toBeLessThanOrEqual(6);
  });
});

describe.each(byDay)('%s', (_name, t) => {
  it('las soluciones de referencia dan las respuestas del ejemplo', () => {
    expect(t.solve1(t.example)).toBe(t.exampleAnswers[0]);
    expect(t.solve2(t.example)).toBe(t.exampleAnswers[1]);
  });

  it('los enunciados muestran el ejemplo y citan su respuesta, sin títulos', () => {
    // Como lo arma la pantalla: el ejemplo queda en un bloque de código propio y no hay títulos.
    const blocks = parseBlocks(t.part1);
    expect(blocks).toContainEqual({ kind: 'code', lang: 'plain', code: t.example });
    // En negrita, como la cita el enunciado: así no vale un número que aparece por casualidad en otra parte.
    expect(t.part1).toContain(`**${String(t.exampleAnswers[0])}**`);
    expect(t.part2).toContain(`**${String(t.exampleAnswers[1])}**`);
    for (const part of [t.part1, t.part2]) expect(parseBlocks(part).map((b) => b.kind)).not.toContain('h');
  });

  it('el ejemplo es corto', () => {
    const lines = t.example.split('\n');
    expect(lines.length).toBeGreaterThanOrEqual(3);
    expect(lines.length).toBeLessThanOrEqual(15);
  });

  it('el generador es determinista y cambia con la semilla', () => {
    const [first] = seeds(1);
    expect(inputFor(t, first)).toBe(inputFor(t, first));
    const answers1 = new Set<Answer>();
    const answers2 = new Set<Answer>();
    for (const seed of seeds(20)) {
      const input = inputFor(t, seed);
      answers1.add(t.solve1(input));
      answers2.add(t.solve2(input));
    }
    expect(answers1.size).toBeGreaterThanOrEqual(15);
    expect(answers2.size).toBeGreaterThanOrEqual(15);
  });

  it('las entradas son livianas y sin líneas vacías, y las soluciones las resuelven rápido', () => {
    let equal = 0;
    for (const seed of seeds(50)) {
      const input = inputFor(t, seed);
      expect(input).not.toBe('');
      expect(input.endsWith('\n')).toBe(false);
      expect(new TextEncoder().encode(input).length).toBeLessThan(30 * 1024);
      expect(input.split('\n').every((line) => line.trim() !== '')).toBe(true);
      const answers: Answer[] = [];
      for (const solve of [t.solve1, t.solve2]) {
        const start = performance.now();
        const answer = solve(input);
        expect(performance.now() - start).toBeLessThan(200);
        if (typeof answer === 'number') expect(Number.isSafeInteger(answer)).toBe(true);
        else expect(answer.trim()).not.toBe('');
        answers.push(answer);
      }
      if (answers[0] === answers[1]) equal++;
    }
    // La segunda parte pide otra cosa: que coincida con la primera tiene que ser una casualidad rara.
    expect(equal).toBeLessThanOrEqual(1);
  });
});

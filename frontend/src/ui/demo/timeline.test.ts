// La línea de tiempo de una animación: qué cuadros arma cada escena y qué queda de un paso al siguiente.

import { describe, expect, it } from 'vitest';
import type { BoardDemo, CodeDemo, VimDemo } from '../../core/types';
import { buildTimeline, holdFor, LEAD_MS, stepBounds, type BoardScene, type CodeScene, type VimScene } from './timeline';

describe('buildTimeline', () => {
  it('vim: un cuadro de entrada por paso y uno por tecla; lo escrito en insertar va junto en la tira', () => {
    const demo: VimDemo = { kind: 'vim', start: 'una eb', steps: [{ keys: 'w', say: 'Salta.' }, { keys: 'iweb<Esc>', say: 'Escribe.' }] };
    const frames = buildTimeline(demo);
    // Paso 1: entrada + w. Paso 2: entrada + i, w, e, b, Esc.
    expect(frames.map((f) => f.step)).toEqual([0, 0, 1, 1, 1, 1, 1, 1]);
    expect(frames[0]).toMatchObject({ wait: LEAD_MS, end: false });
    expect(frames[1]).toMatchObject({ end: true, wait: holdFor('Salta.') });
    const after = frames[1].scene as VimScene;
    expect(after.cursor).toEqual([0, 4]);
    expect(after.strip).toEqual([{ label: 'w', text: false }]);
    const last = frames[frames.length - 1].scene as VimScene;
    expect(last.lines).toEqual(['una webeb']);
    expect(last.mode).toBe('normal');
    expect(last.strip).toEqual([
      { label: 'i', text: false },
      { label: 'web', text: true },
      { label: 'Esc', text: false },
    ]);
    // El cuadro de entrada del paso 2 muestra el texto como quedó el paso 1, sin teclas.
    expect((frames[2].scene as VimScene).strip).toEqual([]);
    expect(stepBounds(frames)).toEqual([{ start: 0, end: 1 }, { start: 2, end: 7 }]);
  });

  it('vim: un emoji escrito en insertar va junto con el resto del texto (#207)', () => {
    const frames = buildTimeline({ kind: 'vim', start: 'xy', steps: [{ keys: 'iab😀c<Esc>', say: 'Escribe.' }] });
    expect((frames[frames.length - 1].scene as VimScene).strip).toEqual([
      { label: 'i', text: false },
      { label: 'ab😀c', text: true },
      { label: 'Esc', text: false },
    ]);
  });

  it('vim: mientras se graba una macro, el cuadro lo dice', () => {
    const demo: VimDemo = { kind: 'vim', start: 'a\nb', steps: [{ keys: 'qaA!<Esc>j', say: 'Graba.' }, { keys: 'q@a', say: 'Repite.' }] };
    const frames = buildTimeline(demo);
    const ends = frames.filter((f) => f.end).map((f) => f.scene as VimScene);
    expect(ends[0].recording).toBe('a');
    expect(ends[1].recording).toBeNull();
    expect(ends[1].lines).toEqual(['a!', 'b!']);
  });

  it('code: las variables siguen a la vista, null las quita y la consola acumula', () => {
    const demo: CodeDemo = {
      kind: 'code',
      code: 'x = 1\nprint(x)\ndel x',
      steps: [
        { line: 1, vars: { x: '1' }, say: 'a' },
        { line: 2, out: '1', say: 'b' },
        { line: 3, vars: { x: null }, err: 'NameError', say: 'c' },
      ],
    };
    const ends = buildTimeline(demo).filter((f) => f.end).map((f) => f.scene as CodeScene);
    expect(ends[0].vars).toEqual([{ name: 'x', value: '1', changed: true }]);
    expect(ends[1].vars).toEqual([{ name: 'x', value: '1', changed: false }]);
    expect(ends[1].out).toEqual([{ text: '1', err: false, fresh: true }]);
    expect(ends[2].vars).toEqual([]);
    expect(ends[2].out).toEqual([
      { text: '1', err: false, fresh: false },
      { text: 'NameError', err: true, fresh: true },
    ]);
  });

  it('board: textos, lugares y visibilidad quedan; lo destacado y los mensajes son de su paso', () => {
    const demo: BoardDemo = {
      kind: 'board',
      nodes: [
        { id: 'a', label: 'A', x: 0, y: 0 },
        { id: 'b', label: 'B', x: 2, y: 0, hidden: true },
      ],
      steps: [
        { show: ['b'], set: { a: 'A2' }, move: { a: [1, 1] }, on: ['a'], send: [{ from: 'a', to: 'b' }], say: 'uno' },
        { say: 'dos' },
      ],
    };
    const frames = buildTimeline(demo);
    const first = frames[1].scene as BoardScene;
    expect(first).toMatchObject({ labels: { a: 'A2', b: 'B' }, pos: { a: [1, 1] }, visible: { a: true, b: true }, on: ['a'] });
    expect(first.sends).toHaveLength(1);
    // Un mensaje necesita su tiempo de viaje antes de leer el resultado.
    expect(frames[1].wait).toBe(holdFor('uno') + 900);
    const second = frames[3].scene as BoardScene;
    expect(second).toMatchObject({ labels: { a: 'A2' }, pos: { a: [1, 1] }, visible: { b: true }, on: [], sends: [] });
  });
});

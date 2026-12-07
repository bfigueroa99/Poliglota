import { describe, expect, it } from 'vitest';
import { exerciseKey, fnv1a, MAX_LEARNED, mergeLearned, pruneLearned, renameReviewKeys, upcomingExercises, type ReviewItem } from './review';
import type { Exercise, Track } from './types';

const choice = (prompt: string): Exercise => ({ kind: 'choice', prompt, explain: '.', options: ['a', 'b'], answer: 0 });

const track: Track = {
  id: 't',
  name: 'T',
  glyph: 'T',
  color: '#000000',
  tagline: '',
  syntax: 'plain',
  worlds: [
    { id: 'w1', title: 'W1', description: '', levels: [{ id: 'a', title: 'A', lesson: '', exercises: [choice('uno'), choice('dos'), choice('tres')] }] },
    { id: 'w2', title: 'W2', description: '', levels: [{ id: 'b', title: 'B', lesson: '', exercises: [choice('cuatro'), choice('cinco')] }] },
  ],
};
const [k1, k2, k3] = track.worlds[0].levels[0].exercises.map((ex) => exerciseKey('t', 'a', ex));
const [k4, k5] = track.worlds[1].levels[0].exercises.map((ex) => exerciseKey('t', 'b', ex));

describe('FNV-1a', () => {
  it('da los valores de referencia de FNV-1a de 32 bits', () => {
    expect(fnv1a('')).toBe(0x811c9dc5);
    expect(fnv1a('a')).toBe(0xe40c292c);
    expect(fnv1a('foobar')).toBe(0xbf9cf968);
  });

  it('las claves del repaso no cambian: son las del progreso ya guardado', () => {
    const ex: Exercise = { kind: 'choice', prompt: '¿?', explain: '.', options: ['a', 'b'], answer: 0 };
    expect(exerciseKey('t', 'a', ex)).toBe('t/a/0404d265');
  });
});

describe('repasar por adelantado', () => {
  const review: Record<string, ReviewItem> = {
    [k1]: { box: 3, due: '2026-12-09', misses: 0 },
    [k2]: { box: 2, due: '2026-12-02', misses: 0 },
    [k3]: { box: 1, due: '2026-11-30', misses: 1 }, // toca hoy: es del repaso normal
    [k4]: { box: 4, due: '2026-12-02', misses: 0 },
    [k5]: { box: 1, due: '2026-12-01', misses: 2 },
    't/x/deadbeef': { box: 1, due: '2026-12-01', misses: 1 }, // su ejercicio ya no existe
  };

  it('ofrece los que vencen antes, sin los de hoy: primero la fecha más cercana y, a igual fecha, la caja más baja', () => {
    expect(upcomingExercises(review, [track], '2026-11-30', 10).map((d) => d.key)).toEqual([k5, k2, k4, k1]);
  });

  it('se queda con los n primeros y trae el ejercicio y su nivel', () => {
    const up = upcomingExercises(review, [track], '2026-11-30', 2);
    expect(up.map((d) => d.key)).toEqual([k5, k2]);
    expect(up[0]).toMatchObject({ trackId: 't', levelId: 'b', exercise: { prompt: 'cinco' } });
  });

  it('sin repaso, sin nada por delante o con n = 0, no ofrece nada', () => {
    expect(upcomingExercises(undefined, [track], '2026-11-30', 10)).toEqual([]);
    expect(upcomingExercises(review, [track], '2026-12-09', 10)).toEqual([]);
    expect(upcomingExercises(review, [track], '2026-11-30', 0)).toEqual([]);
  });
});

describe('claves renombradas (un ejercicio reescrito)', () => {
  const renames = { 't/a/viejo0001': k1, 't/a/viejo0002': k2 };

  it('lo que estaba bajo la clave vieja pasa a la nueva, y el resto queda igual', () => {
    const review: Record<string, ReviewItem> = {
      't/a/viejo0001': { box: 2, due: '2026-12-05', misses: 1 },
      [k4]: { box: 3, due: '2026-12-10', misses: 0 },
    };
    expect(renameReviewKeys(review, renames)).toEqual({
      [k1]: { box: 2, due: '2026-12-05', misses: 1 },
      [k4]: { box: 3, due: '2026-12-10', misses: 0 },
    });
  });

  it('si la nueva ya estaba, quedan juntas como al fusionar dos dispositivos: la programada después y los errores mayores', () => {
    const review: Record<string, ReviewItem> = {
      // Programada el 2026-12-02 (caja 1, un día)…
      't/a/viejo0002': { box: 1, due: '2026-12-03', misses: 3 },
      // …y esta, el 2026-11-28 (caja 2, tres días): queda la de la vieja, con sus 3 errores.
      [k2]: { box: 2, due: '2026-12-01', misses: 1 },
    };
    expect(renameReviewKeys(review, renames)).toEqual({ [k2]: { box: 1, due: '2026-12-03', misses: 3 } });
  });

  it('sin claves viejas devuelve el mismo repaso', () => {
    const review: Record<string, ReviewItem> = { [k1]: { box: 1, due: '2026-12-01', misses: 1 } };
    expect(renameReviewKeys(review, renames)).toBe(review);
  });
});

describe('lo aprendido', () => {
  it('al fusionar queda el día más nuevo de cada ejercicio', () => {
    expect(mergeLearned({ 't/a/0000000a': '2026-12-01', 't/a/0000000b': '2026-12-05' }, { 't/a/0000000a': '2026-12-03' })).toEqual({
      't/a/0000000a': '2026-12-03',
      't/a/0000000b': '2026-12-05',
    });
  });

  it('nunca pasa del máximo que acepta el servidor: quedan los más nuevos', () => {
    // El servidor rechaza el progreso entero si «learned» trae más de 5.000 entradas (progress/validation.py).
    const learned: Record<string, string> = { 'v/a/ffffffff': '2026-12-07' };
    for (let i = 0; i < MAX_LEARNED; i++) learned[`t/a/${i.toString(16).padStart(8, '0')}`] = '2026-12-01';
    const pruned = pruneLearned(learned, '2026-12-07');
    expect(MAX_LEARNED).toBe(5000);
    expect(Object.keys(pruned)).toHaveLength(MAX_LEARNED);
    expect(pruned['v/a/ffffffff']).toBe('2026-12-07');
  });
});

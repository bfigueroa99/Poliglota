import { describe, expect, it } from 'vitest';
import type { LevelRecord } from './game';
import { parseVimRecord } from './storage';
import type { Track, VimExercise } from './types';
import { bestRecord, formatTime, pickRound, playedVimExercises, recordRound, ROUND_SIZE, type ChallengeRun } from './vimRound';

const vim = (prompt: string, par: number): VimExercise => ({ kind: 'vim', prompt, explain: '', start: 'a', target: 'b', solution: 'rb', par });
const played: LevelRecord = { stars: 3, completions: 1, firstAt: '2026-12-01T10:00:00.000Z', lastAt: '2026-12-01T10:00:00.000Z' };

const track = {
  id: 'vim',
  worlds: [
    { levels: [{ id: 'uno', exercises: [vim('a', 2), { kind: 'choice' }, vim('b', 3)] }, { id: 'dos', exercises: [vim('c', 4)] }] },
    { levels: [{ id: 'tres', exercises: [vim('d', 5)] }] },
  ],
} as unknown as Track;

const run = (ms: number, keys: number, sawSolution = false): ChallengeRun => ({ ms, keys, par: 3, sawSolution });
/** Una ronda entera con el mismo tiempo y las mismas teclas en cada reto. */
const round = (ms: number, keys: number) => Array.from({ length: ROUND_SIZE }, () => run(ms, keys));

describe('los retos de la ronda', () => {
  it('salen solo de los niveles ya jugados, y solo los de Vim', () => {
    expect(playedVimExercises(track, {})).toEqual([]);
    expect(playedVimExercises(track, { 'vim/uno': played, 'vim/tres': played }).map((e) => e.prompt)).toEqual(['a', 'b', 'd']);
  });

  it('un nivel de otra pista con el mismo id no abre nada', () => {
    expect(playedVimExercises(track, { 'rust/uno': played })).toEqual([]);
  });

  const pool = Array.from({ length: 20 }, (_, i) => vim(`reto ${i}`, 20 - i));

  it('son cinco distintos, uno de cada quinto de los disponibles y de corto a largo', () => {
    for (const random of [() => 0, () => 0.5, () => 0.999999]) {
      const picked = pickRound(pool, random);
      expect(new Set(picked).size).toBe(ROUND_SIZE);
      // Los pares van de 1 a 20: cada reto sale de su quinto (1 a 4, 5 a 8…), así dos rondas cuestan parecido.
      expect(picked.map((e) => Math.ceil(e.par / 4))).toEqual([1, 2, 3, 4, 5]);
    }
  });

  it('cambian con el azar', () => {
    expect(pickRound(pool, () => 0)).not.toEqual(pickRound(pool, () => 0.999999));
  });

  it('con cinco justos salen todos; con menos no hay ronda', () => {
    expect(new Set(pickRound(pool.slice(0, 5), Math.random)).size).toBe(5);
    expect(pickRound(pool.slice(0, 4), Math.random)).toEqual([]);
  });

  it('no desordena la lista que recibe', () => {
    const before = [...pool];
    pickRound(pool, () => 0);
    expect(pool).toEqual(before);
  });
});

describe('la marca de la ronda', () => {
  it('la primera ronda deja la primera marca: el tiempo y las teclas de los cinco', () => {
    expect(recordRound(null, round(10_000, 4))).toEqual({ record: { ms: 50_000, keys: 20 }, outcome: { kind: 'first', run: { ms: 50_000, keys: 20 } } });
  });

  it('menos tiempo la supera, aunque sean más teclas', () => {
    const previous = { ms: 50_000, keys: 20 };
    expect(recordRound(previous, round(9_000, 9))).toEqual({
      record: { ms: 45_000, keys: 45 },
      outcome: { kind: 'beaten', run: { ms: 45_000, keys: 45 }, previous },
    });
  });

  it('más tiempo la deja como estaba', () => {
    const previous = { ms: 50_000, keys: 20 };
    const next = recordRound(previous, round(11_000, 1));
    expect(next.record).toBe(previous);
    expect(next.outcome).toEqual({ kind: 'kept', run: { ms: 55_000, keys: 5 }, record: previous });
  });

  it('a igual tiempo gana la de menos teclas; idéntica, no es una marca nueva', () => {
    const previous = { ms: 50_000, keys: 20 };
    expect(recordRound(previous, round(10_000, 3)).outcome.kind).toBe('beaten');
    expect(recordRound(previous, round(10_000, 4)).outcome.kind).toBe('kept');
  });

  it('se compara con la décima que se muestra, no con los milisegundos escondidos', () => {
    // 50.030 y 50.000 se leen «50,0 s» los dos: la segunda no puede decir que superó a la primera.
    expect(recordRound({ ms: 50_000, keys: 20 }, [...round(10_000, 4).slice(1), run(9_990, 4)]).outcome.kind).toBe('kept');
  });

  it('con una solución a la vista la ronda no cuenta, ni como primera', () => {
    const runs = [...round(1_000, 4).slice(1), run(1_000, 4, true)];
    expect(recordRound(null, runs)).toEqual({ record: null, outcome: { kind: 'assisted', run: { ms: 5_000, keys: 20 } } });
    const previous = { ms: 50_000, keys: 20 };
    expect(recordRound(previous, runs).record).toBe(previous);
  });

  it('una ronda a medias no cuenta', () => {
    expect(() => recordRound(null, round(1_000, 4).slice(1))).toThrow();
  });
});

describe('la mejor de dos marcas', () => {
  // La de la sesión y la guardada: sin almacenamiento, la guardada no avanza; en otra pestaña, la de la sesión se atrasa.
  it('gana el menor tiempo y, a igual tiempo, la de menos teclas; sin una, la otra', () => {
    const a = { ms: 40_000, keys: 30 };
    const b = { ms: 45_000, keys: 10 };
    expect(bestRecord(a, b)).toBe(a);
    expect(bestRecord(b, a)).toBe(a);
    expect(bestRecord({ ms: 40_000, keys: 31 }, a)).toBe(a);
    expect(bestRecord(null, b)).toBe(b);
    expect(bestRecord(a, null)).toBe(a);
    expect(bestRecord(null, null)).toBeNull();
  });

  it('idénticas, se queda con la primera: la guardada, que no hace falta volver a escribir', () => {
    const stored = { ms: 40_000, keys: 30 };
    expect(bestRecord(stored, { ms: 40_000, keys: 30 })).toBe(stored);
  });
});

describe('la marca guardada', () => {
  it('se lee como se guardó', () => {
    expect(parseVimRecord('{"ms":50000,"keys":20}')).toEqual({ ms: 50_000, keys: 20 });
  });

  it.each(['', 'null', '[]', '"x"', '{', '{"ms":0,"keys":20}', '{"ms":-5,"keys":20}', '{"ms":"5","keys":20}', '{"ms":50000}', '{"ms":50000,"keys":0}', '{"ms":1e999,"keys":20}', '{"ms":50000.5,"keys":2}'])(
    'lo que no es una marca (%s) se lee como ninguna',
    (raw) => {
      expect(parseVimRecord(raw)).toBeNull();
    },
  );
});

describe('el tiempo en palabras', () => {
  it.each([
    [0, '0,0 s'],
    [8_340, '8,3 s'],
    [42_300, '42,3 s'],
    [59_960, '1 min 0,0 s'],
    [65_300, '1 min 5,3 s'],
    [3_725_000, '62 min 5,0 s'],
  ])('%i ms → %s', (ms, text) => {
    expect(formatTime(ms)).toBe(text);
  });
});

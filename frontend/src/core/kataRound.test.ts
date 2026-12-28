import { describe, expect, it } from 'vitest';
import { KATA_LIST } from '../puzzles/banco/list';
import { addDays } from './game';
import { GIVE_UP_MS, kataRoundLine, kataRoundOf, recordKataRound, roundTime, type KataRun } from './kataRound';
import { parseKataRecords } from './storage';

const passed = (ms: number): KataRun => ({ ms, gaveUp: false });
const gaveUp = (ms: number): KataRun => ({ ms, gaveUp: true });

describe('las katas de la ronda', () => {
  it('son tres distintas, de fácil a media y nunca difíciles; las mismas todo el día y otras según la fecha', () => {
    const rounds = Array.from({ length: 60 }, (_, i) => kataRoundOf(KATA_LIST, addDays('2026-12-01', i)));
    for (const r of rounds) {
      expect(r.map((k) => k.difficulty)).toEqual([1, 1, 2]);
      expect(new Set(r).size).toBe(3);
    }
    expect(kataRoundOf(KATA_LIST, '2026-12-01')).toEqual(rounds[0]);
    // Las nueve combinaciones posibles (dos de tres fáciles y una de tres medias) salen en dos meses.
    expect(new Set(rounds.map((r) => `${[r[0].id, r[1].id].sort()}|${r[2].id}`)).size).toBe(9);
  });

  it('sin katas suficientes no hay ronda', () => {
    expect(kataRoundOf(KATA_LIST.filter((k) => k.difficulty !== 2), '2026-12-01')).toEqual([]);
    expect(kataRoundOf(KATA_LIST.filter((k) => k.difficulty !== 1).concat(KATA_LIST[0]), '2026-12-01')).toEqual([]);
  });
});

describe('el tiempo y la marca', () => {
  it('suma las tres, con el castigo de las que se dejaron, y redondea a la décima', () => {
    expect(roundTime([passed(60_010), passed(90_020), passed(30_030)])).toBe(180_100);
    expect(roundTime([passed(60_000), gaveUp(5_000), passed(30_000)])).toBe(95_000 + GIVE_UP_MS);
    expect(roundTime([passed(0), passed(0), passed(0)])).toBe(100);
  });

  it('la primera, la mejor y la que no la bate; un empate deja la que había', () => {
    const runs = [passed(60_000), passed(60_000), passed(60_000)];
    expect(recordKataRound(undefined, runs)).toEqual({ record: 180_000, outcome: { kind: 'first', ms: 180_000 } });
    expect(recordKataRound(200_000, runs)).toEqual({ record: 180_000, outcome: { kind: 'beaten', ms: 180_000, previous: 200_000 } });
    for (const best of [180_000, 100_000]) expect(recordKataRound(best, runs)).toEqual({ record: best, outcome: { kind: 'kept', ms: 180_000, record: best } });
  });

  it('rendirse en las tres no deja marca, ni aunque sea la primera; rendirse en una, sí, con su castigo', () => {
    const none = [gaveUp(1), gaveUp(1), gaveUp(1)];
    expect(recordKataRound(undefined, none)).toMatchObject({ record: undefined, outcome: { kind: 'blank' } });
    expect(recordKataRound(GIVE_UP_MS * 9, none).record).toBe(GIVE_UP_MS * 9);
    expect(recordKataRound(undefined, [passed(60_000), gaveUp(0), passed(60_000)]).record).toBe(120_000 + GIVE_UP_MS);
    expect(() => recordKataRound(undefined, [passed(1)])).toThrow(/3 katas/);
  });

  it('lo dice con su lenguaje', () => {
    expect(kataRoundLine({ kind: 'beaten', ms: 185_300, previous: 200_000 }, 'Python')).toBe('¡Nueva marca en Python! 3 min 5,3 s (antes, 3 min 20,0 s).');
    expect(kataRoundLine({ kind: 'blank', ms: GIVE_UP_MS * 3 }, 'Python')).toMatch(/No cuenta para la marca/);
  });

  it('lo guardado se valida: solo tiempos positivos de los dos lenguajes', () => {
    expect(parseKataRecords('{"javascript":180000,"python":90500}')).toEqual({ javascript: 180_000, python: 90_500 });
    expect(parseKataRecords('{"javascript":-1,"python":"x","go":5}')).toEqual({});
    for (const raw of ['nada', 'null', '[]', '7']) expect(parseKataRecords(raw)).toEqual({});
  });
});

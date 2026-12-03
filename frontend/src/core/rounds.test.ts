import { describe, expect, it } from 'vitest';
import { exerciseKey } from './review';
import { buildRound, CHALLENGE_SIZE, difficultiesOf, interleave, LESSON_SIZE, pickAtEdge, pickChallenge, pickPractice, QUICK_SIZE, REVIEW_FROM_LEVEL, ROUND_NAMES, ROUND_REVIEWS, roundLength } from './rounds';
import { SESSION_MIN_FOR_STREAK, type LevelRecord } from './game';
import type { Exercise, Level, Track } from './types';

const choice = (prompt: string): Exercise => ({ kind: 'choice', prompt, explain: '.', options: ['a', 'b', 'c'], answer: 0 });
const input = (prompt: string): Exercise => ({ kind: 'input', prompt, explain: '.', answers: ['x'] });
const bug = (prompt: string): Exercise => ({ kind: 'bug', prompt, explain: '.', code: ['a', 'b'], answer: 1 });
const trap = (prompt: string): Exercise => ({ kind: 'trap', prompt, explain: '.', scene: 'puente', code: 'x = ___', options: ['1', '2'], answer: 0, outputs: ['1', '2'] });

/** Un nivel de siete ejercicios: tres de elegir, dos de encontrar el error y dos de escribir. */
const level = (id: string, boss = false): Level => ({
  id,
  title: `Nivel ${id}`,
  lesson: '',
  boss,
  exercises: [choice(`${id}1`), choice(`${id}2`), bug(`${id}3`), input(`${id}4`), choice(`${id}5`), bug(`${id}6`), input(`${id}7`)],
});

const ids = ['a', 'b', 'c', 'd', 'e', 'f'];
const track: Track = {
  id: 't',
  name: 'T',
  glyph: 'T',
  color: '#000000',
  tagline: '',
  syntax: 'plain',
  worlds: [
    { id: 'w1', title: 'W1', description: '', levels: ids.slice(0, 3).map((id) => level(id)) },
    { id: 'w2', title: 'W2', description: '', levels: [...ids.slice(3, 5).map((id) => level(id)), level('f', true)] },
  ],
};
const rec: LevelRecord = { stars: 3, completions: 1, firstAt: '2026-11-01T00:00:00Z', lastAt: '2026-11-01T00:00:00Z', mastery: 2 };
const played = (...levelIds: string[]) => Object.fromEntries(levelIds.map((id) => [`t/${id}`, rec]));
const ctx = (over: Partial<Parameters<typeof buildRound>[3]> = {}) => ({ levels: played('a', 'b', 'c'), today: '2026-12-02', seed: 's', ...over });
const prompts = (items: { exercise: Exercise }[]) => items.map((it) => it.exercise.prompt);

describe('las rondas de un nivel', () => {
  it('Aprender trae los ejercicios en el orden del autor; antes del cuarto nivel, sin repaso', () => {
    const r = buildRound(track, 'b', 1, ctx());
    expect(r.name).toBe(ROUND_NAMES[0]);
    expect(prompts(r.items)).toEqual(['b1', 'b2', 'b3', 'b4', 'b5', 'b6', 'b7']);
    expect(r.items.every((it) => !it.review && it.levelId === 'b')).toBe(true);
  });

  it(`desde el nivel ${REVIEW_FROM_LEVEL + 1}, cada ronda mete repaso de niveles ya jugados, nunca al principio ni al final`, () => {
    for (const round of [1, 2, 3] as const) {
      const r = buildRound(track, 'd', round, ctx());
      const reviews = r.items.filter((it) => it.review);
      expect(reviews).toHaveLength(ROUND_REVIEWS[round - 1]);
      expect(reviews.every((it) => ['a', 'b', 'c'].includes(it.levelId))).toBe(true);
      const at = r.items.flatMap((it, i) => (it.review ? [i] : []));
      expect(Math.min(...at)).toBeGreaterThanOrEqual(2);
      expect(Math.max(...at)).toBeLessThanOrEqual(r.items.length - 3);
      // Las claves del repaso son las del nivel de donde vienen.
      for (const it of reviews) expect(it.key).toBe(exerciseKey('t', it.levelId, it.exercise));
    }
  });

  it('el repaso sale solo de niveles jugados', () => {
    const r = buildRound(track, 'd', 3, ctx({ levels: played('b') }));
    const reviews = r.items.filter((it) => it.review);
    expect(reviews.length).toBeGreaterThan(0);
    expect(reviews.every((it) => it.levelId === 'b')).toBe(true);
    expect(buildRound(track, 'd', 3, ctx({ levels: {} })).items.some((it) => it.review)).toBe(false);
  });

  it('Practicar trae todos los del nivel en otro orden, el mismo con la misma semilla', () => {
    const r = buildRound(track, 'b', 2, ctx());
    const own = prompts(r.items.filter((it) => !it.review));
    expect([...own].sort()).toEqual(['b1', 'b2', 'b3', 'b4', 'b5', 'b6', 'b7']);
    expect(own).not.toEqual(['b1', 'b2', 'b3', 'b4', 'b5', 'b6', 'b7']);
    expect(prompts(buildRound(track, 'b', 2, ctx()).items)).toEqual(prompts(r.items));
    // Con otra semilla (otra vez jugado), otra mezcla.
    const others = ['x', 'y', 'z', 'w'].map((seed) => prompts(buildRound(track, 'b', 2, ctx({ seed })).items).join());
    expect(new Set([own.join(), ...others]).size).toBeGreaterThan(1);
  });

  it('Dominar trae los más difíciles del nivel, de menor a mayor', () => {
    const r = buildRound(track, 'b', 3, ctx());
    const own = r.items.filter((it) => !it.review);
    // 70 % de 7 son 5: los dos de escribir, los dos de encontrar el error y uno de elegir.
    expect(own).toHaveLength(5);
    expect(own.filter((it) => it.exercise.kind === 'input')).toHaveLength(2);
    expect(own.filter((it) => it.exercise.kind === 'bug')).toHaveLength(2);
    const d = own.map((it) => it.difficulty);
    expect(d).toEqual([...d].sort((x, y) => x - y));
  });

  it('cada ejercicio lleva su dificultad, que crece a lo largo de la pista y en el jefe', () => {
    const first = buildRound(track, 'a', 1, ctx()).items[0];
    const boss = buildRound(track, 'f', 1, ctx()).items.find((it) => !it.review)!;
    expect(first.exercise.kind).toBe('choice');
    expect(boss.exercise.kind).toBe('choice');
    expect(boss.difficulty).toBeGreaterThan(first.difficulty);
  });

  it('el repaso elige a la medida: con poca habilidad, lo fácil; con mucha, lo difícil', () => {
    const low = buildRound(track, 'd', 3, ctx({ ability: { t: { rating: -3, answers: 100 } } }));
    const high = buildRound(track, 'd', 3, ctx({ ability: { t: { rating: 3, answers: 100 } } }));
    const kinds = (r: typeof low) => r.items.filter((it) => it.review).map((it) => it.exercise.kind);
    expect(kinds(low).every((k) => k === 'choice')).toBe(true);
    expect(kinds(high).every((k) => k === 'input')).toBe(true);
  });

  it('el repaso prefiere lo que ya vence en el repaso espaciado', () => {
    const due = level('a').exercises[3];
    const key = exerciseKey('t', 'a', due);
    const r = buildRound(track, 'd', 1, ctx({ review: { [key]: { box: 1, due: '2026-12-01', misses: 1 } } }));
    expect(r.items.find((it) => it.review)?.key).toBe(key);
  });

  it('un nivel que no existe no arma nada', () => {
    expect(buildRound(track, 'zz', 1, ctx()).items).toEqual([]);
  });

  it('el jefe repasa su mundo: en cada ronda, uno de cada nivel del mundo, en su orden y nunca de otro mundo', () => {
    for (const round of [1, 2, 3] as const) {
      const r = buildRound(track, 'f', round, ctx({ levels: played('a', 'b', 'c', 'd', 'e') }));
      const reviews = r.items.filter((it) => it.review);
      expect(reviews.map((it) => it.levelId)).toEqual(['d', 'e']);
      expect(r.items.filter((it) => !it.review).every((it) => it.levelId === 'f')).toBe(true);
      const at = r.items.flatMap((it, i) => (it.review ? [i] : []));
      expect(Math.min(...at)).toBeGreaterThanOrEqual(2);
      expect(Math.max(...at)).toBeLessThanOrEqual(r.items.length - 3);
    }
    // Lo que no se jugó del mundo no entra.
    expect(buildRound(track, 'f', 1, ctx({ levels: played('a', 'b', 'c', 'd') })).items.filter((it) => it.review).map((it) => it.levelId)).toEqual(['d']);
  });

  it(`un jefe antes del nivel ${REVIEW_FROM_LEVEL + 1} también repasa su mundo`, () => {
    const short: Track = { ...track, worlds: [{ id: 'w1', title: 'W1', description: '', levels: [level('a'), level('b'), level('c', true)] }] };
    const r = buildRound(short, 'c', 1, ctx({ levels: played('a', 'b') }));
    expect(r.items.filter((it) => it.review).map((it) => it.levelId)).toEqual(['a', 'b']);
  });

  it('el repaso del jefe elige a la medida dentro de cada nivel', () => {
    const levels = played('d', 'e');
    const kinds = (rating: number) => buildRound(track, 'f', 3, ctx({ levels, ability: { t: { rating, answers: 100 } } })).items.filter((it) => it.review).map((it) => it.exercise.kind);
    expect(kinds(-3)).toEqual(['choice', 'choice']);
    expect(kinds(3)).toEqual(['input', 'input']);
  });
});

describe('repartir y elegir', () => {
  it('reparte los extras entre las posiciones del medio', () => {
    expect(interleave([1, 2, 3, 4, 5, 6, 7], ['x', 'y'])).toEqual([1, 2, 3, 'x', 4, 'y', 5, 6, 7]);
    // Con menos de cuatro no queda medio: no se mete nada.
    expect(interleave([1, 2, 3], ['x'])).toEqual([1, 2, 3]);
    expect(interleave([1, 2, 3, 4], ['x', 'y', 'z'])).toEqual([1, 2, 'x', 'y', 'z', 3, 4]);
    expect(interleave([1, 2], [])).toEqual([1, 2]);
  });

  it('elige los que quedan más cerca de la probabilidad que se busca', () => {
    const cands = [-3, -1, 0, 1, 3].map((difficulty, i) => ({ item: i, key: `k${i}`, difficulty }));
    // Con habilidad 0, la probabilidad 0,7 está cerca de la dificultad −0,85: primero −1, después 0.
    expect(pickAtEdge(cands, 0, 2, 's')).toEqual([1, 2]);
    expect(pickAtEdge(cands, 0, 0, 's')).toEqual([]);
    expect(pickAtEdge(cands, 0, 99, 's')).toHaveLength(5);
  });

  it('la dificultad de cada ejercicio, por su clave del repaso', () => {
    const d = difficultiesOf([track]);
    expect(d.size).toBe(42);
    const first = exerciseKey('t', 'a', track.worlds[0].levels[0].exercises[0]);
    expect(d.get(first)).toBe(buildRound(track, 'a', 1, ctx()).items[0].difficulty);
  });

  it('la práctica libre elige de lo jugado, a la medida, y lo baraja', () => {
    const items = pickPractice(track, { levels: played('a', 'b'), ability: { t: { rating: -3, answers: 50 } } }, 6, 'p');
    expect(items).toHaveLength(6);
    expect(items.every((it) => it.levelId === 'a' || it.levelId === 'b')).toBe(true);
    expect(items.every((it) => it.exercise.kind === 'choice')).toBe(true);
    expect(pickPractice(track, { levels: {} }, 6, 'p')).toEqual([]);
  });

  it('la práctica de un mundo elige solo de sus niveles ya jugados', () => {
    const levels = played('a', 'b', 'c', 'd');
    const items = pickPractice(track, { levels, only: ['d', 'e', 'f'] }, 6, 'p');
    expect(items.length).toBeGreaterThan(0);
    expect(items.every((it) => it.levelId === 'd')).toBe(true);
    // Sin nada jugado en el mundo, ninguno.
    expect(pickPractice(track, { levels: played('a'), only: ['d', 'e', 'f'] }, 6, 'p')).toEqual([]);
  });

  it('el repaso rápido de un nivel trae pocos ejercicios, solo de ese nivel, y los justos para sumar a la racha', () => {
    expect(QUICK_SIZE).toBe(SESSION_MIN_FOR_STREAK);
    const items = pickPractice(track, { levels: played('a', 'b', 'c'), only: ['b'] }, QUICK_SIZE, 'r');
    expect(items).toHaveLength(QUICK_SIZE);
    expect(items.every((it) => it.levelId === 'b')).toBe(true);
    // Sin jugar, no hay repaso.
    expect(pickPractice(track, { levels: played('a'), only: ['b'] }, QUICK_SIZE, 'r')).toEqual([]);
  });
});

/** Un nivel con banco: doce ejercicios (seis de elegir, cuatro de escribir, uno de encontrar el error) y la trampa. */
const banked: Level = {
  id: 'g',
  title: 'Nivel g',
  lesson: '',
  exercises: [
    ...[1, 2, 3, 4, 5, 6].map((n) => choice(`g${n}`)),
    bug('g7'),
    ...[8, 9, 10, 11].map((n) => input(`g${n}`)),
    choice('g12'),
    trap('g13'),
  ],
};
const bankTrack: Track = { ...track, worlds: [{ id: 'w', title: 'W', description: '', levels: [banked] }] };
const bankCtx = { levels: {}, today: '2026-12-02', seed: 's' };

describe('el banco de un nivel', () => {
  it('una ronda trae a lo más 8 ejercicios del nivel (10 en un jefe)', () => {
    expect(roundLength(13, false)).toBe(LESSON_SIZE);
    expect(roundLength(13, true)).toBe(10);
    expect(roundLength(6, false)).toBe(6);
  });

  it('Aprender trae los primeros en el orden del autor, con la trampa al final', () => {
    const r = buildRound(bankTrack, 'g', 1, bankCtx);
    expect(prompts(r.items)).toEqual(['g1', 'g2', 'g3', 'g4', 'g5', 'g6', 'g7', 'g13']);
  });

  it('Practicar saca primero lo que Aprender no mostró', () => {
    for (const seed of ['s', 'otra', 'tercera']) {
      const r = buildRound(bankTrack, 'g', 2, { ...bankCtx, seed });
      expect(r.items).toHaveLength(LESSON_SIZE);
      // El banco son g8 a g12: los cinco están, y completan tres de Aprender.
      expect(prompts(r.items).filter((p) => ['g8', 'g9', 'g10', 'g11', 'g12'].includes(p))).toHaveLength(5);
      expect(new Set(prompts(r.items)).size).toBe(LESSON_SIZE);
    }
  });

  it('Dominar trae los más difíciles y, entre iguales, los que Aprender no mostró', () => {
    const r = buildRound(bankTrack, 'g', 3, bankCtx);
    // 70 % de 8 son 6: los cuatro de escribir (todos del banco), la trampa y el de encontrar el error.
    expect(prompts(r.items).sort()).toEqual(['g10', 'g11', 'g13', 'g7', 'g8', 'g9']);
  });
});

describe('el desafío de una ronda limpia', () => {
  it(`trae ${CHALLENGE_SIZE} difíciles del banco del nivel, sin los que se acaban de jugar`, () => {
    const seen = buildRound(bankTrack, 'g', 1, bankCtx).items.map((it) => it.key);
    const c = pickChallenge(bankTrack, 'g', { levels: {} }, seen, 's');
    expect(c).toHaveLength(CHALLENGE_SIZE);
    expect(c.every((it) => !seen.includes(it.key))).toBe(true);
    // Lo más difícil que queda son los de escribir.
    expect(c.every((it) => it.exercise.kind === 'input')).toBe(true);
  });

  it('sin banco, saca de los niveles ya jugados de la pista, nunca de los que no', () => {
    const seen = buildRound(track, 'd', 1, ctx({ levels: played('a', 'b') })).items.map((it) => it.key);
    const c = pickChallenge(track, 'd', { levels: played('a', 'b') }, seen, 's');
    expect(c).toHaveLength(CHALLENGE_SIZE);
    expect(c.every((it) => ['a', 'b', 'd'].includes(it.levelId) && !seen.includes(it.key))).toBe(true);
  });

  it('un nivel que no existe no trae desafío', () => {
    expect(pickChallenge(track, 'z', { levels: {} }, [], 's')).toEqual([]);
  });
});

import { describe, expect, it } from 'vitest';
import { checkInput, normalizeAnswer, shuffledIndices } from './answers';
import {
  applyOutcome,
  currentStreak,
  emptyProgress,
  isUnlocked,
  mergeProgress,
  nextLevel,
  playerLevel,
  starsFor,
  xpFor,
  xpForLevel,
  type LevelOutcome,
} from './game';
import { parseProgress } from './storage';
import type { Track } from './types';

const ex = { kind: 'choice' as const, prompt: '¿?', explain: '.', options: ['a', 'b'], answer: 0 };
const track: Track = {
  id: 't',
  name: 'T',
  glyph: 'T',
  color: '#000000',
  tagline: '',
  syntax: 'plain',
  worlds: [
    { id: 'w1', title: 'W1', description: '', levels: [
      { id: 'a', title: 'A', lesson: '', exercises: [ex] },
      { id: 'b', title: 'B', lesson: '', exercises: [ex], boss: true },
    ] },
    { id: 'w2', title: 'W2', description: '', levels: [{ id: 'c', title: 'C', lesson: '', exercises: [ex] }] },
  ],
};

const outcome = (over: Partial<LevelOutcome> = {}): LevelOutcome => ({
  trackId: 't',
  levelId: 'a',
  boss: false,
  exercises: 5,
  mistakes: 0,
  overPar: 0,
  underPar: 0,
  maxCombo: 5,
  ...over,
});

const day = (s: string) => new Date(`${s}T12:00:00`);

describe('nivel del jugador', () => {
  it('cada nivel pide 60 XP más que el anterior', () => {
    expect([1, 2, 3, 4].map(xpForLevel)).toEqual([0, 60, 180, 360]);
    expect(playerLevel(0)).toMatchObject({ level: 1, into: 0, needed: 60, title: 'Novato' });
    expect(playerLevel(59).level).toBe(1);
    expect(playerLevel(60).level).toBe(2);
    expect(playerLevel(200)).toMatchObject({ level: 3, into: 20, needed: 180 });
  });
});

describe('estrellas y XP', () => {
  it('3 estrellas sin errores, nunca menos de 1', () => {
    expect(starsFor({ mistakes: 0, overPar: 0 })).toBe(3);
    expect(starsFor({ mistakes: 1, overPar: 0 })).toBe(2);
    expect(starsFor({ mistakes: 0, overPar: 1 })).toBe(2);
    expect(starsFor({ mistakes: 4, overPar: 2 })).toBe(1);
  });

  it('repetir da la mitad, salvo que se mejore', () => {
    const o = outcome();
    const full = xpFor(o, 3, undefined);
    expect(full).toBe(50 + 15 + 6);
    expect(xpFor(o, 3, { stars: 3, completions: 1, firstAt: '', lastAt: '' })).toBe(Math.ceil(full / 2));
    expect(xpFor(o, 3, { stars: 2, completions: 1, firstAt: '', lastAt: '' })).toBe(full);
  });
});

describe('desbloqueos', () => {
  it('el primer nivel está abierto y los demás se abren en orden, cruzando mundos', () => {
    let p = emptyProgress();
    expect(isUnlocked(p, track, 'a')).toBe(true);
    expect(isUnlocked(p, track, 'b')).toBe(false);
    expect(nextLevel(p, track).id).toBe('a');
    p = applyOutcome(p, outcome(), [track], day('2026-11-30')).progress;
    expect(isUnlocked(p, track, 'b')).toBe(true);
    expect(isUnlocked(p, track, 'c')).toBe(false);
    p = applyOutcome(p, outcome({ levelId: 'b', boss: true }), [track], day('2026-11-30')).progress;
    expect(isUnlocked(p, track, 'c')).toBe(true);
    expect(nextLevel(p, track).id).toBe('c');
  });
});

describe('aplicar una partida', () => {
  it('suma XP, guarda estrellas, cuenta la racha y da logros', () => {
    const r = applyOutcome(emptyProgress(), outcome(), [track], day('2026-11-30'));
    expect(r.stars).toBe(3);
    expect(r.xp).toBeGreaterThan(0);
    expect(r.progress.levels['t/a'].stars).toBe(3);
    expect(r.streak).toBe(1);
    expect(r.newAchievements.map((a) => a.id)).toEqual(expect.arrayContaining(['primer-paso', 'impecable']));
    expect(r.leveledUp).toBe(true);
    expect(r.dailyGoalReached).toBe(true);
  });

  it('las estrellas guardadas no bajan al repetir peor', () => {
    let p = applyOutcome(emptyProgress(), outcome(), [track], day('2026-11-30')).progress;
    const r = applyOutcome(p, outcome({ mistakes: 2 }), [track], day('2026-11-30'));
    p = r.progress;
    expect(r.stars).toBe(1);
    expect(r.improved).toBe(false);
    expect(p.levels['t/a']).toMatchObject({ stars: 3, completions: 2 });
    expect(p.stats.perfectLevels).toBe(1);
  });

  it('la racha sube con días seguidos y se corta si se salta uno', () => {
    let p = emptyProgress();
    p = applyOutcome(p, outcome(), [track], day('2026-11-28')).progress;
    p = applyOutcome(p, outcome(), [track], day('2026-11-29')).progress;
    p = applyOutcome(p, outcome(), [track], day('2026-11-29')).progress;
    expect(p.streak).toMatchObject({ count: 2, best: 2 });
    expect(currentStreak(p, day('2026-11-30'))).toBe(2);
    expect(currentStreak(p, day('2026-12-01'))).toBe(0);
    p = applyOutcome(p, outcome(), [track], day('2026-12-02')).progress;
    expect(p.streak).toMatchObject({ count: 1, best: 2 });
  });

  it('la racha cruza fin de mes y de año', () => {
    let p = emptyProgress();
    p = applyOutcome(p, outcome(), [track], day('2026-12-31')).progress;
    p = applyOutcome(p, outcome(), [track], day('2027-01-01')).progress;
    expect(p.streak.count).toBe(2);
  });

  it('un jefe cuenta una sola vez', () => {
    let p = applyOutcome(emptyProgress(), outcome({ levelId: 'b', boss: true }), [track], day('2026-11-30')).progress;
    p = applyOutcome(p, outcome({ levelId: 'b', boss: true }), [track], day('2026-11-30')).progress;
    expect(p.stats.bosses).toBe(1);
    expect(p.achievements).toHaveProperty('jefe');
  });
});

describe('respuestas escritas', () => {
  it('ignora espacios junto a símbolos y mayúsculas, pero no entre palabras', () => {
    expect(normalizeAnswer('  let mut x = 5; ')).toBe('let mut x=5;');
    expect(normalizeAnswer('fn main ( )')).toBe('fn main()');
    const input = { kind: 'input' as const, prompt: '', explain: '', answers: ['let mut x = 5;'] };
    expect(checkInput(input, 'let mut x=5;')).toBe(true);
    expect(checkInput(input, 'LET MUT X = 5;')).toBe(true);
    expect(checkInput(input, 'letmut x = 5;')).toBe(false);
    expect(checkInput(input, '')).toBe(false);
  });

  it('respeta mayúsculas cuando el ejercicio lo pide', () => {
    const input = { kind: 'input' as const, prompt: '', explain: '', answers: ['G'], caseSensitive: true };
    expect(checkInput(input, 'G')).toBe(true);
    expect(checkInput(input, 'g')).toBe(false);
  });

  it('barajar nunca deja el orden original', () => {
    for (let seed = 1; seed < 200; seed++) {
      const idx = shuffledIndices(3, seed);
      expect([...idx].sort()).toEqual([0, 1, 2]);
      expect(idx).not.toEqual([0, 1, 2]);
    }
  });
});

describe('guardar y cargar', () => {
  it('completa campos que falten y rechaza lo que no es un progreso', () => {
    const p = parseProgress(JSON.stringify({ version: 1, xp: 10 }));
    expect(p?.xp).toBe(10);
    expect(p?.stats.bosses).toBe(0);
    expect(parseProgress('{"hola": 1}')).toBeNull();
    expect(parseProgress('no es json')).toBeNull();
  });
});

describe('fusionar progreso entre dispositivos', () => {
  it('con un progreso vacío no cambia nada', () => {
    const p = applyOutcome(emptyProgress(), outcome(), [track], day('2026-11-30')).progress;
    expect(mergeProgress(p, emptyProgress())).toEqual(p);
    expect(mergeProgress(emptyProgress(), p)).toEqual({ ...p, dailyGoal: emptyProgress().dailyGoal });
  });

  it('se queda con lo mejor de cada lado', () => {
    const a = applyOutcome(emptyProgress(), outcome({ mistakes: 2 }), [track], day('2026-11-28')).progress;
    let b = applyOutcome(emptyProgress(), outcome(), [track], day('2026-11-29')).progress;
    b = applyOutcome(b, outcome({ levelId: 'b', boss: true }), [track], day('2026-11-30')).progress;
    const m = mergeProgress(a, b);
    expect(m.levels['t/a'].stars).toBe(3);
    expect(m.levels['t/b']).toBeDefined();
    expect(m.xp).toBe(Math.max(a.xp, b.xp));
    expect(m.streak.lastDay).toBe('2026-11-30');
    expect(m.streak.count).toBe(b.streak.count);
    expect(Object.keys(m.achievements)).toEqual(expect.arrayContaining([...Object.keys(a.achievements), ...Object.keys(b.achievements)]));
    expect(m.stats.bosses).toBe(1);
  });

  it('de un logro conserva la fecha más antigua', () => {
    const a = { ...emptyProgress(), achievements: { jefe: '2026-11-02T00:00:00Z' } };
    const b = { ...emptyProgress(), achievements: { jefe: '2026-11-01T00:00:00Z', cien: '2026-11-03T00:00:00Z' } };
    expect(mergeProgress(a, b).achievements).toEqual({ jefe: '2026-11-01T00:00:00Z', cien: '2026-11-03T00:00:00Z' });
  });
});

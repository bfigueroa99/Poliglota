import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { checkInput, normalizeAnswer, shuffledIndices } from './answers';
import { dueExercises, exerciseKey, markMissed, MAX_LEARNED, MAX_REVIEW_ITEMS, mergeReview, scheduleReview } from './review';
import {
  ACHIEVEMENTS,
  advanceStreak,
  applyDaily,
  applyDailyCode,
  applyLegendary,
  applyOutcome,
  applyPlacement,
  applySession,
  catchUpAchievements,
  countsOf,
  currentStreak,
  DAILY_XP,
  emptyProgress,
  fileMissed,
  isUnlocked,
  levelKey,
  isCleanRound,
  masteryGain,
  markCodeDay,
  masteryOf,
  MASTERY_MAX,
  MASTERY_TO_UNLOCK,
  mergeProgress,
  nextLevel,
  playerLevel,
  PRACTICE_XP,
  REVIEW_XP,
  roundFor,
  starsFor,
  xpFor,
  xpForLevel,
  type LevelOutcome,
  type Progress,
} from './game';
import { RENAMED_KEYS } from './renamedKeys';
import { parseProgress } from './storage';
import type { Track, TrackLike } from './types';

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

  describe('«la primera vez del día» es el día local, no el de UTC', () => {
    // En Chile (UTC-3) el día UTC cambia a las 21:00: comparar `lastAt` (UTC) con el día local daba la mitad de la XP en
    // cada repetición de la noche, y nada en la primera de la mañana siguiente.
    const tz = process.env.TZ;
    beforeAll(() => {
      process.env.TZ = 'America/Santiago';
    });
    afterAll(() => {
      if (tz === undefined) delete process.env.TZ;
      else process.env.TZ = tz;
    });
    const at = (s: string) => new Date(`${s}-03:00`);
    const mastered = () => {
      let p = applyOutcome(emptyProgress(), outcome(), [track], at('2026-12-05T12:00:00')).progress;
      p = applyOutcome(p, outcome(), [track], at('2026-12-06T12:00:00')).progress;
      expect(masteryOf(p.levels['t/a'])).toBe(MASTERY_MAX);
      return p;
    };
    const half = Math.ceil(xpFor(outcome(), 3, undefined) / 2);

    it('repetir tres veces la misma noche da la mitad una sola vez', () => {
      const r1 = applyOutcome(mastered(), outcome(), [track], at('2026-12-07T22:00:00'));
      const r2 = applyOutcome(r1.progress, outcome(), [track], at('2026-12-07T22:30:00'));
      const r3 = applyOutcome(r2.progress, outcome(), [track], at('2026-12-07T23:00:00'));
      expect([r1.xp, r2.xp, r3.xp]).toEqual([half, 0, 0]);
    });

    it('lo jugado anoche no le quita la mitad a la primera repetición de hoy', () => {
      const night = applyOutcome(mastered(), outcome(), [track], at('2026-12-07T23:30:00'));
      expect(applyOutcome(night.progress, outcome(), [track], at('2026-12-08T09:00:00')).xp).toBe(half);
    });

    it('en modo legendario, igual', () => {
      const first = applyLegendary(mastered(), outcome(), [track], at('2026-12-07T22:00:00'));
      expect(first.passed).toBe(true);
      expect(applyLegendary(first.progress, outcome(), [track], at('2026-12-07T23:00:00')).xp).toBe(0);
    });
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

describe('el dominio por rondas', () => {
  const t = (s: string) => day(s);
  it('una ronda limpia suma 2 y abre el siguiente; una con errores suma 1 y no', () => {
    expect(masteryGain({ mistakes: 0, overPar: 0 })).toBe(2);
    expect(masteryGain({ mistakes: 0, overPar: 0, missed: ['t/a/00000000'] })).toBe(1);
    expect(masteryGain({ mistakes: 1, overPar: 0 })).toBe(1);
    expect(masteryGain({ mistakes: 0, overPar: 1 })).toBe(1);
    // La misma regla dice si el resultado ofrece el desafío: pedir ayuda sin equivocarse no es una ronda limpia.
    expect(isCleanRound({ mistakes: 0, overPar: 0 })).toBe(true);
    expect(isCleanRound({ mistakes: 0, overPar: 0, missed: ['t/a/00000000'] })).toBe(false);
    expect(isCleanRound({ mistakes: 1, overPar: 0 })).toBe(false);
    expect(isCleanRound({ mistakes: 0, overPar: 1 })).toBe(false);

    const clean = applyOutcome(emptyProgress(), outcome(), [track], t('2026-11-30')).progress;
    expect(masteryOf(clean.levels['t/a'])).toBe(MASTERY_TO_UNLOCK);
    expect(isUnlocked(clean, track, 'b')).toBe(true);

    const rough = applyOutcome(emptyProgress(), outcome({ mistakes: 2 }), [track], t('2026-11-30')).progress;
    expect(masteryOf(rough.levels['t/a'])).toBe(1);
    expect(isUnlocked(rough, track, 'b')).toBe(false);
    // El nivel sigue siendo el que toca: le falta una ronda.
    expect(nextLevel(rough, track).id).toBe('a');
  });

  it('la segunda ronda abre el siguiente aunque tenga errores, y el dominio no pasa de 3', () => {
    let p = applyOutcome(emptyProgress(), outcome({ mistakes: 2 }), [track], t('2026-11-30')).progress;
    p = applyOutcome(p, outcome({ mistakes: 1 }), [track], t('2026-11-30')).progress;
    expect(masteryOf(p.levels['t/a'])).toBe(2);
    expect(isUnlocked(p, track, 'b')).toBe(true);
    expect(nextLevel(p, track).id).toBe('b');
    p = applyOutcome(p, outcome(), [track], t('2026-11-30')).progress;
    p = applyOutcome(p, outcome(), [track], t('2026-12-01')).progress;
    expect(p.levels['t/a'].mastery).toBe(MASTERY_MAX);
  });

  it('una ronda que sube el dominio da la XP de un nivel nuevo, aunque sea el mismo día', () => {
    const first = applyOutcome(emptyProgress(), outcome({ mistakes: 2 }), [track], t('2026-11-30'));
    const second = applyOutcome(first.progress, outcome({ mistakes: 2 }), [track], t('2026-11-30'));
    expect(second.xp).toBe(first.xp);
    expect(second.improved).toBe(true);
    // Dominado, repetirlo el mismo día ya no da XP.
    const third = applyOutcome(second.progress, outcome({ mistakes: 2 }), [track], t('2026-11-30'));
    expect(third.progress.levels['t/a'].mastery).toBe(3);
    const fourth = applyOutcome(third.progress, outcome({ mistakes: 2 }), [track], t('2026-11-30'));
    expect(fourth.xp).toBe(0);
    expect(fourth.improved).toBe(false);
  });

  it('lo jugado antes de las rondas y lo saltado con la prueba no se vuelve a cerrar', () => {
    const p: Progress = {
      ...emptyProgress(),
      levels: { 't/a': { stars: 1, completions: 1, firstAt: '2026-11-01T00:00:00Z', lastAt: '2026-11-01T00:00:00Z' } },
    };
    expect(masteryOf(p.levels['t/a'])).toBe(MASTERY_TO_UNLOCK);
    expect(isUnlocked(p, track, 'b')).toBe(true);
    expect(nextLevel(p, track).id).toBe('b');
    const skipped = applyPlacement(emptyProgress(), track, 0, 0, [], [track], t('2026-11-30')).progress;
    expect(masteryOf(skipped.levels['t/a'])).toBe(MASTERY_TO_UNLOCK);
    expect(isUnlocked(skipped, track, 'c')).toBe(true);
    expect(masteryOf(undefined)).toBe(0);
  });

  it('jugar una ronda de un nivel viejo sigue desde 2', () => {
    const p: Progress = {
      ...emptyProgress(),
      levels: { 't/a': { stars: 1, completions: 1, firstAt: '2026-11-01T00:00:00Z', lastAt: '2026-11-01T00:00:00Z' } },
    };
    const r = applyOutcome(p, outcome({ mistakes: 2 }), [track], t('2026-11-30'));
    expect(r.progress.levels['t/a'].mastery).toBe(3);
  });

  it('el legendario superado deja el nivel dominado', () => {
    let p = applyOutcome(emptyProgress(), outcome(), [track], t('2026-11-30')).progress;
    expect(p.levels['t/a'].mastery).toBe(2);
    p = applyLegendary(p, outcome(), [track], t('2026-11-30')).progress;
    expect(p.levels['t/a'].mastery).toBe(MASTERY_MAX);
  });

  it('al fusionar dos dispositivos queda el mayor dominio', () => {
    const a = applyOutcome(emptyProgress(), outcome({ mistakes: 1 }), [track], t('2026-11-28')).progress;
    const b = applyOutcome(emptyProgress(), outcome(), [track], t('2026-11-29')).progress;
    expect(mergeProgress(a, b).levels['t/a'].mastery).toBe(2);
    expect(mergeProgress(b, a).levels['t/a'].mastery).toBe(2);
    // Uno viejo (sin dominio, cuenta como 2) con uno nuevo de dominio 1: queda el viejo, que ya lo tenía abierto.
    const old: Progress = {
      ...emptyProgress(),
      levels: { 't/a': { stars: 2, completions: 1, firstAt: '2026-11-01T00:00:00Z', lastAt: '2026-11-01T00:00:00Z' } },
    };
    expect(masteryOf(mergeProgress(old, a).levels['t/a'])).toBe(2);
  });

  it('anota cuándo el dominio abrió el siguiente, y la fusión se queda con la primera vez', () => {
    const one = applyOutcome(emptyProgress(), outcome({ mistakes: 1 }), [track], t('2026-11-28')).progress;
    expect(one.levels['t/a'].unlockedAt).toBeUndefined();
    const two = applyOutcome(one, outcome({ mistakes: 1 }), [track], t('2026-11-29')).progress;
    expect(two.levels['t/a'].unlockedAt).toBe(t('2026-11-29').toISOString());
    // Otra ronda no lo mueve: ya estaba abierto.
    const three = applyOutcome(two, outcome(), [track], t('2026-11-30')).progress;
    expect(three.levels['t/a'].unlockedAt).toBe(t('2026-11-29').toISOString());
    // Limpio a la primera lo abre de una.
    const clean = applyOutcome(emptyProgress(), outcome(), [track], t('2026-11-30')).progress;
    expect(clean.levels['t/a'].unlockedAt).toBe(t('2026-11-30').toISOString());
    expect(mergeProgress(clean, two).levels['t/a'].unlockedAt).toBe(t('2026-11-29').toISOString());
    expect(mergeProgress(clean, one).levels['t/a'].unlockedAt).toBe(t('2026-11-30').toISOString());
    // Uno de antes de las rondas (sin dominio) ya lo abría, sin fecha: la fusión no inventa una.
    const old: Progress = {
      ...emptyProgress(),
      levels: { 't/a': { stars: 2, completions: 1, firstAt: '2026-11-01T00:00:00Z', lastAt: '2026-11-01T00:00:00Z' } },
    };
    expect(mergeProgress(old, clean).levels['t/a'].unlockedAt).toBeUndefined();
    expect(applyOutcome(old, outcome(), [track], t('2026-11-30')).progress.levels['t/a'].unlockedAt).toBeUndefined();
  });

  it('las respuestas de la partida corrigen la habilidad de la pista', () => {
    const r = applyOutcome(
      emptyProgress(),
      outcome({ answers: [{ trackId: 't', difficulty: 0, correct: true }, { trackId: 't', difficulty: 0, correct: true }] }),
      [track],
      t('2026-11-30'),
    );
    expect(r.progress.ability?.t.answers).toBe(2);
    expect(r.progress.ability?.t.rating).toBeGreaterThan(0);
    // Sin respuestas, el progreso no gana el campo.
    expect(applyOutcome(emptyProgress(), outcome(), [track], t('2026-11-30')).progress).not.toHaveProperty('ability');
    // La práctica y el repaso también la corrigen, con la dificultad de cada ejercicio.
    const s = applySession(emptyProgress(), [{ key: 't/a/00000000', correct: false, trackId: 't', difficulty: 0 }], 'practice', [track], t('2026-11-30'));
    expect(s.progress.ability?.t.rating).toBeLessThan(0);
  });

  it('la fusión se queda con la habilidad de más respuestas', () => {
    const a: Progress = { ...emptyProgress(), ability: { t: { rating: 1, answers: 20 } } };
    const b: Progress = { ...emptyProgress(), ability: { t: { rating: -1, answers: 5 } } };
    expect(mergeProgress(a, b).ability).toEqual({ t: { rating: 1, answers: 20 } });
    expect(mergeProgress(emptyProgress(), emptyProgress())).not.toHaveProperty('ability');
    expect(parseProgress(JSON.stringify({ version: 1, xp: 0, ability: { t: { rating: 50, answers: 1 } } }))).not.toHaveProperty('ability');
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

  it('repetir el mismo día da XP solo la primera vez', () => {
    const p = applyOutcome(emptyProgress(), outcome(), [track], day('2026-11-28')).progress;
    const otherDay = applyOutcome(p, outcome(), [track], day('2026-11-29'));
    expect(otherDay.xp).toBeGreaterThan(0);
    const sameDay = applyOutcome(otherDay.progress, outcome(), [track], day('2026-11-29'));
    expect(sameDay.xp).toBe(0);
  });

  it('los aciertos cuentan solo los del primer intento', () => {
    const p = applyOutcome(emptyProgress(), outcome({ exercises: 5, firstTry: 3 }), [track], day('2026-11-28')).progress;
    expect(p.stats.correct).toBe(3);
  });

  it('las estrellas guardadas no bajan al repetir peor', () => {
    // Dos rondas limpias lo dejan dominado (3): la tercera, peor, ya no sube nada.
    let p = applyOutcome(emptyProgress(), outcome(), [track], day('2026-11-30')).progress;
    p = applyOutcome(p, outcome(), [track], day('2026-11-30')).progress;
    const r = applyOutcome(p, outcome({ mistakes: 2 }), [track], day('2026-11-30'));
    p = r.progress;
    expect(r.stars).toBe(1);
    expect(r.improved).toBe(false);
    expect(p.levels['t/a']).toMatchObject({ stars: 3, completions: 3, mastery: 3 });
    expect(p.stats.perfectLevels).toBe(1);
  });

  it('la racha sube con días seguidos de algo nuevo y se corta si se salta uno', () => {
    let p = emptyProgress();
    p = applyOutcome(p, outcome({ levelId: 'a' }), [track], day('2026-11-28')).progress;
    p = applyOutcome(p, outcome({ levelId: 'b' }), [track], day('2026-11-29')).progress;
    p = applyOutcome(p, outcome({ levelId: 'c' }), [track], day('2026-11-29')).progress;
    expect(p.streak).toMatchObject({ count: 2, best: 2 });
    expect(currentStreak(p, day('2026-11-30'))).toBe(2);
    expect(currentStreak(p, day('2026-12-01'))).toBe(0);
  });

  it('repetir un nivel ya dominado no sostiene la racha', () => {
    // Dos rondas limpias lo dominan (la segunda sí enseña algo: sube el dominio).
    let p = applyOutcome(emptyProgress(), outcome(), [track], day('2026-11-28')).progress;
    p = applyOutcome(p, outcome(), [track], day('2026-11-28')).progress;
    const r = applyOutcome(p, outcome(), [track], day('2026-11-29'));
    expect(r.streakExtended).toBe(false);
    p = r.progress;
    expect(p.streak.count).toBe(1);
  });

  it('la racha cruza fin de mes y de año', () => {
    let p = emptyProgress();
    p = applyOutcome(p, outcome({ levelId: 'a' }), [track], day('2026-12-31')).progress;
    p = applyOutcome(p, outcome({ levelId: 'b' }), [track], day('2027-01-01')).progress;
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

  it('descarta un día del reto del día que no sea una fecha: el servidor rechazaría todo el progreso', () => {
    expect(parseProgress(JSON.stringify({ version: 1, xp: 0, challengeDay: '2026-11-30' }))?.challengeDay).toBe('2026-11-30');
    expect(parseProgress(JSON.stringify({ version: 1, xp: 0, challengeDay: 5 }))).not.toHaveProperty('challengeDay');
    expect(parseProgress(JSON.stringify({ version: 1, xp: 0, challengeDay: '30/11/2026' }))).not.toHaveProperty('challengeDay');
  });
});

describe('fusionar progreso entre dispositivos', () => {
  it('el repaso del servidor con la clave de un ejercicio reescrito se fusiona en la clave nueva', () => {
    const [old, now] = Object.entries(RENAMED_KEYS)[0];
    const local = { ...emptyProgress(), review: { [now]: { box: 2, due: '2026-12-04', misses: 0 } } };
    const server = { ...emptyProgress(), review: { [old]: { box: 1, due: '2026-12-03', misses: 2 } } };
    // La del servidor se programó después (el 2026-12-02 contra el 2026-12-01): queda esa, con sus errores.
    expect(mergeProgress(local, server).review).toEqual({ [now]: { box: 1, due: '2026-12-03', misses: 2 } });
  });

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

  it('del reto del día queda el día más reciente', () => {
    const a = { ...emptyProgress(), challengeDay: '2026-11-29' };
    const b = { ...emptyProgress(), challengeDay: '2026-11-30' };
    expect(mergeProgress(a, b).challengeDay).toBe('2026-11-30');
    expect(mergeProgress(b, a).challengeDay).toBe('2026-11-30');
    expect(mergeProgress(a, emptyProgress()).challengeDay).toBe('2026-11-29');
    expect(mergeProgress(emptyProgress(), a).challengeDay).toBe('2026-11-29');
    expect(mergeProgress(emptyProgress(), emptyProgress())).not.toHaveProperty('challengeDay');
  });
});

describe('protectores de racha', () => {
  it('se gana uno cada 7 días seguidos y cubre un día perdido', () => {
    let p = emptyProgress();
    for (let i = 0; i < 7; i++) {
      p = applySession(p, sessionOf(5), 'practice', [track], day(`2026-11-0${i + 1}`)).progress;
    }
    expect(p.streak.count).toBe(7);
    expect(p.freezes).toBe(1);
    // Falta el 8; el 9 la racha sigue gracias al protector.
    expect(currentStreak(p, day('2026-11-09'))).toBe(7);
    const r = applySession(p, sessionOf(5), 'practice', [track], day('2026-11-09'));
    expect(r.usedFreezes).toBe(1);
    expect(r.progress.streak.count).toBe(8);
    expect(r.progress.freezes).toBe(0);
  });

  it('sin protectores, un día perdido corta la racha', () => {
    let p = applySession(emptyProgress(), sessionOf(5), 'practice', [track], day('2026-11-01')).progress;
    p = applySession(p, sessionOf(5), 'practice', [track], day('2026-11-03')).progress;
    expect(p.streak.count).toBe(1);
  });

  it('nunca se guardan más de dos', () => {
    const p = { ...emptyProgress(), freezes: 2, streak: { count: 13, best: 13, lastDay: '2026-11-13' } };
    expect(advanceStreak(p, '2026-11-14').freezes).toBe(2);
  });

  it('un último día que todavía no llega aquí (otro huso, un viaje al oeste) no corta la racha', () => {
    // Un dispositivo en Tokio jugó el 8 y al fusionar quedó `lastDay` 2026-12-08; en Chile todavía es el 7. Ese día
    // ya cuenta: jugar hoy no lo suma de nuevo ni reinicia la racha, y mañana (el 8 de aquí) tampoco la corta.
    const p: Progress = { ...emptyProgress(), freezes: 1, streak: { count: 30, best: 30, lastDay: '2026-12-08' } };
    expect(currentStreak(p, day('2026-12-07'))).toBe(30);
    const today = advanceStreak(p, '2026-12-07');
    expect(today).toEqual({ streak: p.streak, freezes: 1, extended: false, usedFreezes: 0 });
    const played = applySession(p, sessionOf(5), 'practice', [track], day('2026-12-07')).progress;
    expect(played.streak).toEqual(p.streak);
    expect(played.freezes).toBe(1);
    expect(applySession(played, sessionOf(5), 'practice', [track], day('2026-12-09')).progress.streak.count).toBe(31);
  });

  it('un último día más adelante de lo que permiten los husos, o que no es fecha, no la congela', () => {
    // Entre UTC−12 y UTC+14 hay 26 horas: otro dispositivo puede ir hasta dos fechas adelante. Más que eso es un reloj
    // equivocado; un texto que no es fecha (el servidor acepta cualquiera en streak.lastDay) quedaba «después» de
    // cualquier día al compararlo como texto, y la racha no volvía a avanzar nunca. Las dos se reinician, como antes.
    const at = (lastDay: string): Progress => ({ ...emptyProgress(), streak: { count: 30, best: 30, lastDay } });
    expect(advanceStreak(at('2026-12-09'), '2026-12-07').extended).toBe(false);
    expect(currentStreak(at('2026-12-09'), day('2026-12-07'))).toBe(30);
    for (const lastDay of ['2026-12-10', '2027-03-01', 'x', '2026-13-45']) {
      expect(currentStreak(at(lastDay), day('2026-12-07')), lastDay).toBe(0);
      expect(advanceStreak(at(lastDay), '2026-12-07'), lastDay).toMatchObject({
        streak: { count: 1, best: 30, lastDay: '2026-12-07' },
        extended: true,
      });
    }
  });
});

describe('meta de racha', () => {
  it('se cumple con la partida que lleva la racha a la meta, y el cierre lo dice una vez', () => {
    let p: Progress = { ...emptyProgress(), streakGoal: { days: 7 } };
    for (let i = 1; i <= 6; i++) {
      const r = applySession(p, sessionOf(5), 'practice', [track], day(`2026-11-0${i}`));
      expect(r.streakGoalReached).toBeNull();
      p = r.progress;
    }
    const r = applySession(p, sessionOf(5), 'practice', [track], day('2026-11-07'));
    expect(r.streakGoalReached).toBe(7);
    expect(r.progress.streakGoal).toEqual({ days: 7, reached: '2026-11-07' });
    // Otra partida el mismo día, o al siguiente, ya no la celebra.
    expect(applySession(r.progress, sessionOf(5), 'practice', [track], day('2026-11-07')).streakGoalReached).toBeNull();
    expect(applySession(r.progress, sessionOf(5), 'practice', [track], day('2026-11-08')).streakGoalReached).toBeNull();
  });

  it('si la racha se corta, la meta sigue en pie y se junta de nuevo', () => {
    let p: Progress = { ...emptyProgress(), streakGoal: { days: 7 } };
    p = applySession(p, sessionOf(5), 'practice', [track], day('2026-11-01')).progress;
    p = applySession(p, sessionOf(5), 'practice', [track], day('2026-11-03')).progress;
    expect(p.streak.count).toBe(1);
    expect(p.streakGoal).toEqual({ days: 7 });
  });

  it('una partida que no sostiene la racha no la cumple', () => {
    const p: Progress = { ...emptyProgress(), streakGoal: { days: 7 }, streak: { count: 7, best: 7, lastDay: '2026-11-07' } };
    expect(applySession(p, [], 'practice', [track], day('2026-11-07')).streakGoalReached).toBeNull();
  });

  it('la fusión y la lectura la conservan', () => {
    const a: Progress = { ...emptyProgress(), streakGoal: { days: 14 } };
    const b: Progress = { ...emptyProgress(), streakGoal: { days: 7, reached: '2026-11-07' } };
    expect(mergeProgress(a, b).streakGoal).toEqual({ days: 14 });
    expect(mergeProgress(emptyProgress(), b).streakGoal).toEqual({ days: 7, reached: '2026-11-07' });
    expect('streakGoal' in mergeProgress(emptyProgress(), emptyProgress())).toBe(false);
    expect(parseProgress(JSON.stringify(b))?.streakGoal).toEqual({ days: 7, reached: '2026-11-07' });
    expect('streakGoal' in parseProgress(JSON.stringify({ ...a, streakGoal: { days: 9 } }))!).toBe(false);
  });
});

describe('recuperar la racha', () => {
  const broken = (): Progress => ({ ...emptyProgress(), streak: { count: 12, best: 12, lastDay: '2026-11-30' }, streakGoal: { days: 14 } });

  it('la vuelta corta la racha y la ofrece; con la tercera partida del día vuelve, como si un protector hubiera cubierto los días', () => {
    const first = applySession(broken(), sessionOf(5), 'practice', [track], day('2026-12-03'));
    expect(first.streak).toBe(1);
    expect(first.repairOffer).toEqual({ count: 12, left: 2 });
    expect(first.progress.streakRepair).toEqual({ day: '2026-12-03', count: 12, lastDay: '2026-11-30', sessions: 1 });
    const second = applySession(first.progress, sessionOf(5), 'practice', [track], day('2026-12-03'));
    expect(second.repairOffer).toEqual({ count: 12, left: 1 });
    expect(second.streakRepaired).toBe(false);
    const third = applySession(second.progress, sessionOf(5), 'practice', [track], day('2026-12-03'));
    expect(third.streakRepaired).toBe(true);
    expect(third.repairOffer).toBeNull();
    expect(third.streak).toBe(13);
    expect(third.progress.streak).toEqual({ count: 13, best: 13, lastDay: '2026-12-03' });
    expect(third.progress.repairedDays).toEqual(['2026-12-01', '2026-12-02']);
    expect('streakRepair' in third.progress).toBe(false);
    // Al día siguiente sigue como cualquier racha.
    expect(applySession(third.progress, sessionOf(5), 'practice', [track], day('2026-12-04')).streak).toBe(14);
  });

  it('la racha recuperada cuenta para la meta y para los protectores', () => {
    let p: Progress = { ...broken(), streak: { count: 13, best: 13, lastDay: '2026-11-30' } };
    let r = applySession(p, sessionOf(5), 'practice', [track], day('2026-12-02'));
    for (let i = 0; i < 2; i++) r = applySession(r.progress, sessionOf(5), 'practice', [track], day('2026-12-02'));
    expect(r.streak).toBe(14);
    expect(r.streakGoalReached).toBe(14);
    expect(r.earnedFreeze).toBe(true);
    expect(r.progress.freezes).toBe(1);
    p = r.progress;
    expect(p.streakGoal).toEqual({ days: 14, reached: '2026-12-02' });
  });

  it('una partida que no suma a la racha no avanza la oferta, y la de otro día se olvida', () => {
    const first = applySession(broken(), sessionOf(5), 'practice', [track], day('2026-12-03'));
    const idle = applySession(first.progress, [], 'practice', [track], day('2026-12-03'));
    expect(idle.progress.streakRepair?.sessions).toBe(1);
    expect(idle.repairOffer).toBeNull();
    const tomorrow = applySession(first.progress, sessionOf(5), 'practice', [track], day('2026-12-04'));
    expect(tomorrow.streak).toBe(2);
    expect(tomorrow.repairOffer).toBeNull();
    expect('streakRepair' in tomorrow.progress).toBe(false);
  });

  it('la fusión y la lectura conservan la oferta y los días recuperados', () => {
    const first = applySession(broken(), sessionOf(5), 'practice', [track], day('2026-12-03')).progress;
    const second = applySession(first, sessionOf(5), 'practice', [track], day('2026-12-03')).progress;
    expect(mergeProgress(first, second).streakRepair?.sessions).toBe(2);
    const done: Progress = { ...emptyProgress(), repairedDays: ['2026-12-01'] };
    expect(mergeProgress(done, { ...emptyProgress(), repairedDays: ['2026-11-20'] }).repairedDays).toEqual(['2026-11-20', '2026-12-01']);
    expect(parseProgress(JSON.stringify(second))?.streakRepair).toEqual(second.streakRepair);
    expect('streakRepair' in parseProgress(JSON.stringify({ ...second, streakRepair: { day: 'ayer' } }))!).toBe(false);
  });
});

function sessionOf(n: number, correct = true) {
  return Array.from({ length: n }, (_, i) => ({ key: `t/a/0000000${i}`, correct, trackId: 't' }));
}

describe('repaso espaciado', () => {
  it('lo que costó en un nivel entra al repaso para mañana; lo aprendido, a la caja 2', () => {
    const r = applyOutcome(emptyProgress(), outcome({ missed: ['t/a/aaaaaaaa'], learned: ['t/a/bbbbbbbb'] }), [track], day('2026-11-28'));
    expect(r.progress.review).toEqual({
      't/a/aaaaaaaa': { box: 1, due: '2026-11-29', misses: 1 },
      't/a/bbbbbbbb': { box: 2, due: '2026-12-01', misses: 0 },
    });
  });

  it('quedarse sin vidas guarda lo fallado en el repaso para mañana, sin XP, racha ni nivel', () => {
    const p = { ...emptyProgress(), xp: 40, review: { 't/b/cccccccc': { box: 3, due: '2026-12-05', misses: 0 } } };
    const after = fileMissed(p, ['t/a/aaaaaaaa', 't/b/cccccccc'], day('2026-11-28'));
    expect(after.review).toEqual({
      't/a/aaaaaaaa': { box: 1, due: '2026-11-29', misses: 1 },
      't/b/cccccccc': { box: 1, due: '2026-11-29', misses: 1 },
    });
    expect(after.xp).toBe(40);
    expect(after.levels).toEqual({});
    expect(after.streak).toEqual(p.streak);
    // Sin nada fallado, el progreso es el mismo objeto: no se guarda nada.
    expect(fileMissed(p, [], day('2026-11-28'))).toBe(p);
  });

  it('acertar sube de caja con intervalos crecientes y, tras la 5, sale del repaso', () => {
    let rv = markMissed({}, 'k', '2026-11-01');
    rv = scheduleReview(rv, 'k', true, '2026-11-02');
    expect(rv.k).toMatchObject({ box: 2, due: '2026-11-05' });
    rv = scheduleReview(rv, 'k', true, '2026-11-05');
    expect(rv.k).toMatchObject({ box: 3, due: '2026-11-12' });
    rv = scheduleReview(rv, 'k', false, '2026-11-12');
    expect(rv.k).toMatchObject({ box: 1, due: '2026-11-13', misses: 2 });
    rv = { k: { box: 5, due: '2026-11-01', misses: 0 } };
    expect(scheduleReview(rv, 'k', true, '2026-11-01')).toEqual({});
  });

  it('una sesión de repaso da XP por acierto y sostiene la racha con cinco ejercicios', () => {
    const p = { ...emptyProgress(), review: Object.fromEntries(sessionOf(5).map((r) => [r.key, { box: 1, due: '2026-11-01', misses: 1 }])) };
    const r = applySession(p, sessionOf(5), 'review', [track], day('2026-11-01'));
    expect(r.xp).toBe(50);
    expect(r.streakExtended).toBe(true);
    expect(Object.values(r.progress.review!).every((i) => i.box === 2)).toBe(true);
    const short = applySession(p, sessionOf(2), 'review', [track], day('2026-11-01'));
    expect(short.streakExtended).toBe(false);
  });

  it('los ejercicios que tocan hoy salen del contenido, los más atrasados primero', () => {
    const [ea, eb] = track.worlds[0].levels[0].exercises.concat(track.worlds[0].levels[1].exercises);
    const ka = exerciseKey('t', 'a', ea);
    const kb = exerciseKey('t', 'b', eb);
    expect(ka).toMatch(/^t\/a\/[0-9a-f]{8}$/);
    const review = { [ka]: { box: 2, due: '2026-11-02', misses: 0 }, [kb]: { box: 1, due: '2026-11-01', misses: 1 }, 't/x/deadbeef': { box: 1, due: '2026-11-01', misses: 1 } };
    expect(dueExercises(review, [track], '2026-11-02').map((d) => d.key)).toEqual([kb, ka]);
    expect(dueExercises(review, [track], '2026-11-01').map((d) => d.key)).toEqual([kb]);
  });

  it('repasar por adelantado se juega como práctica: acertar no mueve la caja y fallar la devuelve a la 1', () => {
    const p = {
      ...emptyProgress(),
      review: { 't/a/00000000': { box: 3, due: '2026-12-05', misses: 0 }, 't/a/00000001': { box: 2, due: '2026-12-02', misses: 1 } },
    };
    const results = [
      { key: 't/a/00000000', correct: true, trackId: 't' },
      { key: 't/a/00000001', correct: false, trackId: 't' },
    ];
    const r = applySession(p, results, 'practice', [track], day('2026-11-30'));
    expect(r.progress.review).toEqual({
      't/a/00000000': { box: 3, due: '2026-12-05', misses: 0 },
      't/a/00000001': { box: 1, due: '2026-12-01', misses: 2 },
    });
    expect(r.xp).toBe(PRACTICE_XP);
  });

  it('al fusionar dos dispositivos queda el repaso más reciente de cada ejercicio', () => {
    // Caja 3 hasta el 10 se programó el 3; caja 2 hasta el 5, el 2: queda la primera, con el mayor conteo de errores.
    expect(
      mergeReview({ k: { box: 3, due: '2026-11-10', misses: 0 } }, { k: { box: 2, due: '2026-11-05', misses: 2 } }),
    ).toEqual({ k: { box: 3, due: '2026-11-10', misses: 2 } });
    // Programados el mismo día con resultados distintos: queda la caja más baja (lo que costó vuelve antes).
    expect(
      mergeReview({ k: { box: 3, due: '2026-11-08', misses: 0 } }, { k: { box: 1, due: '2026-11-02', misses: 1 } }),
    ).toEqual({ k: { box: 1, due: '2026-11-02', misses: 1 } });
  });

  describe('lo que salió del repaso no vuelve al fusionar con una copia vieja', () => {
    // Un dispositivo acierta en la caja 5 y el ejercicio sale del repaso; otro tiene la copia de antes. Una unión
    // simple lo devolvía, para hoy, en los dos órdenes: se repasaba de nuevo, con su XP y su conteo de «Pato de goma».
    const key = 't/a/0000000a';
    const stale: Progress = { ...emptyProgress(), review: { [key]: { box: 5, due: '2026-12-07', misses: 0 } } };
    const graduated = applySession(stale, [{ key, correct: true, trackId: 't' }], 'review', [track], day('2026-12-07')).progress;

    it('acertar en la caja 5 lo anota como aprendido ese día', () => {
      expect(graduated.review).toEqual({});
      expect(graduated.learned).toEqual({ [key]: '2026-12-07' });
    });

    it('fusionar con la copia vieja no lo devuelve, en ningún orden', () => {
      for (const [a, b] of [[stale, graduated], [graduated, stale]]) {
        const m = mergeProgress(a, b);
        expect(m.review ?? {}).toEqual({});
        expect(m.learned).toEqual({ [key]: '2026-12-07' });
      }
    });

    it('un error de después (o del mismo día, en el otro dispositivo) sí lo devuelve', () => {
      for (const missedOn of ['2026-12-07', '2026-12-09']) {
        const missed: Progress = { ...stale, review: markMissed(stale.review!, key, missedOn) };
        for (const [a, b] of [[missed, graduated], [graduated, missed]]) {
          expect(mergeProgress(a, b).review, missedOn).toEqual({ [key]: missed.review![key] });
        }
      }
    });

    it('se recuerda 60 días (el intervalo más largo) y después se olvida', () => {
      const other = 't/a/0000000b';
      const withOther: Progress = { ...graduated, review: { [other]: { box: 2, due: '2026-12-10', misses: 0 } } };
      const before = applySession(withOther, [{ key: other, correct: true, trackId: 't' }], 'review', [track], day('2027-02-05')).progress;
      expect(before.learned).toEqual({ [key]: '2026-12-07' });
      const after = applySession(withOther, [{ key: other, correct: true, trackId: 't' }], 'review', [track], day('2027-02-06')).progress;
      expect(after.learned).toBeUndefined();
    });

    it('un progreso guardado lo lee entrada por entrada', () => {
      // Lo mismo que rechaza el servidor: un día que no existe o una clave de más de 200 caracteres.
      const long = `t/${'a'.repeat(200)}/0000000e`;
      const saved = parseProgress(
        JSON.stringify({
          ...emptyProgress(),
          learned: { [key]: '2026-12-07', 't/a/xyz': '2026-12-07', 't/a/0000000c': 'ayer', 't/a/0000000d': '2026-11-31', [long]: '2026-12-07' },
        }),
      );
      expect(saved?.learned).toEqual({ [key]: '2026-12-07' });
      expect(parseProgress(JSON.stringify({ ...emptyProgress(), learned: 'nada' }))).not.toHaveProperty('learned');
    });

    it('un ejercicio reescrito: lo aprendido con la clave vieja cuenta para la nueva', () => {
      // Salió del repaso antes de que se reescribiera; la copia vieja lo trae con la clave vieja, que pasa a la nueva.
      const [from, to] = Object.entries(RENAMED_KEYS)[0];
      const done: Progress = { ...emptyProgress(), learned: { [from]: '2026-12-07' } };
      const old: Progress = { ...emptyProgress(), review: { [from]: { box: 5, due: '2026-12-07', misses: 0 } } };
      for (const merged of [mergeProgress(done, old), mergeProgress(old, done)]) {
        expect(merged.review ?? {}).toEqual({});
        expect(merged.learned).toEqual({ [to]: '2026-12-07' });
      }
      expect(parseProgress(JSON.stringify(done))?.learned).toEqual({ [to]: '2026-12-07' });
    });
  });

  describe('el tope del repaso y de lo aprendido (budget.test.ts)', () => {
    const many = (prefix: string, n: number) => Array.from({ length: n }, (_, i) => `t/${prefix}/${i.toString(16).padStart(8, '0')}`);

    it('un progreso guardado antes del tope se lee con el tope', () => {
      const review = Object.fromEntries(many('a', MAX_REVIEW_ITEMS + 500).map((k) => [k, { box: 2, due: '2026-12-10', misses: 0 }]));
      const learned = Object.fromEntries(many('b', MAX_LEARNED + 500).map((k) => [k, '2026-12-07']));
      const saved = parseProgress(JSON.stringify({ ...emptyProgress(), review, learned }));
      expect(Object.keys(saved?.review ?? {})).toHaveLength(MAX_REVIEW_ITEMS);
      expect(Object.keys(saved?.learned ?? {})).toHaveLength(MAX_LEARNED);
    });

    it('fusionar lo aprendido de dos dispositivos no pasa del tope: quedan los días más nuevos', () => {
      const a: Progress = { ...emptyProgress(), learned: Object.fromEntries(many('a', MAX_LEARNED).map((k) => [k, '2026-12-01'])) };
      const b: Progress = { ...emptyProgress(), learned: Object.fromEntries(many('b', MAX_LEARNED).map((k) => [k, '2026-12-05'])) };
      for (const merged of [mergeProgress(a, b), mergeProgress(b, a)]) {
        expect(merged.learned).toEqual(b.learned);
      }
    });
  });
});

describe('prueba para saltar mundos', () => {
  it('con a lo más un error da por sabidos el mundo y los anteriores, sin contar para los logros', () => {
    const r = applyPlacement(emptyProgress(), track, 0, 1, ['t/b/cccccccc'], [track], day('2026-11-30'));
    expect(r.passed).toBe(true);
    expect(r.progress.levels['t/a']).toMatchObject({ stars: 1, skipped: true });
    expect(r.progress.levels['t/b']).toMatchObject({ skipped: true });
    expect(r.progress.levels['t/c']).toBeUndefined();
    expect(isUnlocked(r.progress, track, 'c')).toBe(true);
    expect(r.progress.review?.['t/b/cccccccc']?.box).toBe(2);
    expect(r.newAchievements.map((a) => a.id)).not.toContain('mundo');
  });

  it('saltar mundos no da «Primer paso», «Bilingüe» ni «Políglota»: esos piden terminar niveles, y jugarlos sí los da', () => {
    // Cinco pistas iguales, cada una con su primer mundo saltado con la prueba: ningún nivel jugado todavía.
    const five = ['t1', 't2', 't3', 't4', 't5'].map((id) => ({ ...track, id }));
    const ids = ['primer-paso', 'bilingue', 'poliglota'];
    let p = emptyProgress();
    for (const t of five) {
      const r = applyPlacement(p, t, 0, 0, [], five, day('2026-11-30'));
      expect(r.newAchievements.map((a) => a.id).filter((id) => ids.includes(id)), t.id).toEqual([]);
      p = r.progress;
    }
    // Tampoco al ponerse al día (al abrir la app, al importar o al fusionar con otro dispositivo).
    expect(Object.keys(catchUpAchievements(p, five, day('2026-11-30')).achievements).filter((id) => ids.includes(id))).toEqual([]);
    // Jugar un nivel de cada pista los va dando, como a quien no saltó nada.
    const earned: string[] = [];
    for (const t of five) {
      const r = applyOutcome(p, outcome({ trackId: t.id }), five, day('2026-12-01'));
      earned.push(...r.newAchievements.map((a) => a.id).filter((id) => ids.includes(id)));
      p = r.progress;
    }
    expect(earned).toEqual(ids);
  });

  it('con dos errores no salta nada', () => {
    const r = applyPlacement(emptyProgress(), track, 0, 2, [], [track], day('2026-11-30'));
    expect(r.passed).toBe(false);
    expect(r.progress.levels).toEqual({});
  });

  it('jugar después un nivel saltado, aunque sea con errores, no vuelve a cerrar lo que la prueba abrió', () => {
    // El saltado cuenta como MASTERY_TO_UNLOCK y la pantalla ofrece su ronda siguiente (Dominar): esa ronda sigue desde
    // ahí. Antes partía de 0, y un error dejaba el jefe en 1 y cerraba el mundo siguiente.
    const skipped = applyPlacement(emptyProgress(), track, 0, 0, [], [track], day('2026-11-29')).progress;
    expect(roundFor(skipped, 't', 'b')).toBe(3);
    for (const mistakes of [0, 1, 2]) {
      const r = applyOutcome(skipped, outcome({ levelId: 'b', boss: true, mistakes }), [track], day('2026-11-30'));
      expect(masteryOf(r.progress.levels['t/b']), `${mistakes} errores`).toBe(MASTERY_MAX);
      expect(isUnlocked(r.progress, track, 'c'), `${mistakes} errores`).toBe(true);
      expect(nextLevel(r.progress, track).id, `${mistakes} errores`).toBe('c');
    }
  });

  it('jugar después un nivel saltado lo cuenta como nuevo', () => {
    const skipped = applyPlacement(emptyProgress(), track, 0, 0, [], [track], day('2026-11-29')).progress;
    const r = applyOutcome(skipped, outcome({ levelId: 'a' }), [track], day('2026-11-30'));
    expect(r.improved).toBe(true);
    expect(r.progress.levels['t/a'].skipped).toBeUndefined();
    expect(r.xp).toBeGreaterThan(50);
  });

  it('un saltado que se juega guarda cuándo se jugó la primera vez (playedAt), y la fusión deja la más vieja', () => {
    const skipped = applyPlacement(emptyProgress(), track, 0, 0, [], [track], day('2025-06-10')).progress;
    const firstAt = skipped.levels['t/a'].firstAt;
    const played = applyOutcome(skipped, outcome({ levelId: 'a' }), [track], day('2026-03-01')).progress;
    // `firstAt` sigue siendo el del salto (el reto del día lo usa); `playedAt` es la partida.
    expect(played.levels['t/a'].firstAt).toBe(firstAt);
    expect(played.levels['t/a'].playedAt).toBe(day('2026-03-01').toISOString());
    // Jugarlo otra vez no lo mueve.
    const again = applyOutcome(played, outcome({ levelId: 'a' }), [track], day('2026-04-01')).progress;
    expect(again.levels['t/a'].playedAt).toBe(day('2026-03-01').toISOString());
    // Un nivel jugado sin saltar no lo necesita: se jugó en `firstAt`.
    expect(applyOutcome(emptyProgress(), outcome({ levelId: 'a' }), [track], day('2026-03-01')).progress.levels['t/a'].playedAt).toBeUndefined();
    // Dos dispositivos: queda la primera vez de verdad, de cualquiera de los dos; con uno saltado, la del otro.
    const later = applyOutcome(skipped, outcome({ levelId: 'a' }), [track], day('2026-05-01')).progress;
    expect(mergeProgress(later, played).levels['t/a'].playedAt).toBe(day('2026-03-01').toISOString());
    expect(mergeProgress(skipped, later).levels['t/a'].playedAt).toBe(day('2026-05-01').toISOString());
    expect(mergeProgress(skipped, skipped).levels['t/a'].playedAt).toBeUndefined();
  });
});

describe('reto del día', () => {
  const parts = (ok: boolean[], underPar: boolean[] = []) =>
    ok.map((o, i) => ({ key: `t/a/0000000${i}`, trackId: 't', ok: o, underPar: underPar[i] ?? false }));

  it('da lo de un ejercicio de repaso por cada parte que salió bien, y solo la primera vez del día', () => {
    expect(DAILY_XP).toBe(REVIEW_XP);
    const r = applyDaily(emptyProgress(), parts([true, true, false]), [track], day('2026-11-30'));
    expect(r.xp).toBe(2 * DAILY_XP);
    expect(r.progress.xp).toBe(2 * DAILY_XP);
    expect(r.progress.daily).toEqual({ day: '2026-11-30', xp: 2 * DAILY_XP });
    expect(r.progress.challengeDay).toBe('2026-11-30');
    const again = applyDaily(r.progress, parts([true, true, true]), [track], day('2026-11-30'));
    expect(again.xp).toBe(0);
    expect(again.streakExtended).toBe(false);
    expect(again.progress).toEqual(r.progress);
  });

  it('sostiene la racha aunque sean tres ejercicios, salgan bien o mal', () => {
    let p = applyDaily(emptyProgress(), parts([false, false, false]), [track], day('2026-11-29')).progress;
    const r = applyDaily(p, parts([true, false, true]), [track], day('2026-11-30'));
    expect(r.streakExtended).toBe(true);
    p = r.progress;
    expect(p.streak).toMatchObject({ count: 2, lastDay: '2026-11-30' });
  });

  it('saltarse un día no castiga nada: al volver vale lo mismo', () => {
    const p = applyDaily(emptyProgress(), parts([true, true, true]), [track], day('2026-11-27')).progress;
    expect(applyDaily(p, parts([true, true, true]), [track], day('2026-11-30')).xp).toBe(3 * DAILY_XP);
  });

  it('lo que salió mal entra al repaso para mañana; lo que salió bien no mueve el repaso', () => {
    const p = { ...emptyProgress(), review: { 't/a/00000000': { box: 3, due: '2026-12-05', misses: 0 } } };
    const r = applyDaily(p, parts([true, false]), [track], day('2026-11-30'));
    expect(r.progress.review).toEqual({
      't/a/00000000': { box: 3, due: '2026-12-05', misses: 0 },
      't/a/00000001': { box: 1, due: '2026-12-01', misses: 1 },
    });
  });

  it('suma aciertos y bajo par a las estadísticas, y no cambia la pista para seguir', () => {
    const p = { ...emptyProgress(), lastTrack: 'rust' };
    const r = applyDaily(p, parts([true, true, false], [true, false, false]), [track], day('2026-11-30'));
    expect(r.progress.stats).toMatchObject({ correct: 2, underPar: 1 });
    expect(r.progress.lastTrack).toBe('rust');
    expect(r.newAchievements.map((a) => a.id)).toContain('golfista');
  });

  it('sin partes no cuenta como hecho', () => {
    const r = applyDaily(emptyProgress(), [], [track], day('2026-11-30'));
    expect(r.xp).toBe(0);
    expect(r.streakExtended).toBe(false);
    expect(r.progress).not.toHaveProperty('challengeDay');
  });
});

describe('reto de código del día', () => {
  it('da lo de una parte del reto la primera vez del día, y nada las demás', () => {
    const r = applyDailyCode(emptyProgress(), [track], day('2026-11-30'), { seconds: 90 });
    expect(r.xp).toBe(DAILY_XP);
    expect(r.progress.xp).toBe(DAILY_XP);
    expect(r.progress.codeDay).toBe('2026-11-30');
    expect(r.progress.quests?.counts.right).toBe(1);
    expect(r.progress.quests?.counts.time).toBe(90);
    const again = applyDailyCode(r.progress, [track], day('2026-11-30'));
    expect(again.xp).toBe(0);
    expect(again.progress).toEqual(r.progress);
    expect(applyDailyCode(r.progress, [track], day('2026-12-01')).xp).toBe(DAILY_XP);
  });

  it('uno de un día anterior solo queda marcado: ni XP, ni racha, ni misiones (#313)', () => {
    const p = applyDailyCode(emptyProgress(), [track], day('2026-11-30')).progress;
    const marked = markCodeDay(p, '2026-11-20');
    expect(marked).toEqual({ ...p, codeDays: ['2026-11-20', '2026-11-30'] });
    expect(markCodeDay(marked, '2026-11-20')).toEqual(marked);
    // El último día, guardado antes de que hubiera lista, no se pierde.
    expect(markCodeDay({ ...emptyProgress(), codeDay: '2026-11-29' }, '2026-11-20').codeDays).toEqual(['2026-11-20', '2026-11-29']);
    expect(mergeProgress(marked, markCodeDay(emptyProgress(), '2026-11-25')).codeDays).toEqual(['2026-11-20', '2026-11-25', '2026-11-30']);
    expect(mergeProgress({ ...emptyProgress(), codeDay: '2026-11-29' }, p).codeDays).toEqual(['2026-11-29', '2026-11-30']);
    expect(parseProgress(JSON.stringify({ version: 1, xp: 0, codeDays: ['2026-11-20', '2026-02-30', 3] }))?.codeDays).toEqual(['2026-11-20']);
    expect(parseProgress(JSON.stringify({ version: 1, xp: 0, codeDays: 'ayer' }))).not.toHaveProperty('codeDays');
  });

  it('va aparte de las otras tres partes: no las cierra, y cerrarlas no lo cierra', () => {
    const code = applyDailyCode(emptyProgress(), [track], day('2026-11-30')).progress;
    expect(code).not.toHaveProperty('challengeDay');
    const both = applyDaily(code, [{ key: 't/a/00000000', trackId: 't', ok: true, underPar: false }], [track], day('2026-11-30'));
    expect(both.xp).toBe(DAILY_XP);
    expect(both.progress).toMatchObject({ challengeDay: '2026-11-30', codeDay: '2026-11-30' });
    const daily = applyDaily(emptyProgress(), [{ key: 't/a/00000000', trackId: 't', ok: true, underPar: false }], [track], day('2026-11-30')).progress;
    expect(applyDailyCode(daily, [track], day('2026-11-30')).xp).toBe(DAILY_XP);
  });

  it('cuenta como jugar hoy, y no hacerlo no corta nada', () => {
    const p = applyDaily(emptyProgress(), [{ key: 't/a/00000000', trackId: 't', ok: true, underPar: false }], [track], day('2026-11-29')).progress;
    const r = applyDailyCode(p, [track], day('2026-11-30'));
    expect(r.streakExtended).toBe(true);
    expect(r.progress.streak).toMatchObject({ count: 2, lastDay: '2026-11-30' });
  });

  it('se fusiona quedándose con el día más nuevo, y se lee solo si es una fecha', () => {
    const a = { ...emptyProgress(), codeDay: '2026-11-29' };
    const b = { ...emptyProgress(), codeDay: '2026-11-30' };
    expect(mergeProgress(a, b).codeDay).toBe('2026-11-30');
    expect(mergeProgress(b, a).codeDay).toBe('2026-11-30');
    expect(mergeProgress(a, emptyProgress()).codeDay).toBe('2026-11-29');
    expect(mergeProgress(emptyProgress(), emptyProgress())).not.toHaveProperty('codeDay');
    expect(parseProgress(JSON.stringify({ version: 1, xp: 0, codeDay: '2026-11-30' }))?.codeDay).toBe('2026-11-30');
    expect(parseProgress(JSON.stringify({ version: 1, xp: 0, codeDay: '30/11/2026' }))).not.toHaveProperty('codeDay');
  });
});

describe('contadores del repaso y de «Encuentra el error»', () => {
  const NOW = day('2026-11-28');
  const ok = (key: string) => ({ key, correct: true, trackId: 't' });
  const bad = (key: string) => ({ key, correct: false, trackId: 't' });
  const withCounts = (review: number, bugs: number): Progress => ({ ...emptyProgress(), counts: { review, bugs } });

  it('el repaso cuenta sus aciertos; la práctica no', () => {
    const base = emptyProgress();
    const r = applySession(base, [ok('t/a/00000001'), ok('t/a/00000002'), bad('t/a/00000003')], 'review', [track], NOW);
    expect(countsOf(r.progress).review).toBe(2);
    const s = applySession(r.progress, [ok('t/a/00000004')], 'practice', [track], NOW);
    expect(countsOf(s.progress).review).toBe(2);
  });

  it('los errores encontrados se suman en niveles y sesiones', () => {
    const r = applyOutcome(emptyProgress(), outcome({ bugs: 2 }), [track], NOW);
    expect(countsOf(r.progress).bugs).toBe(2);
    const s = applySession(r.progress, [ok('t/a/00000001')], 'practice', [track], NOW, false, { bugs: 1 });
    expect(countsOf(s.progress).bugs).toBe(3);
  });

  it('sin nada que sumar, el progreso no lleva «counts» y countsOf da ceros', () => {
    const r = applyOutcome(emptyProgress(), outcome(), [track], NOW);
    expect(r.progress.counts).toBeUndefined();
    expect(countsOf(r.progress)).toEqual({ review: 0, bugs: 0 });
  });

  it('al fusionar, cada contador queda con el mayor', () => {
    expect(countsOf(mergeProgress(withCounts(5, 1), withCounts(2, 4)))).toEqual({ review: 5, bugs: 4 });
  });
});

describe('logros de los retos de las mascotas', () => {
  const VIM_WORLD_1_SIZE = 4;
  const lv = (n: number, prefix: string) => Array.from({ length: n }, (_, i) => ({ id: `${prefix}${i + 1}`, title: `${prefix}${i + 1}` }));
  const TRACKS: TrackLike[] = [
    { id: 'vim', worlds: [{ levels: lv(VIM_WORLD_1_SIZE, 'v') }, { levels: lv(8, 'w') }] },
    { id: 'mecanografia', worlds: [{ levels: lv(6, 'm') }] },
  ];
  const record = (skipped = false) => ({ stars: 3, completions: 1, firstAt: 'x', lastAt: 'x', ...(skipped ? { skipped: true } : {}) });
  const allIds = (trackId: string) => TRACKS.find((t) => t.id === trackId)!.worlds.flatMap((w) => w.levels.map((l) => l.id));
  /** `n` niveles jugados de la pista y `skipped` más saltados con la prueba. */
  function playedLevels(trackId: string, n: number, opts: { skipped?: number } = {}): Progress {
    const ids = allIds(trackId);
    const levels: Progress['levels'] = {};
    ids.slice(0, n).forEach((id) => (levels[levelKey(trackId, id)] = record()));
    ids.slice(n, n + (opts.skipped ?? 0)).forEach((id) => (levels[levelKey(trackId, id)] = record(true)));
    return { ...emptyProgress(), levels };
  }
  function solvedPuzzles(kind: string, n: number): Progress {
    const puzzles: NonNullable<Progress['puzzles']> = {};
    for (let i = 0; i < n; i++) puzzles[`${kind}/p${i}`] = { stars: 1, at: 'x' };
    return { ...emptyProgress(), puzzles };
  }
  const withCounts = (review: number, bugs: number): Progress => ({ ...emptyProgress(), counts: { review, bugs } });
  const perfect = (n: number): Progress => ({ ...emptyProgress(), stats: { ...emptyProgress().stats, perfectLevels: n } });
  /** El mismo progreso con una unidad menos de lo que pide el logro. */
  function oneLess(id: string, p: Progress): Progress {
    if (id === 'michi') return playedLevels('vim', 9);
    if (id === 'tilde') return playedLevels('mecanografia', 4);
    if (id === 'termi') return solvedPuzzles('tuberias', 2);
    if (id === 'patito') return withCounts(19, 0);
    if (id === 'bichi') return withCounts(0, 14);
    return p;
  }
  const byId = (id: string) => ACHIEVEMENTS.find((x) => x.id === id)!;

  it.each([
    ['michi', playedLevels('vim', 10)],
    ['tilde', playedLevels('mecanografia', 5)],
    ['termi', solvedPuzzles('tuberias', 3)],
    ['patito', withCounts(20, 0)],
    ['bichi', withCounts(0, 15)],
  ] as [string, Progress][])('%s se gana en el umbral y no antes', (id, p) => {
    const a = byId(id);
    expect(a.check(p, TRACKS)).toBe(true);
    const g = a.goal!(p, TRACKS);
    expect(g.current).toBeGreaterThanOrEqual(g.target);
    expect(a.check(oneLess(id, p), TRACKS)).toBe(false);
    expect(a.goal!(oneLess(id, p), TRACKS).current).toBeLessThan(g.target);
  });

  it('un nivel saltado con la prueba no cuenta para «Gato en el teclado»', () => {
    expect(byId('michi').check(playedLevels('vim', 9, { skipped: 1 }), TRACKS)).toBe(false);
  });

  it('los puzzles de otro tipo no cuentan para «Fontanero»', () => {
    expect(byId('termi').check(solvedPuzzles('regex', 3), TRACKS)).toBe(false);
  });

  it('el avance de Perfeccionista y Explorador', () => {
    expect(byId('perfeccionista').goal!(perfect(4), TRACKS)).toEqual({ current: 4, target: 10 });
    expect(byId('mundo').goal!(playedLevels('vim', 2), TRACKS)).toEqual({ current: 2, target: VIM_WORLD_1_SIZE });
  });

  it('el avance de Explorador sigue al mundo más avanzado, y sin nada jugado arranca en cero', () => {
    expect(byId('mundo').goal!(playedLevels('vim', 4), TRACKS)).toEqual({ current: 4, target: 4 });
    expect(byId('mundo').goal!(emptyProgress(), TRACKS).current).toBe(0);
  });

  it('el avance que muestra la vitrina y lo que abre son lo mismo: llegar al objetivo es cumplirlo', () => {
    // Si el umbral de `check` y el de `goal` se separan, la vitrina muestra «10 de 10» con candado (o abre «9 de 10»).
    const samples = [
      emptyProgress(),
      ...[3, 4, 9, 10].map((n) => playedLevels('vim', n)),
      ...[4, 5].map((n) => playedLevels('mecanografia', n)),
      ...[2, 3].map((n) => solvedPuzzles('tuberias', n)),
      withCounts(19, 14),
      withCounts(20, 15),
      perfect(9),
      perfect(10),
    ];
    for (const a of ACHIEVEMENTS.filter((x) => x.goal)) {
      for (const p of samples) {
        const g = a.goal!(p, TRACKS);
        expect(a.check(p, TRACKS), `${a.id}: ${g.current} de ${g.target}`).toBe(g.current >= g.target);
      }
    }
  });

  it('lo que el progreso ya cumple se anota solo, con la fecha de hoy, y lo ya anotado conserva la suya', () => {
    const NOW = new Date('2026-12-01T10:00:00.000Z');
    // De antes de los logros nuevos: diez niveles de Vim jugados (el primer mundo entero), «Primer paso» ya anotado.
    const before = { ...playedLevels('vim', 10), achievements: { 'primer-paso': '2026-11-01T10:00:00.000Z' } };
    const after = catchUpAchievements(before, TRACKS, NOW);
    expect(after.achievements).toEqual({ 'primer-paso': '2026-11-01T10:00:00.000Z', mundo: NOW.toISOString(), michi: NOW.toISOString() });
    expect(before.achievements).toEqual({ 'primer-paso': '2026-11-01T10:00:00.000Z' });
    // Sin nada que anotar, el mismo progreso: no hay cambio que guardar ni que subir.
    expect(catchUpAchievements(after, TRACKS, NOW)).toBe(after);
  });
});

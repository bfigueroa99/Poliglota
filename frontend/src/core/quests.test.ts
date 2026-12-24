import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { applyLegendary, applyOutcome, applySession, canGoLegendary, emptyProgress, mergeProgress, type LevelOutcome, type Progress } from './game';
import { addToHistory, lastWeek, mergeFrozenDays, mergeHistory, mergeOffStreakDays, monthCalendar, HISTORY_DAYS } from './history';
import { addDays } from './review';
import {
  advanceQuests,
  BOOST_SESSIONS,
  boostsLeft,
  generateQuests,
  MAX_BOOSTS,
  MONTHLY_TARGET,
  NO_ACTIVITY,
  QUEST_XP,
  questsFor,
  questText,
  sessionSeconds,
  type QuestState,
} from './quests';
import { SESSION_SIZE } from './rounds';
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
      { id: 'b', title: 'B', lesson: '', exercises: [ex] },
      { id: 'c', title: 'C', lesson: '', exercises: [ex] },
    ] },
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

const at = (s: string) => new Date(`${s}T12:00:00`);

/** Un estado de misiones a mano, para probar el avance sin depender del sorteo del día. */
const fixed = (day: string): QuestState => ({
  day,
  list: [
    { metric: 'xp', target: 30 },
    { metric: 'levels', target: 2 },
    { metric: 'combo', target: 8 },
  ],
  counts: {},
  done: [],
});

describe('misiones del día', () => {
  it('son tres, siempre una de XP, y el mismo día da las mismas en cualquier dispositivo', () => {
    const a = generateQuests('2026-11-30', true);
    expect(a).toHaveLength(3);
    expect(a[0].metric).toBe('xp');
    expect(new Set(a.map((q) => q.metric)).size).toBe(3);
    expect(generateQuests('2026-11-30', true)).toEqual(a);
    // A lo largo de un mes, cambian de un día a otro.
    const days = Array.from({ length: 30 }, (_, i) => JSON.stringify(generateQuests(`2026-11-${String(i + 1).padStart(2, '0')}`, true)));
    expect(new Set(days).size).toBeGreaterThan(10);
  });

  it('sin niveles terminados no piden practicar (no habría qué)', () => {
    for (let d = 1; d <= 28; d++) {
      const day = `2026-02-${String(d).padStart(2, '0')}`;
      expect(generateQuests(day, false).map((q) => q.metric)).not.toContain('practice');
    }
  });

  it('la de aciertos seguidos se puede cumplir cualquier día con una práctica sin errores', () => {
    const results = Array.from({ length: SESSION_SIZE }, (_, i) => ({ key: `t/a/${String(i).padStart(8, '0')}`, correct: true, trackId: 't' }));
    const seen = new Set<number>();
    for (let i = 0; i < 365; i++) {
      const day = addDays('2027-01-01', i);
      const combo = generateQuests(day, true).find((q) => q.metric === 'combo');
      if (!combo) continue;
      seen.add(combo.target);
      const p: Progress = { ...emptyProgress(), quests: { day, list: [combo], counts: {}, done: [] } };
      const res = applySession(p, results, 'practice', [track], at(day), false, { combo: SESSION_SIZE });
      expect([day, combo.target, res.questsCompleted]).toEqual([day, combo.target, [combo]]);
    }
    expect(seen.size).toBe(3);
  });

  it('las de hoy se guardan; las de ayer se reemplazan', () => {
    const p: Progress = { ...emptyProgress(), quests: { ...fixed('2026-11-29'), done: ['xp'] } };
    const today = questsFor(p, '2026-11-30');
    expect(today.day).toBe('2026-11-30');
    expect(today.done).toEqual([]);
    expect(questsFor({ ...p, quests: fixed('2026-11-30') }, '2026-11-30')).toEqual(fixed('2026-11-30'));
  });

  it('avanzan con cada sesión, la seguidilla toma la mejor y cada misión se cumple una sola vez', () => {
    let s = fixed('2026-11-30');
    let r = advanceQuests(s, { ...NO_ACTIVITY, xp: 20, levels: 1, combo: 6 });
    expect(r.completed).toEqual([]);
    s = r.state;
    r = advanceQuests(s, { ...NO_ACTIVITY, xp: 20, levels: 1, combo: 4 });
    expect(r.completed.map((q) => q.metric)).toEqual(['xp', 'levels']);
    expect(r.state.counts).toMatchObject({ xp: 40, levels: 2, combo: 6 });
    r = advanceQuests(r.state, { ...NO_ACTIVITY, xp: 50, combo: 9 });
    expect(r.completed.map((q) => q.metric)).toEqual(['combo']);
    expect(r.state.done).toEqual(['xp', 'levels', 'combo']);
  });

  it('se leen en castellano, con su meta', () => {
    expect(questText({ metric: 'levels', target: 1 })).toBe('Termina un nivel');
    expect(questText({ metric: 'perfect', target: 2 })).toBe('Termina 2 niveles con 3 estrellas');
    expect(questText({ metric: 'time', target: 600 })).toBe('Aprende durante 10 minutos');
  });

  it('el tiempo de una sesión tiene tope: dos minutos por ejercicio', () => {
    expect(sessionSeconds(0, 90_000, 5)).toBe(90);
    expect(sessionSeconds(0, 3_600_000, 5)).toBe(600);
  });
});

describe('misiones al cerrar una partida', () => {
  it('cada misión cumplida da XP, que suma al día y al historial', () => {
    const p: Progress = { ...emptyProgress(), quests: fixed('2026-11-30') };
    const r = applyOutcome(p, outcome(), [track], at('2026-11-30'));
    expect(r.questsCompleted.map((q) => q.metric)).toEqual(['xp']);
    expect(r.questXp).toBe(QUEST_XP);
    expect(r.progress.xp).toBe(r.xp + QUEST_XP);
    expect(r.progress.daily.xp).toBe(r.xp + QUEST_XP);
    expect(r.progress.history).toEqual({ '2026-11-30': r.xp + QUEST_XP });
    expect(r.progress.monthly).toEqual({ '2026-11': { quests: 1 } });
    expect(r.newAchievements.map((a) => a.id)).toContain('mision');
  });

  it('repetir un nivel ya dominado hoy no cuenta como nivel (no da XP)', () => {
    let p: Progress = { ...emptyProgress(), quests: fixed('2026-11-30') };
    // Dos rondas limpias: cada una subió el dominio, así que las dos cuentan.
    p = applyOutcome(p, outcome(), [track], at('2026-11-30')).progress;
    p = applyOutcome(p, outcome(), [track], at('2026-11-30')).progress;
    const r = applyOutcome(p, outcome(), [track], at('2026-11-30'));
    expect(r.xp).toBe(0);
    expect(r.progress.quests?.counts.levels).toBe(2);
  });

  it('las tres cumplidas dan XP doble en las 3 partidas siguientes que den XP, sin reloj', () => {
    const now = at('2026-11-30');
    const p: Progress = { ...emptyProgress(), quests: { ...fixed('2026-11-30'), counts: { xp: 25, levels: 1, combo: 7 } } };
    const r = applyOutcome(p, outcome({ maxCombo: 8 }), [track], now);
    expect(r.boostEarned).toBe(true);
    // La partida que las cumplió no sale doble: el premio es para las que vienen.
    expect(r.boosted).toBe(false);
    expect(r.newAchievements.map((a) => a.id)).toContain('dia-redondo');
    expect(boostsLeft(r.progress)).toBe(BOOST_SESSIONS);

    // Al otro día sigue ahí: no hay apuro.
    const later = at('2026-12-01');
    const plain = applyOutcome({ ...emptyProgress(), quests: r.progress.quests }, outcome({ levelId: 'b' }), [track], later);
    const doubled = applyOutcome(r.progress, outcome({ levelId: 'b' }), [track], later);
    expect(doubled.boosted).toBe(true);
    expect(doubled.xp).toBe(plain.xp * 2);
    expect(boostsLeft(doubled.progress)).toBe(BOOST_SESSIONS - 1);

    // Una partida que no da XP (repetir lo de hoy, ya dominado) no la gasta.
    const b = doubled.progress.levels['t/b'];
    const dominated: Progress = { ...doubled.progress, levels: { ...doubled.progress.levels, 't/b': { ...b, mastery: 3 } } };
    const repeat = applyOutcome(dominated, outcome({ levelId: 'b' }), [track], later);
    expect(repeat.xp).toBe(0);
    expect(repeat.boosted).toBe(false);
    expect(boostsLeft(repeat.progress)).toBe(BOOST_SESSIONS - 1);
  });

  describe(`la XP doble guardada llega a lo más a ${MAX_BOOSTS} partidas`, () => {
    // El servidor rechaza entero el progreso con más (`MAX_BOOSTS` en progress/validation.py): sin tope, quien
    // cumplía las misiones con partidas sin XP (repasos de puzzles, tiempo) juntaba 31 y nada más se guardaba.
    it('es el mismo tope del servidor', () => {
      const source = readFileSync(join(process.cwd(), '..', 'backend', 'progress', 'validation.py'), 'utf8');
      expect(Number(/^MAX_BOOSTS = (\d+)$/m.exec(source)?.[1])).toBe(MAX_BOOSTS);
    });

    it('ganar más con el tope lleno no lo pasa', () => {
      const now = at('2026-11-30');
      for (const boosts of [MAX_BOOSTS, MAX_BOOSTS - 1]) {
        const p: Progress = { ...emptyProgress(), boosts, quests: { ...fixed('2026-11-30'), counts: { xp: 25, levels: 1, combo: 7 } } };
        const r = applyOutcome(p, outcome({ maxCombo: 8 }), [track], now);
        expect(r.boostEarned, String(boosts)).toBe(true);
        expect(r.boosted, String(boosts)).toBe(true);
        expect(r.progress.boosts, String(boosts)).toBe(MAX_BOOSTS);
      }
    });

    it('un progreso guardado que ya se pasó se lee con el tope, y uno que no es un número se descarta', () => {
      const saved = (boosts: unknown) => parseProgress(JSON.stringify({ ...emptyProgress(), boosts }));
      expect(saved(MAX_BOOSTS + 7)?.boosts).toBe(MAX_BOOSTS);
      expect(saved(4)?.boosts).toBe(4);
      expect(saved(-2)?.boosts).toBe(0);
      expect(saved('tres')).not.toHaveProperty('boosts');
      expect(saved(2.5)).not.toHaveProperty('boosts');
    });

    it('al fusionar, tampoco', () => {
      expect(mergeProgress({ ...emptyProgress(), boosts: MAX_BOOSTS + 3 }, { ...emptyProgress(), boosts: 2 }).boosts).toBe(MAX_BOOSTS);
    });
  });

  it(`con ${MONTHLY_TARGET} misiones en el mes se gana la insignia, una sola vez`, () => {
    const p: Progress = { ...emptyProgress(), quests: fixed('2026-11-30'), monthly: { '2026-11': { quests: MONTHLY_TARGET - 1 } } };
    const r = applyOutcome(p, outcome(), [track], at('2026-11-30'));
    expect(r.monthlyBadge).toBe('2026-11');
    expect(r.progress.monthly?.['2026-11'].badge).toBeTruthy();
    expect(r.newAchievements.map((a) => a.id)).toContain('insignia');
    const again = applyOutcome(r.progress, outcome({ levelId: 'b', maxCombo: 9 }), [track], at('2026-11-30'));
    expect(again.monthlyBadge).toBeNull();
  });

  it('el repaso y la práctica cuentan para la misión de practicar', () => {
    const p: Progress = { ...emptyProgress(), quests: { day: '2026-11-30', list: [{ metric: 'practice', target: 3 }], counts: {}, done: [] } };
    const results = [1, 2, 3].map((i) => ({ key: `t/a/0000000${i}`, correct: true, trackId: 't' }));
    const r = applySession(p, results, 'practice', [track], at('2026-11-30'), false, { combo: 3, seconds: 40 });
    expect(r.questsCompleted.map((q) => q.metric)).toEqual(['practice']);
    expect(r.progress.quests?.counts).toMatchObject({ practice: 3, right: 3, combo: 3, time: 40 });
  });
});

describe('hitos de racha', () => {
  it('cien días y un año seguidos dan su logro', () => {
    const streak = (best: number): Progress => ({ ...emptyProgress(), streak: { count: best - 1, best: best - 1, lastDay: '2026-11-29' } });
    const ids = (best: number) => applyOutcome(streak(best), outcome(), [track], at('2026-11-30')).newAchievements.map((a) => a.id);
    expect(ids(100)).toContain('racha-100');
    expect(ids(99)).not.toContain('racha-100');
    expect(ids(365)).toContain('racha-365');
  });
});

describe('historial', () => {
  it('guarda la XP de cada día y olvida lo de hace más de HISTORY_DAYS días', () => {
    let h = addToHistory(undefined, '2025-10-01', 50);
    h = addToHistory(h, '2026-11-30', 20);
    h = addToHistory(h, '2026-11-30', 5);
    expect(h).toEqual({ '2026-11-30': 25 });
    expect(HISTORY_DAYS).toBe(400);
  });

  it('al fusionar dos dispositivos de épocas distintas, queda un solo historial (el servidor no acepta más de 440 días)', () => {
    const year = (end: string) => Object.fromEntries(Array.from({ length: HISTORY_DAYS }, (_, i) => [addDays(end, -i), 1]));
    const merged = mergeHistory(year('2025-12-31'), year('2026-11-30'));
    expect(Object.keys(merged)).toHaveLength(HISTORY_DAYS);
    expect(Object.keys(merged).sort()[0]).toBe(addDays('2026-11-30', -(HISTORY_DAYS - 1)));
    expect(mergeFrozenDays(['2025-01-02', '2026-11-20'], ['2026-11-01'])).toEqual(['2026-11-01', '2026-11-20']);
  });

  it('la semana va del más viejo a hoy, con cero en los días sin jugar', () => {
    const week = lastWeek({ '2026-11-30': 40, '2026-11-25': 10 }, '2026-11-30');
    expect(week.map((d) => d.xp)).toEqual([0, 10, 0, 0, 0, 0, 40]);
    expect(week[0].day).toBe('2026-11-24');
  });

  it('el calendario marca días jugados, cubiertos por un protector y perdidos', () => {
    const weeks = monthCalendar({ '2026-11-02': 30, '2026-11-04': 10 }, ['2026-11-03'], '2026-11', '2026-11-06');
    // Noviembre de 2026 empieza en domingo: seis huecos antes.
    expect(weeks[0].slice(0, 6)).toEqual([null, null, null, null, null, null]);
    const cells = weeks.flat().filter((c) => c !== null);
    const state = (d: number) => cells[d - 1]!.state;
    expect([state(1), state(2), state(3), state(4), state(5), state(6), state(7)]).toEqual(['none', 'played', 'frozen', 'played', 'missed', 'none', 'future']);
    expect(weeks.every((w) => w.length === 7)).toBe(true);
  });

  it('el calendario marca aparte los días que se recuperaron jugando', () => {
    const weeks = monthCalendar({ '2026-11-02': 30, '2026-11-06': 10 }, ['2026-11-03'], '2026-11', '2026-11-07', ['2026-11-04', '2026-11-05']);
    const cells = weeks.flat().filter((c) => c !== null);
    expect([2, 3, 4, 5, 6].map((d) => cells[d - 1]!.state)).toEqual(['played', 'frozen', 'repaired', 'repaired', 'played']);
  });

  it('el calendario no marca como jugado un día que dio XP pero no sumó a la racha', () => {
    // El 3 dio XP (repetir un nivel de otro día) pero no sumó a la racha: se marca aparte.
    const weeks = monthCalendar({ '2026-11-02': 30, '2026-11-03': 20, '2026-11-04': 10 }, [], '2026-11', '2026-11-06', [], ['2026-11-03']);
    const cells = weeks.flat().filter((c) => c !== null);
    expect([2, 3, 4].map((d) => cells[d - 1]!.state)).toEqual(['played', 'offstreak', 'played']);
    // La XP de ese día sigue ahí (la de la semana la cuenta).
    expect(cells[2]!.xp).toBe(20);
    // Si lo cubrió un protector, se ve cubierto, como cualquier día sin racha.
    const frozen = monthCalendar({ '2026-11-02': 30, '2026-11-03': 20, '2026-11-04': 10 }, ['2026-11-03'], '2026-11', '2026-11-06', [], ['2026-11-03']);
    expect(frozen.flat().filter((c) => c !== null)[2]!.state).toBe('frozen');
  });

  it('un día que da XP sin sumar a la racha queda anotado, y deja de estarlo si después suma', () => {
    // Se juega el nivel el 1 hasta que repetirlo ya no mejora nada (el dominio al tope).
    let p = emptyProgress();
    for (let i = 0; i < 10; i++) p = applyOutcome(p, outcome(), [track], at('2026-11-01')).progress;
    expect(p.offStreakDays).toBeUndefined();
    // El 2, repetirlo da la mitad de la XP pero no suma a la racha.
    const replay = applyOutcome(p, outcome(), [track], at('2026-11-02'));
    expect(replay.xp).toBeGreaterThan(0);
    expect(replay.streakExtended).toBe(false);
    expect(replay.progress.history?.['2026-11-02']).toBe(replay.xp + replay.questXp);
    expect(replay.progress.offStreakDays).toEqual(['2026-11-02']);
    // El resultado lo dice: la partida dio XP y hoy todavía no suma a la racha.
    expect(replay.offStreak).toBe(true);
    const cell = (q: Progress) =>
      monthCalendar(q.history, q.frozenDays, '2026-11', '2026-11-03', q.repairedDays, q.offStreakDays).flat().find((c) => c?.day === '2026-11-02')!;
    expect(cell(replay.progress).state).toBe('offstreak');
    // El mismo día, un nivel nuevo sí suma: el día pasa a ser de la racha.
    const fresh = applyOutcome(replay.progress, outcome({ levelId: 'b' }), [track], at('2026-11-02'));
    expect(fresh.streakExtended).toBe(true);
    expect(fresh.progress.offStreakDays).toEqual([]);
    expect(fresh.offStreak).toBe(false);
    expect(cell(fresh.progress).state).toBe('played');
    // Un último día posterior a hoy (otro dispositivo, en un huso más adelantado) ya cuenta hoy: no se anota.
    const ahead = applyOutcome({ ...p, streak: { ...p.streak, lastDay: '2026-11-03' } }, outcome(), [track], at('2026-11-02'));
    expect(ahead.xp).toBeGreaterThan(0);
    expect(ahead.progress.offStreakDays).toBeUndefined();
    expect(ahead.offStreak).toBe(false);
    // Y repetir después, ese mismo día, no lo vuelve a sacar de la racha.
    const again = applyOutcome(fresh.progress, outcome(), [track], at('2026-11-02'));
    expect(again.progress.offStreakDays).toEqual([]);
    // Hoy ya sumó: repetir no avisa nada.
    expect(again.offStreak).toBe(false);
  });

  it('al fusionar dos dispositivos, un día queda fuera de la racha solo si ninguno lo sumó', () => {
    const a: Progress = { ...emptyProgress(), history: { '2026-11-02': 20, '2026-11-03': 10 }, offStreakDays: ['2026-11-02', '2026-11-03'] };
    // El otro dispositivo sumó a la racha el 3 y no jugó el 2.
    const b: Progress = { ...emptyProgress(), history: { '2026-11-03': 30 } };
    expect(mergeOffStreakDays(a, b)).toEqual(['2026-11-02']);
    expect(mergeProgress(a, b).offStreakDays).toEqual(['2026-11-02']);
    expect(mergeProgress(b, a).offStreakDays).toEqual(['2026-11-02']);
    // Si los dos lo dieron fuera de la racha, sigue fuera.
    expect(mergeOffStreakDays(a, { ...b, offStreakDays: ['2026-11-03'] })).toEqual(['2026-11-02', '2026-11-03']);
    // Sin ninguna lista, no aparece.
    expect(mergeProgress(b, b).offStreakDays).toBeUndefined();
  });

  it('un protector deja anotados los días que cubrió', () => {
    let p = applyOutcome(emptyProgress(), outcome(), [track], at('2026-11-01')).progress;
    p = { ...p, freezes: 1 };
    const r = applyOutcome(p, outcome({ levelId: 'b' }), [track], at('2026-11-03'));
    expect(r.usedFreezes).toBe(1);
    expect(r.progress.frozenDays).toEqual(['2026-11-02']);
  });
});

describe('modo legendario', () => {
  const won = (p: Progress) => applyOutcome(p, outcome(), [track], at('2026-11-29')).progress;

  it('se abre con las 3 estrellas de un nivel jugado, no saltado', () => {
    const p = won(emptyProgress());
    expect(canGoLegendary(p, 't', 'a')).toBe(true);
    expect(canGoLegendary(applyOutcome(emptyProgress(), outcome({ mistakes: 1 }), [track], at('2026-11-29')).progress, 't', 'a')).toBe(false);
    const skipped: Progress = { ...emptyProgress(), levels: { 't/a': { stars: 3, completions: 1, firstAt: '', lastAt: '', skipped: true } } };
    expect(canGoLegendary(skipped, 't', 'a')).toBe(false);
  });

  it('sin errores y dentro del par, marca el nivel y da XP extra la primera vez', () => {
    const p = won(emptyProgress());
    const r = applyLegendary(p, outcome(), [track], at('2026-11-30'));
    expect(r.passed).toBe(true);
    expect(r.progress.levels['t/a']).toMatchObject({ legendary: true, stars: 3, completions: 2 });
    expect(r.xp).toBe(50 + 15 + 6 + 20);
    expect(r.streakExtended).toBe(true);
    expect(r.newAchievements.map((a) => a.id)).toContain('leyenda');
    // La segunda vez, como repetir un nivel: la mitad.
    const again = applyLegendary(r.progress, outcome(), [track], at('2026-12-01'));
    expect(again.xp).toBe(Math.ceil((50 + 15 + 6) / 2));
    expect(again.streakExtended).toBe(false);
  });

  it('pasarse del par no lo supera y no cambia el progreso', () => {
    const p = won(emptyProgress());
    const r = applyLegendary(p, outcome({ overPar: 1 }), [track], at('2026-11-30'));
    expect(r.passed).toBe(false);
    expect(r.progress.levels).toEqual(p.levels);
    expect(r.progress.xp).toBe(p.xp);
  });

  it('jugar de nuevo el nivel normal no le quita lo legendario', () => {
    const p = applyLegendary(won(emptyProgress()), outcome(), [track], at('2026-11-30')).progress;
    const r = applyOutcome(p, outcome({ mistakes: 2 }), [track], at('2026-12-01'));
    expect(r.progress.levels['t/a'].legendary).toBe(true);
  });
});

describe('fusionar lo nuevo entre dispositivos', () => {
  it('suma lo de cada lado: misiones del día, meses, historial, días con protector, XP doble y legendarios', () => {
    const a: Progress = {
      ...emptyProgress(),
      levels: { 't/a': { stars: 3, completions: 2, firstAt: '1', lastAt: '2', legendary: true } },
      quests: { ...fixed('2026-11-30'), counts: { xp: 40, levels: 1 }, done: ['xp'] },
      monthly: { '2026-11': { quests: 5 } },
      history: { '2026-11-29': 10, '2026-11-30': 40 },
      frozenDays: ['2026-11-20'],
      boosts: 2,
    };
    const b: Progress = {
      ...emptyProgress(),
      levels: { 't/a': { stars: 3, completions: 1, firstAt: '1', lastAt: '1' } },
      quests: { ...fixed('2026-11-30'), counts: { xp: 10, levels: 2 }, done: ['levels'] },
      monthly: { '2026-11': { quests: 7, badge: 'x' }, '2026-10': { quests: 2 } },
      history: { '2026-11-30': 60 },
      frozenDays: ['2026-11-10'],
    };
    const m = mergeProgress(a, b);
    expect(m.levels['t/a'].legendary).toBe(true);
    expect(m.quests).toMatchObject({ counts: { xp: 40, levels: 2 }, done: ['xp', 'levels'] });
    expect(m.monthly).toEqual({ '2026-11': { quests: 7, badge: 'x' }, '2026-10': { quests: 2 } });
    expect(m.history).toEqual({ '2026-11-29': 10, '2026-11-30': 60 });
    expect(m.frozenDays).toEqual(['2026-11-10', '2026-11-20']);
    expect(m.boosts).toBe(2);
    // Las misiones de otro día no se mezclan: quedan las más nuevas.
    expect(mergeProgress({ ...a, quests: fixed('2026-11-29') }, b).quests?.day).toBe('2026-11-30');
  });
});

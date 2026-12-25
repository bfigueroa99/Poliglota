// Un progreso con todos sus campos puestos, cada uno con un valor que el servidor acepta (progress/validation.py).
// Lo usan las pruebas de ida y vuelta (exportar e importar, entrar a la cuenta): si un campo se pierde en el camino,
// la comparación entera falla y dice cuál.
//
// Va tipado como `Required<Progress>`: un campo nuevo del progreso no compila hasta que se agrega aquí, y con eso
// entra solo en esas pruebas (issue #166). `Required` cubre solo el primer nivel: un campo opcional anidado (como
// `MonthRecord.badge` o `WorkshopRecord.doneAt`) hay que ponerlo aquí a mano. El servidor valida la misma copia en JSON
// (backend/progress/tests/fixtures/progreso-completo.json; una prueba de storage.test.ts exige que sean iguales).
// Los logros son justo los que este progreso ya cumple: así la app no anota ninguno al cargarlo y la comparación es
// exacta.

import type { Progress } from '../core/game';

export function fullProgress(): Required<Progress> {
  return {
    version: 1,
    xp: 1234,
    levels: {
      'vim/modos': {
        stars: 3,
        completions: 4,
        firstAt: '2026-12-01T10:00:00.000Z',
        lastAt: '2026-12-20T10:00:00.000Z',
        legendary: true,
        mastery: 3,
        unlockedAt: '2026-12-02T10:00:00.000Z',
        playedAt: '2026-12-01T12:00:00.000Z',
      },
      'vim/hjkl': { stars: 1, completions: 1, firstAt: '2026-12-03T10:00:00.000Z', lastAt: '2026-12-03T10:00:00.000Z', skipped: true },
      'rust/hola-mundo': { stars: 2, completions: 1, firstAt: '2026-12-05T09:00:00.000Z', lastAt: '2026-12-05T09:00:00.000Z', mastery: 1 },
    },
    streak: { count: 5, best: 9, lastDay: '2026-12-20' },
    daily: { day: '2026-12-20', xp: 40 },
    dailyGoal: 100,
    achievements: {
      'primer-paso': '2026-12-01T10:00:00.000Z',
      impecable: '2026-12-01T10:00:00.000Z',
      bilingue: '2026-12-05T09:00:00.000Z',
      'racha-3': '2026-12-08T10:00:00.000Z',
      'racha-7': '2026-12-12T10:00:00.000Z',
      jefe: '2026-12-10T10:00:00.000Z',
      'xp-1000': '2026-12-15T10:00:00.000Z',
      leyenda: '2026-12-20T10:00:00.000Z',
      'primer-puzzle': '2026-12-06T10:00:00.000Z',
      mision: '2026-12-07T10:00:00.000Z',
      golfista: '2026-12-04T10:00:00.000Z',
      certificado: '2026-12-17T10:10:00.000Z',
      insignia: '2026-12-12T10:00:00.000Z',
      taller: '2026-12-11T11:00:00.000Z',
    },
    stats: { perfectLevels: 2, underPar: 1, correct: 57, bosses: 1 },
    lastTrack: 'vim',
    review: { 'vim/hjkl/0404d265': { box: 2, due: '2026-12-23', misses: 1 } },
    learned: { 'vim/modos/1a2b3c4d': '2026-12-19' },
    freezes: 1,
    streakGoal: { days: 7, reached: '2026-12-12' },
    streakRepair: { day: '2026-12-20', count: 4, lastDay: '2026-12-18', sessions: 1 },
    onboarded: true,
    challengeDay: '2026-12-19',
    codeDay: '2026-12-19',
    codeDays: ['2026-12-11', '2026-12-19'],
    quests: { day: '2026-12-20', list: [{ metric: 'xp', target: 30 }, { metric: 'levels', target: 2 }, { metric: 'right', target: 10 }], counts: { xp: 40, levels: 1 }, done: ['xp'] },
    monthly: { '2026-12': { quests: 3, badge: '2026-12-12T10:00:00.000Z' } },
    boosts: 1,
    counts: { review: 6, bugs: 2 },
    history: { '2026-12-18': 30, '2026-12-19': 25, '2026-12-20': 40 },
    frozenDays: ['2026-12-14'],
    repairedDays: ['2026-12-16'],
    offStreakDays: ['2026-12-19'],
    puzzles: { 'laberinto/primeros-pasos': { stars: 3, at: '2026-12-06T10:00:00.000Z' } },
    purchases: { lentes: { at: '2026-12-09T10:00:00.000Z', price: 40 } },
    look: { theme: 'atlas', mascot: 'peuco', medal: 'jefe', accessory: 'lentes', at: '2026-12-09T10:05:00.000Z' },
    workshops: { 'calculadora-de-combustible': { steps: 2, at: '2026-12-11T10:00:00.000Z', doneAt: '2026-12-11T11:00:00.000Z' } },
    exams: { vim: { best: 19, total: 20, lastDay: '2026-12-17', passedAt: '2026-12-17T10:00:00.000Z' } },
    certificates: { vim: { at: '2026-12-17T10:10:00.000Z', name: 'Ana Pérez' } },
    ability: { vim: { rating: 0.8, answers: 40 }, rust: { rating: -0.2, answers: 5 } },
    reading: { size: 'xlarge', motion: 'reduce', contrast: 'more', at: '2026-12-21T10:00:00.000Z' },
    goalsAt: { daily: '2026-12-20T10:00:00.000Z', streak: '2026-12-20T10:01:00.000Z' },
    keyboard: { layout: 'es', at: '2026-12-22T10:00:00.000Z' },
  };
}

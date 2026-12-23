import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ALL_PUZZLE_KEYS } from '../puzzles/catalog';
import { WORKSHOPS } from '../workshops';
import { SHOP_ITEMS, type ShopItemId } from './coins';
import { DEFAULT_LOOK } from './cosmetics';
import { EXAM_SIZE } from './exams';
import { ACHIEVEMENTS, MASTERY_MAX, MAX_FREEZES, emptyProgress, type Progress } from './game';
import { HISTORY_DAYS } from './history';
import { QUEST_METRICS } from './quests';
import { MAX_LEARNED, MAX_REVIEW_ITEMS, addDays, exerciseKey } from './review';
import type { Track } from './types';

// El progreso entero sube en un solo PUT, y el servidor rechaza un cuerpo de más de MAX_BODY_BYTES (413): el jugador
// deja de guardar en el servidor. Este test arma el progreso más grande que la app puede producir con el contenido
// de hoy y comprueba que cabe. Si falla al sumar contenido, hay que bajar MAX_REVIEW_ITEMS o MAX_LEARNED
// (core/review.ts) o subir MAX_BODY_BYTES (backend/progress/views.py), con su razón.
const BACKEND = resolve(__dirname, '../../../backend');
const SEEDS = join(BACKEND, 'content/seeds');
const order: string[] = JSON.parse(readFileSync(join(SEEDS, 'order.json'), 'utf8'));
const tracks: Track[] = order.map((id) => JSON.parse(readFileSync(join(SEEDS, `${id}.json`), 'utf8')));

/** `MAX_BODY_BYTES = 512 * 1024` en progress/views.py, evaluado. */
function maxBodyBytes(): number {
  const views = readFileSync(join(BACKEND, 'progress/views.py'), 'utf8');
  const expr = views.match(/^MAX_BODY_BYTES = ([\d_ *]+)$/m)?.[1];
  if (!expr) throw new Error('No encontré MAX_BODY_BYTES en progress/views.py');
  return expr.split('*').reduce((acc, n) => acc * Number(n.replaceAll('_', '').trim()), 1);
}

const DAY = '2026-12-07';
const ISO = '2026-12-07T23:59:59.999Z';
const BIG = 999_999;
const days = (n: number) => Array.from({ length: n }, (_, i) => addDays(DAY, -i));

/**
 * Lo más grande que deja la app: cada nivel y cada puzzle hecho, cada taller, examen y certificado, el último año
 * entero en el historial (jugado, protegido y recuperado), diez años de desafíos del mes, y el repaso y lo aprendido
 * llenos con las claves más largas del contenido.
 */
function biggestProgress(): Progress {
  const keys = tracks
    .flatMap((t) => t.worlds.flatMap((w) => w.levels.flatMap((l) => l.exercises.map((ex) => exerciseKey(t.id, l.id, ex)))))
    .sort((a, b) => b.length - a.length);
  const levels = tracks.flatMap((t) => t.worlds.flatMap((w) => w.levels.map((l) => `${t.id}/${l.id}`)));
  const months = Array.from({ length: 120 }, (_, i) => `${2026 - Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}`);
  return {
    ...emptyProgress(),
    xp: BIG,
    levels: Object.fromEntries(levels.map((k) => [k, { stars: 3, completions: BIG, firstAt: ISO, lastAt: ISO, legendary: true, mastery: MASTERY_MAX, unlockedAt: ISO, playedAt: ISO }])),
    streak: { count: BIG, best: BIG, lastDay: DAY },
    daily: { day: DAY, xp: BIG },
    achievements: Object.fromEntries(ACHIEVEMENTS.map((a) => [a.id, ISO])),
    stats: { perfectLevels: BIG, underPar: BIG, correct: BIG, bosses: BIG },
    lastTrack: order.reduce((a, b) => (b.length > a.length ? b : a)),
    review: Object.fromEntries(keys.slice(0, MAX_REVIEW_ITEMS).map((k) => [k, { box: 5, due: DAY, misses: BIG }])),
    learned: Object.fromEntries(keys.slice(0, MAX_LEARNED).map((k) => [k, DAY])),
    freezes: MAX_FREEZES,
    streakGoal: { days: 365, reached: DAY },
    streakRepair: { day: DAY, count: BIG, lastDay: DAY, sessions: BIG },
    onboarded: true,
    challengeDay: DAY,
    quests: {
      day: DAY,
      list: QUEST_METRICS.slice(0, 3).map((metric) => ({ metric, target: BIG })),
      counts: Object.fromEntries(QUEST_METRICS.map((m) => [m, BIG])),
      done: [...QUEST_METRICS],
    },
    monthly: Object.fromEntries(months.map((m) => [m, { quests: 93, badge: ISO }])),
    boosts: 30,
    counts: { review: BIG, bugs: BIG },
    history: Object.fromEntries(days(HISTORY_DAYS).map((d) => [d, BIG])),
    frozenDays: days(HISTORY_DAYS),
    repairedDays: days(HISTORY_DAYS),
    offStreakDays: days(HISTORY_DAYS),
    puzzles: Object.fromEntries(ALL_PUZZLE_KEYS.map((k) => [k, { stars: 3 as const, at: ISO }])),
    purchases: Object.fromEntries((Object.keys(SHOP_ITEMS) as ShopItemId[]).map((id) => [id, { at: ISO, price: BIG }])),
    look: { ...DEFAULT_LOOK, medal: ACHIEVEMENTS[0].id },
    workshops: Object.fromEntries(WORKSHOPS.map((w) => [w.id, { steps: 99, at: ISO, doneAt: ISO }])),
    exams: Object.fromEntries(order.map((id) => [id, { best: EXAM_SIZE, total: EXAM_SIZE, lastDay: DAY, passedAt: ISO }])),
    // Un nombre de 60 letras de dos bytes cada una (NAME_MAX en progress/validation.py).
    certificates: Object.fromEntries(order.map((id) => [id, { at: ISO, name: 'ñ'.repeat(60) }])),
    ability: Object.fromEntries(order.map((id) => [id, { rating: -1.2345678901234567, answers: BIG }])),
  };
}

describe('el tamaño del progreso', () => {
  it('el más grande que la app puede guardar cabe en una subida al servidor', () => {
    const body = JSON.stringify({ progress: biggestProgress() });
    const bytes = new TextEncoder().encode(body).length;
    const max = maxBodyBytes();
    expect(max).toBe(512 * 1024);
    expect(bytes, `${bytes} bytes de ${max}`).toBeLessThan(max);
  });
});

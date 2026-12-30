// El repaso espaciado: lo que costó (un error, pedir ayuda, ver la solución, pasarse del par) vuelve al día
// siguiente, con intervalos que crecen mientras se acierte (cajas de Leitner). Puro y con tests.

import { RENAMED_KEYS } from './renamedKeys';
import type { Exercise, Track } from './types';

export interface ReviewItem {
  /** De 1 a 5: cuántas veces seguidas se acertó, más uno. */
  box: number;
  /** Cuándo toca repasarlo, `AAAA-MM-DD`. */
  due: string;
  misses: number;
}

/** Días hasta el próximo repaso según la caja. Al acertar en la caja 5, sale del repaso: ya está aprendido. */
export const INTERVALS = [1, 3, 7, 21, 60];
export const MAX_BOX = INTERVALS.length;

/**
 * Lo que salió del repaso por aprendido, con el día: `pista/nivel/xxxxxxxx` → `AAAA-MM-DD`. Sin esto, al salir se
 * borraba y nada lo distinguía de «nunca estuvo»: fusionar con la copia vieja de otro dispositivo lo devolvía, para
 * hoy. `mergeReview` descarta el estado programado antes de ese día.
 */
export type Learned = Record<string, string>;
/**
 * Cuántos días se recuerda lo aprendido: el intervalo más largo. Solo una copia de un dispositivo que pasó más que eso
 * sin conexión puede devolverlo, y entonces vuelve como un repaso más.
 */
export const LEARNED_DAYS = INTERVALS[MAX_BOX - 1];

/** Junta lo aprendido de dos dispositivos: de cada ejercicio, el día más nuevo. */
export function mergeLearned(a: Learned = {}, b: Learned = {}): Learned {
  const out: Learned = { ...b };
  for (const [key, day] of Object.entries(a)) if (!out[key] || day > out[key]) out[key] = day;
  return out;
}

/**
 * Cuántos ejercicios guarda el repaso como mucho. Sin tope crecía con cada nivel (los errores y dos aciertos al azar)
 * hasta pasar el máximo del servidor (`MAX_REVIEW` en progress/validation.py) o el tamaño de una subida
 * (`MAX_BODY_BYTES` en progress/views.py), y entonces el servidor rechazaba el progreso entero. Con este tope, y el de
 * lo aprendido, el progreso más grande cabe (budget.test.ts). Era 2000 hasta que el cuarto mundo de Java (#436) dejó el
 * progreso más grande 226 bytes por encima de los 512 KB de entonces: cada nivel suma unos 220 bytes a `levels`. Con nueve pistas
 * más volvió a pasarse (532 KB), y esa vez subió el tope del servidor, a 640 KB, en vez de achicar el repaso.
 */
export const MAX_REVIEW_ITEMS = 1900;

/** El máximo de entradas de lo aprendido: el mismo del repaso, del que sale. */
export const MAX_LEARNED = MAX_REVIEW_ITEMS;

/** Lo aprendido dentro de MAX_LEARNED: si se pasa, quedan los más nuevos. Sin pasarse, el mismo objeto. */
export function capLearned(learned: Learned): Learned {
  const entries = Object.entries(learned);
  if (entries.length <= MAX_LEARNED) return learned;
  return Object.fromEntries(entries.sort(([ka, a], [kb, b]) => (a < b ? 1 : a > b ? -1 : ka < kb ? -1 : ka > kb ? 1 : 0)).slice(0, MAX_LEARNED));
}

/** Olvida lo aprendido hace más de LEARNED_DAYS y, si aun así pasa de MAX_LEARNED, lo más viejo. */
export function pruneLearned(learned: Learned, today: string): Learned {
  const since = addDays(today, -LEARNED_DAYS);
  return capLearned(Object.fromEntries(Object.entries(learned).filter(([, day]) => day >= since)));
}

/**
 * FNV-1a de 32 bits sobre las unidades UTF-16 del texto: corto, estable y sin dependencias. Con él se arman las
 * claves del repaso (ya guardadas en el progreso de cada jugador: no se cambia) y se elige el reto del día.
 */
export function fnv1a(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

/** El hash en 8 caracteres hexadecimales. */
function hash8(s: string): string {
  return fnv1a(s).toString(16).padStart(8, '0');
}

/** Lo que identifica a un ejercicio aunque se reordenen los del nivel: su tipo, su consigna y su material. */
function fingerprint(ex: Exercise): string {
  switch (ex.kind) {
    case 'choice':
      return [ex.prompt, ex.code ?? '', ...ex.options].join('\n');
    case 'input':
      return [ex.prompt, ex.code ?? ''].join('\n');
    case 'order':
      return [ex.prompt, ...ex.lines].join('\n');
    case 'bug':
    case 'fix':
      return [ex.prompt, ...ex.code].join('\n');
    case 'match':
      return [ex.prompt, ...ex.pairs.flat()].join('\n');
    case 'vim':
      return [ex.prompt, ex.start].join('\n');
    case 'typing':
      return [ex.prompt, ex.text].join('\n');
    case 'trap':
      return [ex.prompt, ex.code, ...ex.options].join('\n');
  }
}

/** `pista/nivel/xxxxxxxx`: la clave de un ejercicio en el repaso. */
export function exerciseKey(trackId: string, levelId: string, ex: Exercise): string {
  return `${trackId}/${levelId}/${hash8(`${ex.kind}\n${fingerprint(ex)}`)}`;
}

export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d + n));
  return date.toISOString().slice(0, 10);
}

/**
 * Qué queda cuando el repaso se llena: lo más frágil (la caja más baja) y, a igual caja, lo programado más tarde. Sale
 * primero lo casi aprendido y, de lo que costó, lo que lleva más tiempo sin repasarse. La clave desempata, para que
 * dos dispositivos suelten lo mismo.
 */
const keepFirst = ([ka, a]: [string, ReviewItem], [kb, b]: [string, ReviewItem]) =>
  a.box - b.box || (a.due > b.due ? -1 : a.due < b.due ? 1 : 0) || (ka < kb ? -1 : ka > kb ? 1 : 0);

/** El repaso dentro de MAX_REVIEW_ITEMS (ver `keepFirst`). Sin pasarse, el mismo objeto. */
export function capReview(review: Record<string, ReviewItem>): Record<string, ReviewItem> {
  const entries = Object.entries(review);
  if (entries.length <= MAX_REVIEW_ITEMS) return review;
  return Object.fromEntries(entries.sort(keepFirst).slice(0, MAX_REVIEW_ITEMS));
}

/** Algo costó: entra (o vuelve) a la caja 1, para mañana. */
export function markMissed(review: Record<string, ReviewItem>, key: string, today: string): Record<string, ReviewItem> {
  const prev = review[key];
  return capReview({ ...review, [key]: { box: 1, due: addDays(today, INTERVALS[0]), misses: (prev?.misses ?? 0) + 1 } });
}

/** Un acierto sin ayuda que conviene recordar más adelante: entra en la caja 2 si no estaba. */
export function markLearned(review: Record<string, ReviewItem>, key: string, today: string): Record<string, ReviewItem> {
  if (review[key]) return review;
  return capReview({ ...review, [key]: { box: 2, due: addDays(today, INTERVALS[1]), misses: 0 } });
}

/** El resultado de repasar un ejercicio: acertado sube de caja (o sale del repaso), errado vuelve a la 1. */
export function scheduleReview(review: Record<string, ReviewItem>, key: string, correct: boolean, today: string): Record<string, ReviewItem> {
  const prev = review[key];
  if (!correct) return markMissed(review, key, today);
  if (!prev) return review;
  if (prev.box >= MAX_BOX) {
    const rest = { ...review };
    delete rest[key];
    return rest;
  }
  const box = prev.box + 1;
  return { ...review, [key]: { ...prev, box, due: addDays(today, INTERVALS[box - 1]) } };
}

export interface DueExercise {
  key: string;
  trackId: string;
  levelId: string;
  exercise: Exercise;
}

/** Los ejercicios del contenido que están en el repaso, por clave. Las claves sin ejercicio (el contenido cambió) no están. */
function reviewIndex(review: Record<string, ReviewItem>, tracks: Track[], trackId?: string): Map<string, DueExercise> {
  const byKey = new Map<string, DueExercise>();
  for (const t of tracks) {
    if (trackId && t.id !== trackId) continue;
    for (const w of t.worlds) {
      for (const l of w.levels) {
        for (const ex of l.exercises) {
          const key = exerciseKey(t.id, l.id, ex);
          if (key in review) byKey.set(key, { key, trackId: t.id, levelId: l.id, exercise: ex });
        }
      }
    }
  }
  return byKey;
}

/** Primero la fecha más cercana y, a igual fecha, la caja más baja (lo más frágil). */
const byDueThenBox = ([, a]: [string, ReviewItem], [, b]: [string, ReviewItem]) => (a.due === b.due ? a.box - b.box : a.due < b.due ? -1 : 1);

/**
 * Lo que toca repasar hoy: primero lo más atrasado y lo de cajas más bajas. Se ignoran las claves de
 * ejercicios que ya no existen (el contenido cambió).
 */
export function dueExercises(review: Record<string, ReviewItem> | undefined, tracks: Track[], today: string, trackId?: string): DueExercise[] {
  if (!review) return [];
  const byKey = reviewIndex(review, tracks, trackId);
  return Object.entries(review)
    .filter(([key, item]) => item.due <= today && byKey.has(key))
    .sort(byDueThenBox)
    .map(([key]) => byKey.get(key)!);
}

/** Cuántos ejercicios ofrece repasar por adelantado. */
export const AHEAD_SIZE = 10;

/**
 * Repasar por adelantado, para cuando el repaso de hoy está vacío: los `n` ejercicios que vencen antes (los de hoy o
 * atrasados no, que son del repaso normal), en el mismo orden que el repaso. Se juegan como práctica
 * (`applySession` con `'practice'`): acertar no los sube de caja, para no romper los intervalos; fallar los
 * devuelve a la caja 1.
 */
export function upcomingExercises(review: Record<string, ReviewItem> | undefined, tracks: Track[], today: string, n: number): DueExercise[] {
  if (!review || n <= 0) return [];
  const byKey = reviewIndex(review, tracks);
  return Object.entries(review)
    .filter(([key, item]) => item.due > today && byKey.has(key))
    .sort(byDueThenBox)
    .slice(0, n)
    .map(([key]) => byKey.get(key)!);
}

/**
 * El día en que se programó por última vez: su fecha menos el intervalo de su caja (así lo dejan `markMissed`,
 * `markLearned` y `scheduleReview`). Una fecha que no se entiende cuenta como la más vieja.
 */
function scheduledOn(item: ReviewItem): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(item.due)) return '';
  const parsed = new Date(`${item.due}T00:00:00Z`);
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== item.due) return '';
  const box = Math.min(MAX_BOX, Math.max(1, Math.round(item.box) || 1));
  return addDays(item.due, -INTERVALS[box - 1]);
}

/**
 * Une dos colas de repaso. De cada ejercicio queda el estado del repaso más reciente: si un dispositivo repasó sin
 * conexión, la copia vieja del otro no puede volver a ponerlo para hoy (la fecha más cercana) ni borrar un error
 * (la caja más alta). Si los dos lo programaron el mismo día, queda la caja más baja: lo que costó en uno vuelve
 * antes. De los errores queda el mayor conteo.
 */
/**
 * El repaso con las claves al día: lo que estaba bajo una clave vieja (un ejercicio reescrito, ver renamedKeys.ts)
 * pasa a la nueva. Si la nueva ya estaba, quedan juntos como al fusionar dos dispositivos. Sin claves viejas, el mismo
 * objeto.
 */
export function renameReviewKeys(review: Record<string, ReviewItem>, renames: Readonly<Record<string, string>> = RENAMED_KEYS): Record<string, ReviewItem> {
  const renamed = (key: string) => (Object.hasOwn(renames, key) ? renames[key] : undefined);
  if (!Object.keys(review).some(renamed)) return review;
  const kept: Record<string, ReviewItem> = {};
  const moved: Record<string, ReviewItem> = {};
  for (const [key, item] of Object.entries(review)) {
    const to = renamed(key);
    if (to === undefined) kept[key] = item;
    else moved[to] = to in moved ? mergeReview({ [to]: moved[to] }, { [to]: item })[to] : item;
  }
  return mergeReview(moved, kept);
}

/** Lo mismo para lo aprendido: la clave vieja pasa a la nueva, y si quedan dos, el día más nuevo. */
export function renameLearnedKeys(learned: Learned, renames: Readonly<Record<string, string>> = RENAMED_KEYS): Learned {
  if (!Object.keys(learned).some((key) => Object.hasOwn(renames, key))) return learned;
  const out: Learned = {};
  for (const [key, day] of Object.entries(learned)) {
    const to = Object.hasOwn(renames, key) ? renames[key] : key;
    if (!out[to] || day > out[to]) out[to] = day;
  }
  return out;
}

export function mergeReview(
  a: Record<string, ReviewItem> = {},
  b: Record<string, ReviewItem> = {},
  learned: Learned = {},
): Record<string, ReviewItem> {
  const out: Record<string, ReviewItem> = { ...b };
  for (const [key, ia] of Object.entries(a)) {
    const ib = out[key];
    if (!ib) {
      out[key] = ia;
      continue;
    }
    const sa = scheduledOn(ia);
    const sb = scheduledOn(ib);
    const pick = sa > sb ? ia : sb > sa ? ib : ia.box <= ib.box ? ia : ib;
    out[key] = { box: pick.box, due: pick.due, misses: Math.max(ia.misses, ib.misses) };
  }
  // Lo que salió del repaso un día posterior a su último estado ya se aprendió: ese estado es de una copia vieja. Un
  // error del mismo día que la salida (en el otro dispositivo) sí queda: lo que costó vuelve.
  for (const [key, item] of Object.entries(out)) {
    const day = scheduledOn(item);
    if (!day || (learned[key] && day < learned[key])) delete out[key];
  }
  // Dos repasos llenos de ejercicios distintos juntan el doble.
  return capReview(out);
}

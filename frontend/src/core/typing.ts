// Mecanografía: el avance de quien tipea y sus números (palabras por minuto y precisión), y por cada tecla sus
// aciertos, errores y tiempo, para encontrar las teclas débiles y practicarlas (como Keybr). Puro, sin DOM.

import { seededRandom } from './answers';
import type { Track, TypingExercise } from './types';

/** Lo acumulado de una tecla (un carácter esperado). Los números pueden tener decimales: lo viejo pesa menos. */
export interface KeyStat {
  /** Veces que se pulsó bien. */
  hits: number;
  /** Teclas equivocadas cuando tocaba esta. */
  misses: number;
  /** Tiempo total, en ms, de los aciertos cronometrados. */
  ms: number;
  /** Aciertos cronometrados: los que siguen a otro acierto (la primera tecla y la que corrige un error, no). */
  timed: number;
}

/** Clave: el carácter esperado. Sin espacios ni saltos de línea. */
export type KeyStats = Record<string, KeyStat>;

/** Una pausa larga (leer, distraerse) no es lentitud: cada tecla cuenta a lo más esto. */
export const MAX_KEY_MS = 2000;

export interface TypingState {
  /** Cuántos caracteres del texto ya están bien tipeados. */
  pos: number;
  keystrokes: number;
  errors: number;
  /** Si la última tecla fue un error (para marcarlo en pantalla). */
  lastError: boolean;
  startedAt: number | null;
  finishedAt: number | null;
  /** Cuándo fue la tecla anterior, para medir cuánto tardó la siguiente. */
  lastAt: number | null;
  /** Lo de este texto, por tecla (ver `addKeyStats` para acumularlo). */
  keys: KeyStats;
  /**
   * Lo mismo para los espacios y los saltos de línea de este texto. Va aparte porque no entra a las teclas débiles
   * (se pulsan con el pulgar o el meñique y no se practican con palabras), pero el resultado del texto sí los muestra.
   */
  spaces: KeyStats;
  /**
   * El tiempo de cada acierto cronometrado de este texto, en ms y con el tope de `MAX_KEY_MS`, en orden. Cuenta
   * también los espacios y los saltos de línea, que no tienen estadística de tecla pero sí marcan el ritmo.
   */
  intervals: number[];
}

export const DEFAULT_MIN_ACCURACY = 0.95;

export function startTyping(): TypingState {
  return { pos: 0, keystrokes: 0, errors: 0, lastError: false, startedAt: null, finishedAt: null, lastAt: null, keys: {}, spaces: {}, intervals: [] };
}

/**
 * Una tecla: si es el carácter que sigue, avanza; si no, cuenta un error y se queda ahí. En los dos casos lo anota en
 * las estadísticas del carácter esperado (salvo espacios y saltos de línea).
 */
export function typeKey(state: TypingState, text: string, ch: string, now: number): TypingState {
  if (state.finishedAt !== null || state.pos >= text.length) return state;
  const startedAt = state.startedAt ?? now;
  const expected = text[state.pos];
  const ok = ch === expected;
  const pos = ok ? state.pos + 1 : state.pos;
  // Se cronometra un acierto que sigue a otro: el que corrige un error mide la corrección, no la velocidad.
  const timed = state.lastAt !== null && !state.lastError;
  const elapsed = now - (state.lastAt ?? now);
  const space = /\s/.test(expected);
  const keys = space ? state.keys : { ...state.keys, [expected]: countKey(state.keys[expected], ok, timed, elapsed) };
  const spaces = space ? { ...state.spaces, [expected]: countKey(state.spaces[expected], ok, timed, elapsed) } : state.spaces;
  const intervals = ok && timed ? [...state.intervals, clampMs(elapsed)] : state.intervals;
  return {
    pos,
    keystrokes: state.keystrokes + 1,
    errors: state.errors + (ok ? 0 : 1),
    lastError: !ok,
    startedAt,
    finishedAt: pos === text.length ? now : null,
    lastAt: now,
    keys,
    spaces,
    intervals,
  };
}

/**
 * Lo que va de un texto a medias, para seguirlo igual si la página se recarga (#240): sin eso, recargar antes de
 * terminar lo empezaba con los errores y el reloj en cero, y quedar bajo la meta se esquivaba. Sin las horas de
 * `performance.now`, que una recarga reinicia: el tiempo va como lo que se llevaba de la primera tecla a la última.
 */
export interface TypingDraft {
  /** Qué texto era (`textId`): si el contenido cambió entre medio, lo guardado no se sigue. */
  text: string;
  pos: number;
  keystrokes: number;
  errors: number;
  elapsedMs: number;
  keys: KeyStats;
  spaces: KeyStats;
  intervals: number[];
}

/** Una huella corta del texto (FNV-1a de 32 bits, en base 36): basta para notar que el texto ya no es el mismo. */
export function textId(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return `${text.length.toString(36)}-${h.toString(36)}`;
}

/** Lo que va del texto, o null si todavía no se tipea nada o ya se terminó. El tiempo, en ms enteros: `performance.now`
 * trae decimales. */
export function typingDraft(state: TypingState, text: string): TypingDraft | null {
  if (state.startedAt === null || state.lastAt === null || state.finishedAt !== null) return null;
  const { pos, keystrokes, errors, keys, spaces, intervals } = state;
  return { text: textId(text), pos, keystrokes, errors, elapsedMs: Math.max(0, Math.round(state.lastAt - state.startedAt)), keys, spaces, intervals };
}

/** Lo más que suma al reloj de un texto la pausa de una recarga: una partida retomada horas después no queda con unas
 * PPM ridículas, y una pausa así ya deja el texto muy lejos de cualquier meta. */
export const MAX_RELOAD_PAUSE_MS = 5 * 60 * 1000;

/**
 * Lo que va del texto, con la pausa desde que se guardó (la última tecla) hasta que se retoma. Sin ella, recargar era
 * una pausa gratis: el reloj seguía desde la última tecla y las PPM subían.
 */
export function afterPause(draft: TypingDraft, pausedMs: number): TypingDraft {
  const pause = Math.min(MAX_RELOAD_PAUSE_MS, Math.max(0, Math.round(pausedMs)));
  return { ...draft, elapsedMs: draft.elapsedMs + pause };
}

/** Los números de lo que va del texto, como si se hubiera parado en la última tecla. */
export function draftStats(draft: TypingDraft): TypingStats {
  return typingStats(resumeTyping(draft, 0), 0);
}

/**
 * Si el texto todavía puede llegar a la precisión de la meta: cada error ya cuenta, y en el mejor caso lo que falta
 * sale sin errores (la precisión, entonces, es el largo del texto sobre el largo más los errores).
 */
export function canReachAccuracy(draft: Pick<TypingDraft, 'errors'>, ex: Pick<TypingExercise, 'text' | 'minAccuracy'>): boolean {
  const n = ex.text.length;
  return n / (n + draft.errors) >= (ex.minAccuracy ?? DEFAULT_MIN_ACCURACY);
}

/**
 * Sigue un texto a medias con el reloj de ahora. La tecla siguiente no se cronometra (como la que corrige un error):
 * mide la vuelta, no la velocidad. La pausa hasta ella sí corre, como cualquier pausa.
 */
export function resumeTyping(draft: TypingDraft, now: number): TypingState {
  const { pos, keystrokes, errors, keys, spaces, intervals } = draft;
  return { pos, keystrokes, errors, keys, spaces, intervals, lastError: false, startedAt: now - draft.elapsedMs, finishedAt: null, lastAt: null };
}

const MAX_DRAFT_KEYS = 400;

/** Lee lo que va de un texto guardado; null si no lo es o si no cuadra consigo mismo. */
export function parseTypingDraft(v: unknown): TypingDraft | null {
  if (!v || typeof v !== 'object') return null;
  const d = v as Record<string, unknown>;
  const count = (x: unknown): x is number => typeof x === 'number' && Number.isInteger(x) && x >= 0 && x <= 1e9;
  if (typeof d.text !== 'string' || !/^[a-z0-9]{1,8}-[a-z0-9]{1,7}$/.test(d.text)) return null;
  if (!count(d.pos) || !count(d.keystrokes) || !count(d.errors) || !count(d.elapsedMs)) return null;
  // Cada tecla avanza un carácter o es un error.
  if (d.keystrokes === 0 || d.errors > d.keystrokes || d.pos !== d.keystrokes - d.errors) return null;
  const ms = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x) && x >= 0;
  const stats = (x: unknown): KeyStats | null => {
    if (!x || typeof x !== 'object' || Array.isArray(x)) return null;
    const entries = Object.entries(x as Record<string, unknown>);
    if (entries.length > MAX_DRAFT_KEYS) return null;
    const out: KeyStats = {};
    for (const [k, s] of entries) {
      // Una clave es un carácter esperado del texto (una unidad de UTF-16, como `text[pos]`).
      if (k.length !== 1 || !s || typeof s !== 'object') return null;
      const { hits, misses, ms: t, timed } = s as Record<string, unknown>;
      if (!ms(hits) || !ms(misses) || !ms(t) || !ms(timed)) return null;
      out[k] = { hits, misses, ms: t, timed };
    }
    return out;
  };
  const keys = stats(d.keys);
  const spaces = stats(d.spaces);
  if (!keys || !spaces) return null;
  // Cada tecla quedó anotada una vez, como acierto o como error, en el carácter que tocaba.
  const all = [...Object.values(keys), ...Object.values(spaces)];
  if (all.reduce((n, k) => n + k.hits, 0) !== d.pos || all.reduce((n, k) => n + k.misses, 0) !== d.errors) return null;
  if (!Array.isArray(d.intervals) || d.intervals.length > d.pos || !d.intervals.every((x) => ms(x) && x <= MAX_KEY_MS)) return null;
  return { text: d.text, pos: d.pos, keystrokes: d.keystrokes, errors: d.errors, elapsedMs: d.elapsedMs, keys, spaces, intervals: [...(d.intervals as number[])] };
}

const clampMs = (ms: number) => Math.min(MAX_KEY_MS, Math.max(0, ms));

function countKey(prev: KeyStat | undefined, ok: boolean, timed: boolean, elapsed: number): KeyStat {
  const s = prev ?? { hits: 0, misses: 0, ms: 0, timed: 0 };
  if (!ok) return { ...s, misses: s.misses + 1 };
  if (!timed) return { ...s, hits: s.hits + 1 };
  return { hits: s.hits + 1, misses: s.misses, ms: s.ms + clampMs(elapsed), timed: s.timed + 1 };
}

export interface TypingStats {
  /** Palabras por minuto, contando una palabra cada 5 caracteres (la convención de la mecanografía). */
  wpm: number;
  /** De 0 a 1: teclas correctas sobre teclas pulsadas. */
  accuracy: number;
  elapsedMs: number;
}

export function typingStats(state: TypingState, now: number): TypingStats {
  if (state.startedAt === null) return { wpm: 0, accuracy: 1, elapsedMs: 0 };
  const elapsedMs = Math.max(1, (state.finishedAt ?? now) - state.startedAt);
  // Con menos de un segundo la cifra se dispara: no tiene sentido mostrarla todavía.
  const wpm = elapsedMs < 1000 ? 0 : state.pos / 5 / (elapsedMs / 60000);
  const accuracy = state.keystrokes === 0 ? 1 : (state.keystrokes - state.errors) / state.keystrokes;
  return { wpm, accuracy, elapsedMs };
}

/**
 * Contra la meta del ejercicio, como el par de Vim: `over` si no llegó a la velocidad o a la precisión,
 * `under` si la pasó con holgura (30 % más rápido y casi sin errores), `par` si la cumplió.
 */
export function typingVerdict(stats: Pick<TypingStats, 'wpm' | 'accuracy'>, ex: Pick<TypingExercise, 'targetWpm' | 'minAccuracy'>): 'under' | 'par' | 'over' {
  const minAcc = ex.minAccuracy ?? DEFAULT_MIN_ACCURACY;
  if (stats.wpm < ex.targetWpm || stats.accuracy < minAcc) return 'over';
  if (stats.wpm >= ex.targetWpm * 1.3 && stats.accuracy >= Math.max(minAcc, 0.98)) return 'under';
  return 'par';
}

// ── Teclas débiles ────────────────────────────────────────────────────────────

/** Lo guardado de una tecla pesa esto cada vez que se vuelve a escribir: lo viejo pesa menos que lo nuevo. */
export const KEY_DECAY = 0.9;
/** Muestras (aciertos + errores) que guarda a lo más cada tecla: pasado esto, se escala todo hacia abajo. */
export const KEY_SAMPLES_CAP = 200;
/** Teclas que se guardan a lo más (los textos propios pueden traer cualquier carácter). */
export const MAX_STORED_KEYS = 150;

const samples = (s: KeyStat) => s.hits + s.misses;
const round2 = (x: number) => Math.round(x * 100) / 100;
const scale = (s: KeyStat, f: number): KeyStat => ({ hits: round2(s.hits * f), misses: round2(s.misses * f), ms: round2(s.ms * f), timed: round2(s.timed * f) });

/** Se queda con las `MAX_STORED_KEYS` teclas de más muestras. */
export function capKeyStats(stats: KeyStats): KeyStats {
  const entries = Object.entries(stats);
  if (entries.length <= MAX_STORED_KEYS) return stats;
  return Object.fromEntries(entries.sort(([, a], [, b]) => samples(b) - samples(a)).slice(0, MAX_STORED_KEYS));
}

/**
 * Suma lo de un texto a lo guardado. Por cada tecla que se escribió, lo guardado se multiplica por `KEY_DECAY` antes
 * de sumar; si pasa de `KEY_SAMPLES_CAP` muestras, se escala todo (los promedios no cambian). Las teclas que no se
 * escribieron quedan igual: no hay nada más nuevo que diga cómo van.
 */
export function addKeyStats(stored: KeyStats, session: KeyStats): KeyStats {
  const out: KeyStats = { ...stored };
  for (const [key, s] of Object.entries(session)) {
    const old = stored[key] ? scale(stored[key], KEY_DECAY) : { hits: 0, misses: 0, ms: 0, timed: 0 };
    const sum = { hits: old.hits + s.hits, misses: old.misses + s.misses, ms: old.ms + s.ms, timed: old.timed + s.timed };
    const n = samples(sum);
    out[key] = n > KEY_SAMPLES_CAP ? scale(sum, KEY_SAMPLES_CAP / n) : scale(sum, 1);
  }
  return capKeyStats(out);
}

/** Muestras que necesita una tecla para compararla con las demás. */
export const MIN_KEY_SAMPLES = 10;
/** Cuánto pesa un error: como esta cantidad de teclas a tu ritmo promedio. */
export const ERROR_WEIGHT = 5;
/** Una tecla es débil si cuesta esto veces el promedio (un 20 % más). */
export const WEAK_THRESHOLD = 1.2;
export const WEAK_MIN = 3;
export const WEAK_MAX = 5;

export interface WeakKey {
  key: string;
  /** Su costo dividido por el de una tecla promedio: 1 es lo normal; más, peor. */
  score: number;
  errorRate: number;
  /** Tiempo medio de un acierto, en ms; null si no hay aciertos cronometrados. */
  meanMs: number | null;
  samples: number;
}

/**
 * Las teclas débiles, la peor primero. Entran las que tienen `MIN_KEY_SAMPLES` muestras (sin espacios ni saltos de
 * línea). El costo de una tecla es su tiempo medio comparado con el de todas, más `ERROR_WEIGHT` veces su tasa de
 * error (un error cuesta como cinco teclas a tu ritmo); se divide por el de una tecla promedio. Salen hasta
 * `WEAK_MAX` que cuesten más de `WEAK_THRESHOLD`; si son menos de `WEAK_MIN`, se completa con las que siguen
 * (siempre hay algo que practicar). Con menos de `WEAK_MIN` teclas para comparar, todavía no hay débiles.
 */
export function weakKeys(stats: KeyStats): WeakKey[] {
  const eligible = Object.entries(stats).filter(([key, s]) => !/\s/.test(key) && samples(s) >= MIN_KEY_SAMPLES);
  if (eligible.length < WEAK_MIN) return [];
  let ms = 0;
  let timed = 0;
  let misses = 0;
  let total = 0;
  for (const [, s] of eligible) {
    ms += s.ms;
    timed += s.timed;
    misses += s.misses;
    total += samples(s);
  }
  const avgMs = timed > 0 ? ms / timed : 0;
  const avgCost = 1 + ERROR_WEIGHT * (misses / total);
  const ranked = eligible
    .map(([key, s]): WeakKey => {
      const meanMs = s.timed > 0 ? s.ms / s.timed : null;
      const errorRate = s.misses / samples(s);
      const slowness = meanMs !== null && avgMs > 0 ? meanMs / avgMs : 1;
      return { key, score: (slowness + ERROR_WEIGHT * errorRate) / avgCost, errorRate, meanMs, samples: samples(s) };
    })
    .sort((a, b) => b.score - a.score || (a.key < b.key ? -1 : 1));
  const weak = ranked.filter((w) => w.score > WEAK_THRESHOLD).slice(0, WEAK_MAX);
  return weak.length >= WEAK_MIN ? weak : ranked.slice(0, WEAK_MIN);
}

/** Los textos de los ejercicios de mecanografía de una pista, en orden. */
export function typingTexts(track: Track): string[] {
  return track.worlds.flatMap((w) => w.levels.flatMap((l) => l.exercises.flatMap((e) => (e.kind === 'typing' ? [e.text] : []))));
}

/** Palabras de un texto de práctica, y el largo máximo: como un ejercicio corto de la pista. */
export const PRACTICE_WORDS = 12;
export const PRACTICE_MAX_CHARS = 150;

/**
 * Las palabras para practicar una tecla. Para una letra o un número, palabras limpias (sin la puntuación de
 * alrededor) que la tengan, y entre ellas, si hay, las de al menos tres caracteres distintos: así salen palabras
 * de verdad («niño») antes que los ejercicios de dedos de la pista («ñpñ», «ñññ»). Si no hay, o para un signo, las
 * palabras tal como están en el texto. Todo lo que sale ya está en un texto validado de la pista y se puede escribir
 * en el teclado de la pantalla.
 */
function wordsFor(key: string, tokens: string[]): string[] {
  const clean = /^[\p{L}\p{N}]$/u.test(key)
    ? [...new Set(tokens.map((t) => t.replace(/^\p{P}+|\p{P}+$/gu, '')).filter((w) => /^[\p{L}\p{N}]+$/u.test(w) && w.includes(key)))]
    : [];
  const real = clean.filter((w) => new Set(w).size >= 3);
  if (real.length > 0) return real;
  return clean.length > 0 ? clean : [...new Set(tokens.filter((t) => t.includes(key)))];
}

/**
 * Un texto para practicar las teclas débiles: hasta `PRACTICE_WORDS` palabras de los textos dados, turnándose las
 * teclas (cada palabra tiene la que le toca), sin repetir la anterior y sin pasar de `PRACTICE_MAX_CHARS`. La misma
 * semilla da el mismo texto. null si ninguna tecla aparece en los textos.
 */
export function weakKeyText(keys: readonly string[], texts: readonly string[], seed: number): string | null {
  const tokens = texts.flatMap((t) => t.split(/\s+/)).filter((word) => word.length > 0 && word.length <= PRACTICE_MAX_CHARS);
  const pools = keys.map((k) => wordsFor(k, tokens)).filter((p) => p.length > 0);
  if (pools.length === 0) return null;
  const rand = seededRandom(seed);
  const words: string[] = [];
  let length = 0;
  for (let i = 0; words.length < PRACTICE_WORDS; i++) {
    const pool = pools[i % pools.length];
    let word = pool[Math.floor(rand() * pool.length)];
    if (word === words[words.length - 1] && pool.length > 1) word = pool[(pool.indexOf(word) + 1) % pool.length];
    const added = (words.length > 0 ? 1 : 0) + word.length;
    if (words.length > 0 && length + added > PRACTICE_MAX_CHARS) break;
    words.push(word);
    length += added;
  }
  return words.join(' ');
}

// ── Marcas personales de la práctica libre ────────────────────────────────────

/**
 * Los tipos de texto de la mecanografía libre, cada uno con su marca: no se compara la prosa con el código, que se
 * escribe más lento.
 */
export const PRACTICE_MODES = ['palabras', 'codigo', 'propio', 'debiles'] as const;
export type PracticeMode = (typeof PRACTICE_MODES)[number];

export const PRACTICE_MODE_LABELS: Record<PracticeMode, string> = {
  palabras: 'Palabras',
  codigo: 'Código',
  propio: 'Tus textos',
  debiles: 'Teclas débiles',
};

/** El mundo de la pista de mecanografía cuyos textos son código. */
export const CODE_WORLD = 'para-programadores';

/** La mejor carrera de un tipo de texto: PPM entero y precisión de 0 a 1 (dos decimales). */
export interface TypingRecord {
  wpm: number;
  accuracy: number;
}

export type TypingRecords = Partial<Record<PracticeMode, TypingRecord>>;

/** Una marca premia escribir bien rápido, no rápido a secas: con menos precisión que esto, no cuenta. */
export const RECORD_MIN_ACCURACY = DEFAULT_MIN_ACCURACY;
/** Con menos caracteres, un texto se escribe de un tirón y la cifra no dice nada del ritmo. */
export const RECORD_MIN_CHARS = 20;

export type RecordOutcome =
  /** La primera marca de ese tipo de texto. */
  | { kind: 'first'; record: TypingRecord }
  /** Mejor que la anterior: más PPM, o los mismos con más precisión. */
  | { kind: 'beaten'; record: TypingRecord; previous: TypingRecord }
  /** Contaba, pero no la superó. */
  | { kind: 'kept'; record: TypingRecord; attempt: TypingRecord }
  /** No cuenta para la marca: le faltó precisión, o el texto es muy corto. */
  | { kind: 'inaccurate'; attempt: TypingRecord }
  | { kind: 'short' };

/**
 * Compara una carrera terminada con la marca de su tipo de texto. Devuelve las marcas con la nueva (si la hubo) y
 * qué pasó, para decirlo. Las cifras se comparan como se muestran (PPM entero, precisión en %): una marca nueva se ve
 * mayor que la anterior.
 */
export function recordAttempt(
  records: TypingRecords,
  mode: PracticeMode,
  stats: Pick<TypingStats, 'wpm' | 'accuracy'>,
  textLength: number,
): { records: TypingRecords; outcome: RecordOutcome } {
  if (textLength < RECORD_MIN_CHARS || stats.wpm <= 0) return { records, outcome: { kind: 'short' } };
  const attempt: TypingRecord = { wpm: Math.round(stats.wpm), accuracy: Math.round(stats.accuracy * 100) / 100 };
  if (attempt.accuracy < RECORD_MIN_ACCURACY) return { records, outcome: { kind: 'inaccurate', attempt } };
  const previous = records[mode];
  if (!previous) return { records: { ...records, [mode]: attempt }, outcome: { kind: 'first', record: attempt } };
  const better = attempt.wpm > previous.wpm || (attempt.wpm === previous.wpm && attempt.accuracy > previous.accuracy);
  if (!better) return { records, outcome: { kind: 'kept', record: previous, attempt } };
  return { records: { ...records, [mode]: attempt }, outcome: { kind: 'beaten', record: attempt, previous } };
}

// ── El resultado de un texto: mapa de calor y consistencia (issue #177) ───────

/** Tiempos que necesita la consistencia: con menos, una sola tecla lenta la mueve demasiado. */
export const MIN_CONSISTENCY_SAMPLES = 10;

/**
 * Qué tan parejo fue el ritmo de un texto, de 0 a 1: 1 menos la variación relativa (desviación estándar sobre la
 * media) del tiempo entre aciertos, sin bajar de 0. Con todas las teclas al mismo ritmo da 1; si la desviación es
 * la mitad de la media, 0,5. Es la idea de la consistencia de Monkeytype, con la fórmula más simple de explicar.
 * null si hay menos de `MIN_CONSISTENCY_SAMPLES` tiempos o todos son 0.
 */
export function typingConsistency(intervals: readonly number[]): number | null {
  if (intervals.length < MIN_CONSISTENCY_SAMPLES) return null;
  const mean = intervals.reduce((a, b) => a + b, 0) / intervals.length;
  if (mean <= 0) return null;
  const variance = intervals.reduce((a, b) => a + (b - mean) ** 2, 0) / intervals.length;
  return Math.max(0, 1 - Math.sqrt(variance) / mean);
}

/** En un texto, una tecla es lenta si su tiempo medio es esto veces el de todas las teclas del texto. */
export const SLOW_FACTOR = 1.5;

export type KeyHeatLevel = 'miss' | 'slow' | 'ok';

export interface KeyHeat {
  key: string;
  /** `miss` si se falló alguna vez; si no, `slow` si fue lenta; si no, `ok`. */
  level: KeyHeatLevel;
  misses: number;
  /** Tiempo medio de sus aciertos cronometrados, en ms; null si no tuvo ninguno. */
  meanMs: number | null;
}

/**
 * Cada tecla de un texto con cómo le fue: primero las que se fallaron (más errores primero), después las lentas
 * (la más lenta primero) y al final las demás, en orden alfabético. Recibe también los espacios y saltos de línea
 * (`TypingState.spaces`), que sí se fallan. A diferencia de `weakKeys`, mira un solo texto
 * y no pide un mínimo de muestras: dice qué pasó en este, no cuál es la tendencia.
 */
export function keyHeatmap(keys: KeyStats): KeyHeat[] {
  const entries = Object.entries(keys);
  let ms = 0;
  let timed = 0;
  for (const [, s] of entries) {
    ms += s.ms;
    timed += s.timed;
  }
  const avgMs = timed > 0 ? ms / timed : 0;
  const rank: Record<KeyHeatLevel, number> = { miss: 0, slow: 1, ok: 2 };
  return entries
    .map(([key, s]): KeyHeat => {
      const meanMs = s.timed > 0 ? s.ms / s.timed : null;
      const slow = meanMs !== null && avgMs > 0 && meanMs >= SLOW_FACTOR * avgMs;
      return { key, level: s.misses > 0 ? 'miss' : slow ? 'slow' : 'ok', misses: s.misses, meanMs };
    })
    .sort(
      (a, b) =>
        rank[a.level] - rank[b.level] ||
        (a.level === 'miss' ? b.misses - a.misses : 0) ||
        (a.level === 'slow' ? (b.meanMs ?? 0) - (a.meanMs ?? 0) : 0) ||
        a.key.localeCompare(b.key, 'es'),
    );
}

/**
 * Lo principal del resultado de un texto en una frase, para anunciarlo a un lector de pantalla al terminar (la figura
 * aparece con el campo ya bloqueado): «Consistencia 17 %. 1 tecla con errores.». La usan el nivel, la práctica libre y
 * la carrera contra el fantasma.
 */
export function heatSummary(state: Pick<TypingState, 'keys' | 'spaces' | 'intervals'>): string {
  const consistency = typingConsistency(state.intervals);
  const misses = keyHeatmap({ ...state.keys, ...state.spaces }).filter((h) => h.level === 'miss').length;
  const keys = misses === 0 ? 'Sin teclas con errores' : `${misses} ${misses === 1 ? 'tecla' : 'teclas'} con errores`;
  return `Consistencia ${consistency === null ? 'sin medir' : `${Math.round(consistency * 100)} %`}. ${keys}.`;
}

// El progreso se guarda en el navegador (localStorage). Puede no estar disponible (modo privado, vista previa):
// entonces el juego sigue andando, solo que no recuerda nada al recargar.

import { isPuzzleKindId } from '../puzzles/catalog';
import { parseAbility } from './ability';
import { ACCESSORIES, DEFAULT_LOOK, isMascotId, isThemeId } from './cosmetics';
import { cleanName, type CertificateRecord, type ExamRecord } from './exams';
import { emptyProgress, type Progress, type PuzzleRecord } from './game';
import { isDay, isInstant } from './history';
import { capLearned, capReview, renameLearnedKeys, renameReviewKeys } from './review';
import { clampBoosts } from './quests';
import { parseKeyboard } from './keyboardLayout';
import { parseReading } from './reading';
import { parseGoalTimes } from './goalTimes';
import { parseGoal } from './streakGoal';
import { parseRepair } from './streakRepair';
import type { WorkshopRecord } from './workshops';
import { addKeyStats, capKeyStats, PRACTICE_MODES, type KeyStat, type KeyStats, type TypingRecords } from './typing';
import { KATA_ROUND_LANGS, type KataRecords } from './kataRound';
import type { VimRecord } from './vimRound';

const KEY = 'poliglota:progreso:v1';
const DAY = /^\d{4}-\d{2}-\d{2}$/;
/** Una fecha ISO con hora, como la escribe `toISOString()`: lo mismo que pide el backend (progress/validation.py). */
/** La clave de un puzzle: `tipo/id`, con el id en kebab-case. */
const PUZZLE_KEY = /^([a-z]+)\/[a-z0-9]+(?:-[a-z0-9]+)*$/;
/** El id de un taller o de una pista: kebab-case. */
const KEBAB = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function loadProgress(): Progress {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return emptyProgress();
    return parseProgress(raw) ?? emptyProgress();
  } catch {
    return emptyProgress();
  }
}

export function saveProgress(p: Progress): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    // Sin almacenamiento: se juega igual.
  }
}

const ACCOUNT_KEY = 'poliglota:cuenta:v1';

/**
 * La cuenta con que se entró la última vez que hubo servidor, o null. Sirve para avisar, cuando el servidor no
 * responde, que lo jugado se sube después; sin cuenta, la app sola es lo normal y no hay nada que avisar.
 */
export function loadLastAccount(): string | null {
  try {
    const name = localStorage.getItem(ACCOUNT_KEY);
    return name && name.length <= 150 ? name : null;
  } catch {
    return null;
  }
}

export function saveLastAccount(name: string | null): void {
  try {
    if (name) localStorage.setItem(ACCOUNT_KEY, name);
    else localStorage.removeItem(ACCOUNT_KEY);
  } catch {
    // Sin almacenamiento: no se avisa.
  }
}

/** El progreso que otra pestaña acaba de guardar (un evento `storage`); null si el evento es de otra cosa. */
export function progressFromStorageEvent(e: Pick<StorageEvent, 'key' | 'newValue'>): Progress | null {
  if (e.key !== KEY || e.newValue === null) return null;
  return parseProgress(e.newValue);
}

/** Lee un progreso exportado. Completa lo que falte con los valores por omisión; null si no es un progreso. */
export function parseProgress(raw: string): Progress | null {
  try {
    const data = JSON.parse(raw);
    if (!data || typeof data !== 'object' || data.version !== 1 || typeof data.xp !== 'number') return null;
    const base = emptyProgress();
    const progress: Progress = {
      ...base,
      ...data,
      streak: { ...base.streak, ...data.streak },
      daily: { ...base.daily, ...data.daily },
      stats: { ...base.stats, ...data.stats },
      levels: typeof data.levels === 'object' && data.levels ? data.levels : {},
      achievements: typeof data.achievements === 'object' && data.achievements ? data.achievements : {},
    };
    // Lo aprendido: solo las entradas con una clave del repaso y un día (el servidor rechazaría el progreso entero).
    if ('learned' in progress) {
      const learned = parseLearned(progress.learned);
      if (learned) progress.learned = capLearned(renameLearnedKeys(learned));
      else delete progress.learned;
    }
    // Un ejercicio reescrito tiene otra clave: lo que tenía en el repaso pasa a la nueva (renamedKeys.ts). Y con el
    // tope: un repaso guardado antes de que lo hubiera puede traer más.
    if (progress.review && typeof progress.review === 'object') progress.review = capReview(renameReviewKeys(progress.review));
    // Un día del reto que no es una fecha haría que el servidor rechazara todo el progreso: mejor olvidarlo (a lo
    // más, el reto de hoy se puede volver a jugar).
    if ('challengeDay' in progress && !(typeof progress.challengeDay === 'string' && DAY.test(progress.challengeDay))) delete progress.challengeDay;
    if ('codeDay' in progress && !(typeof progress.codeDay === 'string' && DAY.test(progress.codeDay))) delete progress.codeDay;
    if ('codeDays' in progress) {
      const days: unknown = progress.codeDays;
      if (Array.isArray(days)) progress.codeDays = days.filter(isDay);
      else delete progress.codeDays;
    }
    // Lo mismo con los puzzles: lo que no tiene la forma que pide el servidor se descarta entrada por entrada, para
    // no perder el resto.
    if ('puzzles' in progress) {
      const puzzles = parsePuzzles(progress.puzzles);
      if (puzzles) progress.puzzles = puzzles;
      else delete progress.puzzles;
    }
    // La XP doble guardada: con más de MAX_BOOSTS (antes no había tope) el servidor rechazaba todo el progreso, así que
    // se lee con el tope; si no es un entero, se descarta.
    if ('boosts' in progress) {
      if (Number.isInteger(progress.boosts)) progress.boosts = clampBoosts(progress.boosts as number);
      else delete progress.boosts;
    }
    // Un accesorio que no es del catálogo (de una versión que ya no existe, o escrito a mano) haría que el servidor
    // rechazara todo el progreso: se lee como ninguno.
    const look = progress.look;
    if (look && look.accessory != null && !ACCESSORIES.some((a) => a.id === look.accessory)) progress.look = { ...look, accessory: null };
    // La meta de racha: una que el servidor rechazaría se lee como ninguna (se puede volver a elegir).
    if ('streakGoal' in progress) {
      const goal = parseGoal(progress.streakGoal);
      if (goal) progress.streakGoal = goal;
      else delete progress.streakGoal;
    }
    // Cuándo se eligieron las metas: sin una fecha que valga, se fusionan como antes de anotarla.
    if ('goalsAt' in progress) {
      const goalsAt = parseGoalTimes(progress.goalsAt);
      if (goalsAt) progress.goalsAt = goalsAt;
      else delete progress.goalsAt;
    }
    // Y la oferta de recuperar la racha: si no se lee, se pierde a lo más la de hoy.
    if ('streakRepair' in progress) {
      const repair = parseRepair(progress.streakRepair);
      if (repair) progress.streakRepair = repair;
      else delete progress.streakRepair;
    }
    // La habilidad por pista: lo que el servidor rechazaría se descarta pista por pista.
    if ('ability' in progress) {
      const ability = parseAbility(progress.ability);
      if (ability) progress.ability = ability;
      else delete progress.ability;
    }
    // Lo mismo con una mascota que ya no existe (las doce de antes de Peuco): se lee como la de entrada.
    if (progress.look && !isMascotId(progress.look.mascot)) progress.look = { ...progress.look, mascot: DEFAULT_LOOK.mascot };
    // Lo mismo con un tema de antes de quedar solo Atlas.
    if (progress.look && !isThemeId(progress.look.theme)) progress.look = { ...progress.look, theme: DEFAULT_LOOK.theme };
    // Los ajustes de lectura: unos que el servidor rechazaría se leen como los de entrada (se pueden volver a elegir).
    if ('reading' in progress) {
      const reading = parseReading(progress.reading);
      if (reading) progress.reading = reading;
      else delete progress.reading;
    }
    // Y la distribución del teclado.
    if ('keyboard' in progress) {
      const keyboard = parseKeyboard(progress.keyboard);
      if (keyboard) progress.keyboard = keyboard;
      else delete progress.keyboard;
    }
    // Y con los talleres, los exámenes y los certificados.
    for (const [field, parse] of [
      ['workshops', parseWorkshops],
      ['exams', parseExams],
      ['certificates', parseCertificates],
    ] as const) {
      if (!(field in progress)) continue;
      const parsed = parse(progress[field]);
      if (parsed) (progress as unknown as Record<string, unknown>)[field] = parsed;
      else delete progress[field];
    }
    return repairDates(progress);
  } catch {
    return null;
  }
}

/** Lo que reemplaza una fecha de nivel ilegible cuando no queda otra: mucho antes de cualquier partida. */
const LONG_AGO = '1970-01-01T00:00:00.000Z';

/**
 * Las fechas que la fusión compara como texto (`mergeProgress`), con la forma que pide el servidor: si no, rechaza el
 * progreso entero, y un valor así que ya estuviera guardado (en el navegador, en un archivo importado o en el
 * servidor, que antes lo aceptaba) dejaría sin guardar todo lo que se juegue después. Lo que no se lee se olvida:
 * la racha queda sin último día, la XP de hoy en cero, el logro sin anotar (se vuelve a ganar) y la fecha de un nivel
 * toma la otra, o una muy vieja; el nivel y sus estrellas se conservan.
 */
export function repairDates(p: Progress): Progress {
  const out = { ...p };
  if (out.streak && out.streak.lastDay !== null && !isDay(out.streak.lastDay)) out.streak = { ...out.streak, lastDay: null };
  if (out.daily && out.daily.day !== '' && !isDay(out.daily.day)) out.daily = { day: '', xp: 0 };
  if (out.achievements && Object.values(out.achievements).some((at) => typeof at !== 'string' || !isInstant(at))) {
    out.achievements = Object.fromEntries(Object.entries(out.achievements).filter(([, at]) => typeof at === 'string' && isInstant(at)));
  }
  const ok = (at: unknown): at is string => typeof at === 'string' && isInstant(at);
  if (out.levels && Object.values(out.levels).some((l) => l && typeof l === 'object' && (!ok(l.firstAt) || !ok(l.lastAt)))) {
    out.levels = Object.fromEntries(
      Object.entries(out.levels).map(([key, l]) => {
        if (!l || typeof l !== 'object' || (ok(l.firstAt) && ok(l.lastAt))) return [key, l];
        const firstAt = ok(l.firstAt) ? l.firstAt : ok(l.lastAt) ? l.lastAt : LONG_AGO;
        const lastAt = ok(l.lastAt) ? l.lastAt : firstAt;
        return [key, { ...l, firstAt, lastAt }];
      }),
    );
  }
  // Un `playedAt` que no es fecha lo rechazaría el servidor: se olvida, y el nivel cuenta desde `firstAt`.
  if (out.levels && Object.values(out.levels).some((l) => l && typeof l === 'object' && 'playedAt' in l && !ok(l.playedAt))) {
    out.levels = Object.fromEntries(
      Object.entries(out.levels).map(([key, l]) => {
        if (!l || typeof l !== 'object' || !('playedAt' in l) || ok(l.playedAt)) return [key, l];
        const { playedAt: _, ...rest } = l;
        return [key, rest];
      }),
    );
  }
  return out;
}

/** El largo máximo de una clave del repaso, el mismo del servidor (`MAX_REVIEW_KEY` en progress/validation.py). */
const MAX_REVIEW_KEY = 200;
/** La forma de una clave del repaso, la misma que pide el servidor (`REVIEW_KEY` en progress/validation.py). */
const REVIEW_KEY = /^[a-z0-9]+(?:-[a-z0-9]+)*\/[a-z0-9]+(?:-[a-z0-9]+)*\/[0-9a-f]{8}$/;

/** Lo aprendido de un progreso leído: las entradas que acepta el servidor (clave del repaso, un día que existe). */
function parseLearned(data: unknown): Record<string, string> | undefined {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return undefined;
  const out = Object.fromEntries(Object.entries(data).filter(([key, day]) => key.length <= MAX_REVIEW_KEY && REVIEW_KEY.test(key) && isDay(day)));
  return Object.keys(out).length > 0 ? out : undefined;
}

/**
 * Los puzzles de un progreso leído: solo las entradas con una clave `tipo/id` de un tipo conocido, estrellas de 1 a 3
 * y una fecha ISO, y en cada una solo esos dos campos. Undefined si no hay nada que valga.
 */
function parsePuzzles(data: unknown): Record<string, PuzzleRecord> | undefined {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return undefined;
  const out: Record<string, PuzzleRecord> = {};
  for (const [key, v] of Object.entries(data as Record<string, unknown>)) {
    const kind = PUZZLE_KEY.exec(key)?.[1];
    if (!kind || !isPuzzleKindId(kind) || !v || typeof v !== 'object') continue;
    const { stars, at } = v as Record<string, unknown>;
    if ((stars === 1 || stars === 2 || stars === 3) && typeof at === 'string' && isInstant(at)) out[key] = { stars, at };
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

/** Las entradas `id -> registro` de un objeto, con el id en kebab-case; las que `keep` acepta. Undefined si no queda nada. */
function entries<T>(data: unknown, keep: (v: Record<string, unknown>) => T | null): Record<string, T> | undefined {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return undefined;
  const out: Record<string, T> = {};
  for (const [key, v] of Object.entries(data as Record<string, unknown>)) {
    if (!KEBAB.test(key) || !v || typeof v !== 'object' || Array.isArray(v)) continue;
    const kept = keep(v as Record<string, unknown>);
    if (kept) out[key] = kept;
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

const isCount = (n: unknown, min: number, max: number): n is number => typeof n === 'number' && Number.isInteger(n) && n >= min && n <= max;

function parseWorkshops(data: unknown): Record<string, WorkshopRecord> | undefined {
  return entries(data, ({ steps, at, doneAt }) => {
    if (!isCount(steps, 1, 100) || typeof at !== 'string' || !isInstant(at)) return null;
    const r: WorkshopRecord = { steps, at };
    if (typeof doneAt === 'string' && isInstant(doneAt)) r.doneAt = doneAt;
    return r;
  });
}

function parseExams(data: unknown): Record<string, ExamRecord> | undefined {
  return entries(data, ({ best, total, lastDay, passedAt }) => {
    if (!isCount(total, 1, 100) || !isCount(best, 0, total) || typeof lastDay !== 'string' || !DAY.test(lastDay)) return null;
    const r: ExamRecord = { best, total, lastDay };
    if (typeof passedAt === 'string' && isInstant(passedAt)) r.passedAt = passedAt;
    return r;
  });
}

function parseCertificates(data: unknown): Record<string, CertificateRecord> | undefined {
  return entries(data, ({ at, name }) => {
    if (typeof at !== 'string' || !isInstant(at) || typeof name !== 'string' || cleanName(name) !== name) return null;
    return { at, name };
  });
}

// ── Estadísticas de teclas (mecanografía) ─────────────────────────────────────
// Por dispositivo y aparte del progreso: dependen del teclado de cada uno y no viajan al servidor, así que no tocan
// el contrato con el backend.

const KEYS_KEY = 'poliglota:teclas:v1';

export function loadKeyStats(): KeyStats {
  try {
    const raw = localStorage.getItem(KEYS_KEY);
    return raw ? parseKeyStats(raw) : {};
  } catch {
    return {};
  }
}

export function saveKeyStats(stats: KeyStats): void {
  try {
    localStorage.setItem(KEYS_KEY, JSON.stringify(stats));
  } catch {
    // Sin almacenamiento: se juega igual, solo que no se recuerdan las teclas débiles.
  }
}

/** Suma lo de un texto terminado a lo guardado (con su decaimiento), lo guarda y devuelve el total. */
export function recordKeyStats(session: KeyStats): KeyStats {
  const next = addKeyStats(loadKeyStats(), session);
  saveKeyStats(next);
  return next;
}

const count = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x) && x >= 0;

/** Lee las estadísticas guardadas. Tolerante: lo que no entiende (otra forma, una tecla rara) lo descarta. */
export function parseKeyStats(raw: string): KeyStats {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return {};
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) return {};
  const out: KeyStats = {};
  for (const [key, v] of Object.entries(data as Record<string, unknown>)) {
    if ([...key].length !== 1 || /\s/.test(key) || !v || typeof v !== 'object') continue;
    const { hits, misses, ms, timed } = v as Record<string, unknown>;
    if (count(hits) && count(misses) && count(ms) && count(timed)) out[key] = { hits, misses, ms, timed } satisfies KeyStat;
  }
  return capKeyStats(out);
}

// ── Marcas personales de la mecanografía libre ────────────────────────────────
// Como las teclas: por dispositivo y aparte del progreso (dependen del teclado de cada uno), así que no tocan el
// contrato con el backend.

const RECORDS_KEY = 'poliglota:marcas:v1';
/** Más que el récord mundial (unos 300 PPM sostenidos): una cifra así en lo guardado es basura, no una marca. */
export const MAX_RECORD_WPM = 300;

/** Lee las marcas guardadas. Tolerante: un tipo de texto que no conoce o una cifra imposible se descartan. */
export function parseTypingRecords(raw: string): TypingRecords {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return {};
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) return {};
  const out: TypingRecords = {};
  for (const mode of PRACTICE_MODES) {
    const v = (data as Record<string, unknown>)[mode];
    if (!v || typeof v !== 'object') continue;
    const { wpm, accuracy } = v as Record<string, unknown>;
    if (count(wpm) && Number.isInteger(wpm) && wpm > 0 && wpm <= MAX_RECORD_WPM && count(accuracy) && accuracy <= 1) out[mode] = { wpm, accuracy };
  }
  return out;
}

export function loadTypingRecords(): TypingRecords {
  try {
    const raw = localStorage.getItem(RECORDS_KEY);
    return raw ? parseTypingRecords(raw) : {};
  } catch {
    return {};
  }
}

export function saveTypingRecords(records: TypingRecords): void {
  try {
    localStorage.setItem(RECORDS_KEY, JSON.stringify(records));
  } catch {
    // Sin almacenamiento: la marca se celebra igual, solo que no se recuerda.
  }
}

// ── La marca de la ronda contra el reloj de Vim ───────────────────────────────
// Por dispositivo y aparte del progreso, como las de mecanografía: no viaja al servidor.

const VIM_RECORD_KEY = 'poliglota:vim-reloj:v1';

/** Lee la marca guardada; lo que no sea un tiempo y unas teclas de verdad se lee como ninguna. */
export function parseVimRecord(raw: string): VimRecord | null {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!data || typeof data !== 'object') return null;
  const { ms, keys } = data as Record<string, unknown>;
  const positive = (n: unknown): n is number => Number.isInteger(n) && (n as number) > 0;
  return positive(ms) && positive(keys) ? { ms, keys } : null;
}

export function loadVimRecord(): VimRecord | null {
  try {
    const raw = localStorage.getItem(VIM_RECORD_KEY);
    return raw ? parseVimRecord(raw) : null;
  } catch {
    return null;
  }
}

export function saveVimRecord(record: VimRecord): void {
  try {
    localStorage.setItem(VIM_RECORD_KEY, JSON.stringify(record));
  } catch {
    // Sin almacenamiento: la marca se celebra igual, solo que no se recuerda.
  }
}

// ── La mejor marca de la ronda de katas (Práctica, «Código») ──────────────────
// Una por lenguaje, en este dispositivo.

const KATA_RECORDS_KEY = 'poliglota:katas-reloj:v1';

export function parseKataRecords(raw: string): KataRecords {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return {};
  }
  if (!data || typeof data !== 'object') return {};
  const saved = data as Record<string, unknown>;
  const records: KataRecords = {};
  for (const lang of KATA_ROUND_LANGS) {
    const ms = saved[lang];
    if (Number.isInteger(ms) && (ms as number) > 0) records[lang] = ms as number;
  }
  return records;
}

export function loadKataRecords(): KataRecords {
  try {
    return parseKataRecords(localStorage.getItem(KATA_RECORDS_KEY) ?? '');
  } catch {
    return {};
  }
}

export function saveKataRecords(records: KataRecords): void {
  try {
    localStorage.setItem(KATA_RECORDS_KEY, JSON.stringify(records));
  } catch {
    // Sin almacenamiento: la marca se celebra igual, solo que no se recuerda.
  }
}

// ── El texto para compartir del reto del día ──────────────────────────────────
// El progreso solo guarda el día (`challengeDay`); el detalle (teclas, PPM) queda en este dispositivo, para volver a
// copiarlo después de recargar. Otro día, no vale.

const SHARE_KEY = 'poliglota:reto:v1';

export function loadDailyShare(day: string): string | null {
  try {
    const data: unknown = JSON.parse(localStorage.getItem(SHARE_KEY) ?? 'null');
    if (!data || typeof data !== 'object') return null;
    const { day: saved, text } = data as Record<string, unknown>;
    return saved === day && typeof text === 'string' ? text : null;
  } catch {
    return null;
  }
}

export function saveDailyShare(day: string, text: string): void {
  try {
    localStorage.setItem(SHARE_KEY, JSON.stringify({ day, text }));
  } catch {
    // Sin almacenamiento: el texto se puede copiar igual al terminar.
  }
}

// ── Lo que ya se vio en la vitrina del perfil ─────────────────────────────────
// La marca «Nuevo» va en lo recién abierto la primera vez que se ve. Lo visto es de este navegador, como el modo y los
// sonidos: no viaja con el progreso. Sin almacenamiento, no se recuerda nada y la marca vuelve a salir.

const SEEN_KEY = 'poliglota:vitrina-vista:v1';

export function loadSeen(): Set<string> {
  try {
    const data: unknown = JSON.parse(localStorage.getItem(SEEN_KEY) ?? '[]');
    return new Set(Array.isArray(data) ? data.filter((x): x is string => typeof x === 'string') : []);
  } catch {
    return new Set();
  }
}

export function saveSeen(ids: Set<string>): void {
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify([...ids]));
  } catch {
    // Sin almacenamiento: la próxima vez lo recién abierto vuelve a decir «Nuevo».
  }
}
